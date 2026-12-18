// Fiche de revue d'un événement : GET /admin/events/{id}, téléchargement des justificatifs
// et statut de chaque justificatif (socle v4) : PATCH /admin/events/{id}/documents/{documentId}/status
import { promptDialog } from '../../components/dialog';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '../../api';
import { DOCUMENT_STATUS, DOCUMENT_TYPE_LABELS } from '../organizer/EventFiles';
import { money } from '../eventPrice';
import { countryName } from '../../components/countryName';

const FORMAT_LABELS = { in_person: 'Présentiel', online: 'En ligne', hybrid: 'Hybride' };

export default function EventReview({ id }) {
  const { t, i18n } = useTranslation();
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [busyDoc, setBusyDoc] = useState(null);

  const load = async () => {
    const r = await api.get(`/admin/events/${id}`);
    setData(r.data);
  };

  const toggle = async () => {
    if (open) { setOpen(false); return; }
    setError('');
    try {
      await load();
      setOpen(true);
    } catch {
      setError(t('admin.review.error'));
    }
  };

  const download = async (doc) => {
    setError('');
    try {
      const r = await api.get(`/admin/events/${id}/documents/${doc.id}`, { responseType: 'blob' });
      const url = URL.createObjectURL(r.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.original_name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      load().catch(() => {}); // l'historique note la consultation
    } catch {
      setError(t('admin.review.error'));
    }
  };

  // Vérifié, rejeté (motif obligatoire) ou remis en attente
  const setDocStatus = async (doc, status) => {
    let reason;
    if (status === 'rejected') {
      reason = await promptDialog({
        message: t('admin.review.rejectReason', 'Motif du rejet (visible par l’organisateur) :'),
        required: true,
        requiredMessage: t('admin.review.reasonRequired', 'Le motif est obligatoire pour rejeter un justificatif.'),
        danger: true,
      });
      if (reason === null) return;
    }
    setError('');
    setBusyDoc(doc.id);
    try {
      const { data: updated } = await api.patch(
        `/admin/events/${id}/documents/${doc.id}/status`,
        reason ? { status, reason: reason.trim() } : { status }
      );
      setData((d) => ({ ...d, documents: d.documents.map((x) => (x.id === doc.id ? updated : x)) }));
      load().catch(() => {});
    } catch (e) {
      setError(e.response?.data?.message ?? t('admin.review.error'));
    } finally {
      setBusyDoc(null);
    }
  };

  const o = data?.organizer;
  const p = o?.profile;
  const ev = data?.event;
  const isBusiness = o?.host_type === 'business';
  const format = ev?.format ?? (ev?.is_online ? 'online' : 'in_person');

  // Lot G : billets (selon la réponse de l'API, à la racine ou dans l'événement)
  const tickets = data?.tickets ?? ev?.tickets;
  const isPaid = ev?.is_free === false || ev?.is_free === 0;

  const historyLabel = (action) => {
    if (action === 'document_viewed') return t('admin.review.viewed');
    if (action?.startsWith('document_')) {
      return t(`admin.review.actions.${action}`, action);
    }
    return t(`admin.status.${action}`);
  };

  return (
    <div>
      <button type="button" className="btn btn-outline" onClick={toggle}>
        {open ? t('admin.review.hide') : t('admin.review.show')}
      </button>
      {error && <p className="alert alert-error" role="alert">{error}</p>}
      {open && (
        <div>
          <h4>
            {isBusiness ? t('admin.review.business', 'Entreprise') : t('admin.review.organizer')}
          </h4>
          <p className="queue-meta">
            {[
              o.name,
              o.email,
              p?.organization_name,
              p?.organizer_type && t(`profile.organizer.fields.organizer_type.options.${p.organizer_type}`, p.organizer_type),
              p?.city,
              p?.phone,
            ].filter(Boolean).join(' · ')}
          </p>
          {ev && (
            <p className="queue-meta">
              {t('admin.review.format', 'Format')} : {t(`organizer.eventForm.${{ in_person: 'formatInPerson', online: 'formatOnline', hybrid: 'formatHybrid' }[format]}`, FORMAT_LABELS[format] ?? format)}
              {ev.online_url ? ` · ${ev.online_url}` : ''}
              {[ev.address, ev.city, countryName(ev.country_code, i18n.language)].filter(Boolean).map((x) => ` · ${x}`)}
            </p>
          )}

          {ev && (
            <p className="queue-meta">
              {t('organizer.eventForm.entry', 'Entrée')} : {isPaid ? `${t('events.paid', 'Payant')} (${ev.currency})` : t('events.free', 'Gratuit')}
            </p>
          )}

          {isPaid && Array.isArray(tickets) && (
            <>
              <h4>{t('events.tickets', 'Billets')}</h4>
              {tickets.length === 0 && <p className="queue-meta">{t('admin.review.none')}</p>}
              {tickets.map((tk) => (
                <p key={tk.id} className="queue-meta">
                  <strong>{tk.name}</strong> · {money(tk.price, ev.currency, i18n.language)}
                  {tk.quantity != null ? ` · ${tk.quantity} ${t('organizer.eventForm.places', 'places')}` : ''}
                  {tk.description ? ` · ${tk.description}` : ''}
                </p>
              ))}
            </>
          )}

          <h4>{t('admin.review.documents')}</h4>
          {data.documents.length === 0 && <p className="queue-meta">{t('admin.review.none')}</p>}
          {data.documents.map((d) => {
            const st = DOCUMENT_STATUS[d.status] ?? DOCUMENT_STATUS.pending;
            const type = d.type ?? 'other';
            const busy = busyDoc === d.id;
            return (
              <div key={d.id} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, margin: '6px 0' }}>
                <strong>{t(`organizer.documentTypes.${type}`, DOCUMENT_TYPE_LABELS[type] ?? type)}</strong>
                <button type="button" className="btn btn-outline" onClick={() => download(d)}>{d.original_name}</button>
                <span style={{ ...st.style, padding: '2px 8px', borderRadius: 999, fontSize: 13 }}>
                  {t(`organizer.documentStatus.${d.status ?? 'pending'}`, st.fallback)}
                </span>
                {d.status === 'rejected' && d.status_reason && (
                  <span className="queue-meta">{d.status_reason}</span>
                )}
                {d.status !== 'verified' && (
                  <button type="button" className="btn btn-outline" disabled={busy} onClick={() => setDocStatus(d, 'verified')}>
                    {t('admin.review.verify', 'Vérifier')}
                  </button>
                )}
                {d.status !== 'rejected' && (
                  <button type="button" className="btn btn-outline" disabled={busy} onClick={() => setDocStatus(d, 'rejected')}>
                    {t('admin.review.reject', 'Rejeter')}
                  </button>
                )}
                {d.status && d.status !== 'pending' && (
                  <button type="button" className="btn btn-outline" disabled={busy} onClick={() => setDocStatus(d, 'pending')}>
                    {t('admin.review.resetPending', 'Remettre en attente')}
                  </button>
                )}
              </div>
            );
          })}

          <h4>{t('admin.review.history')}</h4>
          {data.history.length === 0 && <p className="queue-meta">{t('admin.review.none')}</p>}
          {data.history.map((h) => (
            <p key={h.id} className="queue-meta">
              {new Date(h.created_at).toLocaleString(i18n.language)} · {h.admin?.name || '—'} · {historyLabel(h.action)}
              {h.reason ? ` : ${h.reason}` : ''}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
