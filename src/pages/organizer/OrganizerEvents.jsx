// src/pages/organizer/OrganizerEvents.jsx
// Liste des événements de l'organisateur : GET /api/v1/organizer/events (ligne 66)
import { confirmDanger } from '../../components/dialog';
import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Clock, MapPin, Users } from 'lucide-react';
import api from '../../api';
import { STATUS_KEYS } from './useOrganizerEvents';
import './event-form-steps.css';
import { formatOf, useHostSpace } from './hostSpace';

const STATUSES = ['draft', 'pending', 'approved', 'complement_requested', 'unpublished', 'rejected', 'cancelled'];

// Couleurs des deux statuts de modération
const BADGE_STYLES = {
  complement_requested: { background: '#fff1d6', color: '#8a5a00' },
  unpublished: { background: '#e9e9e6', color: '#55554f' },
};

// « 2026-12-09 12:23:00 » lu tel quel, sans conversion de fuseau
const dateParts = (s) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
  return m ? { y: +m[1], mo: +m[2], d: +m[3] } : null;
};
const timeOf = (s) => (s ? String(s).slice(11, 16) : '');
const isOver = (e) => {
  const d = e.ends_at ? new Date(String(e.ends_at).replace(' ', 'T')) : null;
  return d && !Number.isNaN(d.getTime()) ? d < new Date() : false;
};

export default function OrganizerEvents() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { state } = useLocation();
  const { eventsPath } = useHostSpace();

  const [events, setEvents] = useState([]);
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, per_page: 10 };
      if (status) params.status = status;
      const { data } = await api.get(eventsPath, { params });
      setEvents(Array.isArray(data) ? data : data.data ?? []);
      setLastPage(data.last_page ?? data.meta?.last_page ?? 1);
    } catch (e) {
      // 403 account_pending : compte pas encore validé par l'administrateur (pas une panne)
      if (e.response?.status === 403 && e.response?.data?.code === 'account_pending') {
        setError(t('organizer.pending.banner', 'Ton compte est en attente de validation par un administrateur.'));
      } else {
        setError(t('organizer.loadError', 'Impossible de charger vos événements. Réessayez.'));
      }
    } finally {
      setLoading(false);
    }
  }, [page, status, t, eventsPath]);

  useEffect(() => { load(); }, [load]);

  const cancel = async (ev) => {
    const ok = await confirmDanger(
      t('organizer.actions.cancelConfirm', 'Annuler « {{title}} » ? Cette action est définitive.', {
        title: ev.title,
        interpolation: { escapeValue: false },
      })
    );
    if (!ok) return;
    try {
      await api.patch(`${eventsPath}/${ev.id}/cancel`);
      setEvents((list) => list.map((x) => (x.id === ev.id ? { ...x, status: 'cancelled' } : x)));
    } catch (e) {
      setError(
        e.response?.status === 409
          ? t('organizer.actions.cancelConflict', 'Cet événement est déjà annulé ou terminé.')
          : t('organizer.actions.cancelError', 'L’annulation a échoué. Réessayez.')
      );
    }
  };

  // Seul un brouillon se supprime ; un événement soumis s'annule
  const remove = async (ev) => {
    const ok = await confirmDanger(
      t('organizer.eventForm.deleteConfirm', 'Supprimer le brouillon « {{title}} » ? Cette action est définitive.', {
        title: ev.title,
        interpolation: { escapeValue: false },
      })
    );
    if (!ok) return;
    try {
      await api.delete(`${eventsPath}/${ev.id}`);
      if (events.length === 1 && page > 1) setPage((n) => n - 1);
      else await load();
    } catch (e) {
      setError(e.response?.data?.message ?? t('organizer.eventForm.deleteError', 'La suppression a échoué. Réessayez.'));
    }
  };

  const statusLabel = (s) => t(`organizer.status.${s}`, STATUS_KEYS[s]?.fallback ?? s);

  const pick = (s) => { setPage(1); setStatus(s); };

  return (
    <>
      <div className="org-head">
        <div>
          <h1 className="org-title">{t('organizer.nav.events', 'Mes événements')}</h1>
          <p className="org-sub">{t('organizer.list.subtitle', 'Suivez vos événements, leurs inscrits et leur statut.')}</p>
        </div>
        <Link className="org-btn org-btn-primary" to={`${eventsPath}/new`}>
          + {t('organizer.nav.create', 'Créer un événement')}
        </Link>
      </div>

      {state?.created && (
        <p className="org-notice" role="status">
          {t('organizer.form.created', 'Événement envoyé. Il sera visible après validation par l’administrateur.')}
        </p>
      )}
      {state?.updated && (
        <p className="org-notice" role="status">{t('organizer.list.updated', 'Événement modifié.')}</p>
      )}

      <div className="org-filters">
        <button type="button" className={`org-chip${status === '' ? ' is-on' : ''}`} onClick={() => pick('')}>
          {t('organizer.status.all', 'Tous')}
        </button>
        {STATUSES.map((s) => (
          <button key={s} type="button" className={`org-chip${status === s ? ' is-on' : ''}`} onClick={() => pick(s)}>
            {statusLabel(s)}
          </button>
        ))}
      </div>

      {error && <p className="org-error" role="alert">{error}</p>}
      {loading && <p className="org-empty">{t('organizer.edit.loading', 'Chargement…')}</p>}
      {!loading && !error && events.length === 0 && (
        <div className="evt-empty">
          {status
            ? t('organizer.list.emptyFilter', 'Aucun événement pour ce statut.')
            : t('organizer.empty', 'Vous n’avez pas encore d’événement.')}
        </div>
      )}

      <div className="evt-list">
        {events.map((ev) => {
          const p = dateParts(ev.starts_at);
          const month = p
            ? new Date(p.y, p.mo - 1, p.d).toLocaleDateString(i18n.language, { month: 'short' })
            : '';
          const registered = ev.registered_count ?? 0;
          const total = ev.capacity ?? registered + (ev.places_left ?? 0);
          const pct = total ? Math.min(100, Math.round((registered / total) * 100)) : 0;
          const isDraft = ev.status === 'draft';
          const editable = ev.status !== 'cancelled' && (isDraft || !isOver(ev));

          return (
            <article key={ev.id} className={`evt-card${ev.status === 'cancelled' ? ' is-cancelled' : ''}`}>
              <div className="evt-date" aria-hidden="true">
                <strong>{p ? p.d : '–'}</strong>
                <span>{month}</span>
              </div>

              <div className="evt-body">
                <div className="evt-top">
                  <h3 className="evt-title">{ev.title}</h3>
                  <span className={`org-badge st-${ev.status}`} style={BADGE_STYLES[ev.status]}>
                    {statusLabel(ev.status)}
                  </span>
                </div>

                {['rejected', 'complement_requested', 'unpublished'].includes(ev.status) && ev.moderation_reason && (
                  <p className="org-error">
                    <strong>{t('organizer.list.reason', 'Motif')} :</strong> {ev.moderation_reason}
                  </p>
                )}

                <div className="evt-meta">
                  <span><Clock size={15} /> {timeOf(ev.starts_at) || '—'}</span>
                  <span><MapPin size={15} /> {formatOf(ev) === 'online' ? t('organizer.eventForm.formatOnline', 'En ligne') : ev.city || '—'}{formatOf(ev) === 'hybrid' && ` · ${t('organizer.eventForm.formatHybrid', 'Hybride')}`}</span>
                  {!isDraft && (
                    <span>
                      <Users size={15} />{' '}
                      {ev.registration_required === false
                        ? t('organizer.eventForm.freeEntry', 'Entrée libre')
                        : (
                          <>
                            {t('organizer.registered', '{{n}} inscrits', { n: registered })}
                            {' · '}
                            {ev.unlimited_capacity
                              ? t('organizer.eventForm.unlimited', 'Places illimitées')
                              : t('organizer.left', '{{n}} places restantes', { n: ev.places_left ?? '—' })}
                          </>
                        )}
                    </span>
                  )}
                </div>

                {!isDraft && ev.registration_required !== false && !ev.unlimited_capacity && (
                  <div className="evt-bar" title={`${pct}%`}>
                    <div className="evt-bar-fill" style={{ width: `${pct}%` }} />
                  </div>
                )}
              </div>

              <div className="evt-actions">
                {(ev.status === 'approved' || ev.status === 'cancelled') && (
                  <button
                    type="button"
                    className="org-btn"
                    onClick={() => navigate(`${eventsPath}/${ev.id}/registrations`, { state: { title: ev.title } })}
                  >
                    {t('organizer.actions.registrations', 'Inscrits')}
                  </button>
                )}
                {ev.status === 'approved' && (
                  <Link className="org-btn" to={`/events/${ev.id}`}>{t('organizer.view', 'Voir la fiche')}</Link>
                )}
                {editable && (
                  <button
                    type="button"
                    className="org-btn"
                    onClick={() => navigate(`${eventsPath}/${ev.id}/edit`, { state: { event: ev } })}
                  >
                    {isDraft
                      ? t('organizer.eventForm.continueDraft', 'Continuer')
                      : t('organizer.actions.edit', 'Modifier')}
                  </button>
                )}
                {isDraft && (
                  <button type="button" className="org-btn org-btn-danger" onClick={() => remove(ev)}>
                    {t('organizer.eventForm.deleteDraft', 'Supprimer')}
                  </button>
                )}
                {editable && !isDraft && (
                  <button type="button" className="org-btn org-btn-danger" onClick={() => cancel(ev)}>
                    {t('organizer.actions.cancel', 'Annuler l’événement')}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {lastPage > 1 && (
        <div className="org-pager">
          <button type="button" className="org-btn" disabled={page <= 1} onClick={() => setPage((n) => n - 1)}>
            ← {t('organizer.prev', 'Précédent')}
          </button>
          <span className="org-sub" style={{ margin: 0 }}>{page} / {lastPage}</span>
          <button type="button" className="org-btn" disabled={page >= lastPage} onClick={() => setPage((n) => n + 1)}>
            {t('organizer.next', 'Suivant')} →
          </button>
        </div>
      )}
    </>
  );
}
