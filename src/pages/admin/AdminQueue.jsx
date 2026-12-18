import { promptDialog } from '../../components/dialog';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '../../api';
import EventReview from './EventReview';
import { stars, storageUrl } from '../../utils';

const PER_PAGE = 10;
const VALIDATE = [
  { status: 'approved', label: 'approve', cls: 'btn-green' },
  { status: 'rejected', label: 'reject', cls: 'btn-outline' },
];
// Avis publiés dès l'envoi : l'admin peut seulement les masquer (rejected) ou les rétablir (approved)
const REVIEW_ACTIONS = [
  { status: 'approved', label: 'restore', cls: 'btn-green' },
  { status: 'rejected', label: 'hide', cls: 'btn-outline' },
];

// Une seule page pour sept files de modération (fiches, avis, avis signalés, photos, signalements, revendications, événements).
const QUEUES = {
  // « Fiches » : toutes les fiches. Valider une fiche valide aussi les photos en attente de la fiche
  // (dont la photo envoyée à l'inscription). Les photos ajoutées plus tard se valident dans « Photos ».
  // Le filtre « new_photos » liste les fiches déjà validées qui ont une nouvelle photo à valider.
  businesses: { list: '/admin/businesses', patch: (id) => `/admin/businesses/${id}/status`, filters: ['all', 'pending', 'new_photos', 'approved', 'rejected'], open: 'all', actions: VALIDATE, reversible: true },
  // « Avis » : les avis publiés (par défaut). Masquer = rejected, Rétablir = approved.
  reviews: { list: '/admin/reviews', patch: (id) => `/admin/reviews/${id}/status`, filters: ['approved', 'rejected'], open: 'approved', actions: REVIEW_ACTIONS, reversible: true },
  // « Avis signalés » : GET /admin/review-reports et PATCH /admin/review-reports/{id} avec { action: hide | dismiss }
  reviewReports: {
    list: '/admin/review-reports', patch: (id) => `/admin/review-reports/${id}`, body: (next) => ({ action: next }),
    filters: ['open', 'resolved', 'dismissed'], open: 'open', reversible: false,
    actions: [{ status: 'hide', label: 'hideReview', cls: 'btn-green' }, { status: 'dismiss', label: 'dismissReport', cls: 'btn-outline' }],
  },
  // « Photos » : photos que le commerçant ajoute à sa fiche (kind=business, par défaut)
  // ou photos jointes aux avis des visiteurs (kind=review)
  photos: { list: '/admin/photos', patch: (id) => `/admin/photos/${id}/status`, filters: ['pending', 'approved', 'rejected'], open: 'pending', actions: VALIDATE, reversible: true, kinds: ['business', 'review'] },
  reports: {
    list: '/admin/reports', patch: (id) => `/admin/reports/${id}`, filters: ['open', 'resolved', 'dismissed'], open: 'open', reversible: false,
    actions: [{ status: 'resolved', label: 'resolve', cls: 'btn-green' }, { status: 'dismissed', label: 'dismiss', cls: 'btn-outline' }],
  },
  claims: {
    list: '/admin/claims', patch: (id) => `/admin/claims/${id}`, filters: ['pending', 'approved', 'rejected'], open: 'pending', reversible: false,
    actions: [{ status: 'approved', label: 'accept', cls: 'btn-green' }, { status: 'rejected', label: 'reject', cls: 'btn-outline' }],
  },
  // Événements (lignes 71 et 72) : GET /admin/events et PATCH /admin/events/{id}/status
  events: { list: '/admin/events', patch: (id) => `/admin/events/${id}/status`, filters: ['all', 'pending', 'complement_requested', 'approved', 'unpublished', 'rejected', 'cancelled'], open: 'all', actions: [], reversible: true },
};

// Décisions permises sur un événement, selon son statut
const EVENT_ACTIONS = {
  pending: [
    { status: 'approved', label: 'approve', cls: 'btn-green' },
    { status: 'complement_requested', label: 'askComplement', cls: 'btn-outline' },
    { status: 'rejected', label: 'reject', cls: 'btn-outline' },
  ],
  approved: [
    { status: 'unpublished', label: 'unpublish', cls: 'btn-outline' },
    { status: 'unpublished', refund: true, label: 'unpublishRefund', cls: 'btn-outline' },
  ],
  unpublished: [{ status: 'approved', label: 'republish', cls: 'btn-green' }],
};
const NEEDS_REASON = ['rejected', 'complement_requested', 'unpublished'];
const isOver = (e) => Boolean(e.ends_at) && new Date(String(e.ends_at).replace(' ', 'T')) < new Date();

// Libellés par défaut du filtre « type de photo » (utilisés si la clé de traduction n'existe pas)
const KIND_LABELS = {
  business: 'Photos de fiche',
  review: "Photos d'avis",
  cover: 'Nouvelle photo principale',
  gallery: 'Photo de galerie',
};

// Libellés par défaut des nouveaux boutons et du titre « Avis signalés » (si la traduction n'existe pas encore)
const ACTION_LABELS = {
  hide: 'Masquer',
  restore: 'Rétablir',
  hideReview: "Masquer l'avis",
  dismissReport: 'Rejeter le signalement',
  unpublishRefund: 'Dépublier et rembourser',
};
const REASON_LABELS = {
  insult: 'Insultes ou propos injurieux',
  fake: 'Faux avis',
  spam: 'Publicité ou spam',
  off_topic: 'Hors sujet',
  other: 'Autre',
};

const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

// Horaires sur une ligne : « Lundi 09:00–18:00 · Mardi … »
const hoursText = (list, t) => {
  const byDay = {};
  (list || []).forEach((h) => {
    const d = Number(h.day_of_week) || 7; // 0 = dimanche -> 7
    (byDay[d] ||= []).push(`${String(h.opens_at).slice(0, 5)}–${String(h.closes_at).slice(0, 5)}`);
  });
  return [1, 2, 3, 4, 5, 6, 7]
    .filter((d) => byDay[d])
    .map((d) => `${t(`days.${DAY_KEYS[d - 1]}`)} ${byDay[d].join(', ')}`)
    .join(' · ');
};

const chip = (s) => (['pending', 'open', 'complement_requested'].includes(s) ? 'status wait' : ['rejected', 'dismissed', 'suspended', 'cancelled', 'unpublished'].includes(s) ? 'status off' : 'status');
const who = (u) => (u ? `${u.name}${u.email ? ` (${u.email})` : ''}` : '—');

function Body({ kind, item, t }) {
  const biz = item.business?.name;
  switch (kind) {
    case 'businesses': {
      const hours = hoursText(item.opening_hours || item.openingHours, t);
      return (
        <>
          <h3>{item.name}</h3>
          <p className="muted">{[item.category?.name, item.city, item.country?.name].filter(Boolean).join(' · ')}</p>
          <p className="muted">{[item.address, item.phone].filter(Boolean).join(' · ')}</p>
          {item.description && <p>{item.description}</p>}
          {item.pricing && <p className="queue-meta">{t('admin.queue.pricing', 'Tarifs')} : {item.pricing}</p>}
          {item.languages?.length > 0 && (
            <p className="queue-meta">{t('admin.queue.languages', 'Langues')} : {item.languages.map((l) => l.name).join(', ')}</p>
          )}
          {hours && <p className="queue-meta">{t('admin.queue.hours', 'Horaires')} : {hours}</p>}
          <p className="queue-meta">
            {t('admin.queue.proposer')} : {who(item.proposer)}
            {item.owner && ` · ${t('admin.queue.owner')} : ${who(item.owner)}`}
          </p>
        </>
      );
    }
    case 'reviews':
      return (
        <>
          <div className="rating">{stars(item.rating)}</div>
          <p>{item.comment || <span className="muted">{t('admin.queue.noText')}</span>}</p>
          <p className="queue-meta">{t('admin.queue.on')} : {biz || '—'} · {t('admin.queue.by')} : {who(item.user)}</p>
        </>
      );
    case 'reviewReports': {
      // Un signalement : motif + commentaire du signalement, puis l'avis concerné
      const rv = item.review;
      return (
        <>
          <h3>{rv?.business?.name || '—'}</h3>
          <p>
            <strong>{t(`review.report.reasons.${item.reason}`, { defaultValue: REASON_LABELS[item.reason] || item.reason })}</strong>
            {item.comment ? ` : ${item.comment}` : ''}
          </p>
          {rv && <div className="rating">{stars(rv.rating)}</div>}
          <p>{rv?.comment || <span className="muted">{t('admin.queue.noText')}</span>}</p>
          <p className="queue-meta">
            {t('admin.queue.reviewBy', 'Avis de')} : {rv?.user?.name || '—'}
            {rv?.status === 'rejected' && ` · ${t('admin.queue.hidden', 'Avis masqué')}`}
          </p>
          <p className="queue-meta">{t('admin.queue.reportedBy', 'Signalé par')} : {who(item.user)}</p>
        </>
      );
    }
    case 'photos': {
      // Photo d'avis, nouvelle photo principale de la fiche, ou photo de galerie
      const photoKind = item.review_id ? 'review' : item.is_cover ? 'cover' : 'gallery';
      return (
        <>
          <h3>{biz || '—'}</h3>
          <p className="queue-meta">
            {t(`admin.queue.kind.${photoKind}`, { defaultValue: KIND_LABELS[photoKind] })}
            {' · '}
            {t('admin.queue.by')} : {who(item.user)}
          </p>
        </>
      );
    }
    case 'reports':
      return (
        <>
          <h3>{biz || '—'}</h3>
          <p>{item.reason ?? item.message ?? item.description ?? item.comment ?? <span className="muted">{t('admin.queue.noText')}</span>}</p>
          <p className="queue-meta">{t('admin.queue.by')} : {who(item.user)}</p>
        </>
      );
    case 'events':
      return (
        <>
          <h3>{item.title}</h3>
          <p className="muted">{[item.category?.name, item.city, item.address].filter(Boolean).join(' · ')}</p>
          {item.description && <p>{item.description}</p>}
          <p className="queue-meta">
            {t('admin.queue.dates', 'Dates')} : {item.starts_at?.slice(0, 16)} → {item.ends_at?.slice(0, 16)}
            {` · ${t('admin.queue.capacity', 'Places')} : ${item.capacity ?? '—'}`}
          </p>
          <p className="queue-meta">{t('admin.queue.organizer', 'Organisateur')} : {who(item.organizer)}</p>
        </>
      );
    default: // claims
      return (
        <>
          <h3>{biz || '—'}</h3>
          {(item.message ?? item.comment) && <p>{item.message ?? item.comment}</p>}
          <p className="queue-meta">{t('admin.queue.by')} : {who(item.user)}</p>
        </>
      );
  }
}

// <AdminQueue key="reviews" kind="reviews" />  (la clé force une page neuve quand on change de file)
export default function AdminQueue({ kind }) {
  const cfg = QUEUES[kind];
  const { t, i18n } = useTranslation();
  const [status, setStatus] = useState(cfg.open);
  // Onglet « Photos » uniquement : photos de fiche (par défaut) ou photos d'avis
  const [photoKind, setPhotoKind] = useState(cfg.kinds ? cfg.kinds[0] : null);
  const [page, setPage] = useState(1);
  const [items, setItems] = useState([]);
  const [last, setLast] = useState(1);
  const [state, setState] = useState('loading');
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async (silent = false) => {
    if (!silent) setState('loading');
    try {
      const params = { status, page, per_page: PER_PAGE };
      if (cfg.kinds) params.kind = photoKind;
      const { data: r } = await api.get(cfg.list, { params });
      const list = r.data ?? r;
      if (list.length === 0 && page > 1) { setPage(page - 1); return; }
      setItems(list);
      setLast(r.last_page ?? r.meta?.last_page ?? 1);
      setState('ready');
    } catch {
      setState('error');
    }
  }, [cfg, status, photoKind, page]);

  useEffect(() => { load(); }, [load]);

  async function act(item, next, refund = false) {
    let reason;
    if (kind === 'events' && NEEDS_REASON.includes(next)) {
      const answer = await promptDialog(refund
        ? {
            title: t('admin.queue.unpublishRefundTitle', 'Dépublier et rembourser'),
            message: t('admin.queue.unpublishRefundMessage', 'Les billets déjà payés de cet événement passeront à « À rembourser » dans « Ventes ». Tu les rembourseras ensuite un par un.'),
            label: t('admin.queue.reasonPrompt'),
            confirmLabel: t('admin.queue.unpublishRefund', 'Dépublier et rembourser'),
            required: true,
            requiredMessage: t('admin.queue.reasonRequired'),
            danger: true,
          }
        : {
            message: t('admin.queue.reasonPrompt'),
            required: true,
            requiredMessage: t('admin.queue.reasonRequired'),
          });
      if (answer === null) return;
      reason = answer;
    }
    setBusyId(item.id);
    setError('');
    try {
      // Corps de la requête : { status } par défaut, { action } pour les avis signalés
      await api.patch(cfg.patch(item.id), cfg.body ? cfg.body(next) : { status: next, ...(reason && { reason }), ...(refund && { refund_orders: true }) });
      await load(true);
    } catch (e) {
      setError(e.response?.data?.message || t('admin.actionError'));
    } finally {
      setBusyId(null);
    }
  }

  // Libellé d'un bouton d'action (avec texte français par défaut pour les nouveaux boutons)
  const actionText = (label) => t(`admin.queue.${label}`, { defaultValue: ACTION_LABELS[label] });

  return (
    <>
      <div className="admin-head">
        <h1 className="admin-h1">
          {t(`admin.queue.title.${kind}`, { defaultValue: kind === 'reviewReports' ? 'Avis signalés' : undefined })}
        </h1>
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
          {cfg.kinds && (
            <label className="admin-filter">
              <span>{t('admin.queue.kindFilter', 'Type')}</span>
              <select value={photoKind} onChange={(e) => { setPhotoKind(e.target.value); setPage(1); }}>
                {cfg.kinds.map((k) => (
                  <option key={k} value={k}>{t(`admin.queue.kind.${k}`, { defaultValue: KIND_LABELS[k] })}</option>
                ))}
              </select>
            </label>
          )}
          <label className="admin-filter">
            <span>{t('admin.queue.filter')}</span>
            <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
              {cfg.filters.map((s) => <option key={s} value={s}>{t(`admin.status.${s}`)}</option>)}
            </select>
          </label>
        </div>
      </div>

      {error && <p className="alert alert-error" role="alert">{error}</p>}
      {state === 'loading' && <p className="muted" role="status">…</p>}
      {state === 'error' && <p className="alert alert-error" role="alert">{t('admin.queue.loadError')}</p>}
      {state === 'ready' && items.length === 0 && <div className="panel empty">{t('admin.queue.empty')}</div>}

      <ul className="queue">
        {state === 'ready' && items.map((item) => {
          // Pour les fiches, le statut vient toujours de la fiche (jamais du filtre « Toutes » ou « Nouvelles photos »)
          const current = item.status ?? status;
          // Un événement annulé ne peut plus changer de statut (409 côté API) : pas de boutons
          const actions = kind === 'events'
            ? (EVENT_ACTIONS[current] || []).filter((x) => !(x.status === 'approved' && isOver(item)))
            : current === 'cancelled'
            ? []
            : cfg.actions.filter((a) => (cfg.reversible ? a.status !== current : current === cfg.open));

          // Mise en page commune aux fiches et aux événements :
          // grande photo carrée à gauche, texte à côté, boutons à droite
          if (kind === 'businesses' || kind === 'events') {
            const isBiz = kind === 'businesses';
            // Fiche : photo principale validée, sinon la photo principale en attente
            // (à défaut, la première photo). Événement : sa photo.
            const bizPhotos = isBiz ? item.photos || [] : [];
            const mainPhoto = isBiz
              ? bizPhotos.find((p) => p.is_cover && p.status === 'approved')
                || bizPhotos.find((p) => p.is_cover)
                || bizPhotos[0]
              : null;
            const coverPath = isBiz ? mainPhoto?.file_path : item.photo_path;
            return (
              <li key={item.id} className="panel biz-card">
                <div className="biz-row">
                  <div className="biz-cover">
                    {coverPath ? (
                      <img src={storageUrl(coverPath)} alt={item.name || item.title || ''} loading="lazy" />
                    ) : (
                      <span>{t('editPage.noPhoto')}</span>
                    )}
                  </div>
                  <div className="biz-info">
                    <Body kind={kind} item={item} t={t} />
                    <p className="queue-meta">
                      <span className={chip(current)}>{t(`admin.status.${current}`, { defaultValue: current })}</span>
                      {/* Photos ajoutées après validation de la fiche : elles se valident dans l'onglet « Photos » */}
                      {isBiz && current === 'approved' && item.pending_photos_count > 0 && (
                        <span className="status wait" style={{ marginLeft: 8 }}>
                          {t('admin.queue.newPhoto')} ({item.pending_photos_count})
                        </span>
                      )}
                      {item.created_at && ` ${new Date(item.created_at).toLocaleDateString(i18n.language)}`}
                    </p>
                    {!isBiz && <EventReview key={current} id={item.id} />}
                  </div>
                  {actions.length > 0 && (
                    <div className="queue-actions">
                      {actions.map((a) => (
                        <button key={`${a.status}${a.refund ? '-refund' : ''}`} type="button" className={`btn ${a.cls}`} disabled={busyId === item.id} onClick={() => act(item, a.status, a.refund)}>
                          {actionText(a.label)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </li>
            );
          }

          // Image : photo de fiche ou photo jointe à un avis (onglet « Photos »)
          const picture = kind === 'photos' ? item.file_path : null;

          return (
            <li key={item.id} className="panel queue-item">
              {picture && (
                <img
                  className="queue-photo"
                  src={storageUrl(picture)}
                  alt={t('admin.queue.photoAlt', { name: item.business?.name || item.title || item.name || '' })}
                  loading="lazy"
                />
              )}
              <div className="queue-body">
                <Body kind={kind} item={item} t={t} />

                <p className="queue-meta">
                  <span className={chip(current)}>{t(`admin.status.${current}`, { defaultValue: current })}</span>
                  {item.created_at && ` ${new Date(item.created_at).toLocaleDateString(i18n.language)}`}
                </p>
              </div>
              {actions.length > 0 && (
                <div className="queue-actions">
                  {actions.map((a) => (
                    <button key={`${a.status}${a.refund ? '-refund' : ''}`} type="button" className={`btn ${a.cls}`} disabled={busyId === item.id} onClick={() => act(item, a.status, a.refund)}>
                      {actionText(a.label)}
                    </button>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {last > 1 && (
        <nav className="pagination" aria-label="Pagination">
          <button className="btn btn-outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t('admin.prev')}</button>
          <span>{t('admin.page', { current: page, last })}</span>
          <button className="btn btn-outline" disabled={page >= last} onClick={() => setPage(page + 1)}>{t('admin.next')}</button>
        </nav>
      )}
    </>
  );
}
