// Fiche de revue d'un événement : GET /admin/events/{id} et téléchargement des justificatifs
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '../../api';

export default function EventReview({ id }) {
  const { t, i18n } = useTranslation();
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');

  const toggle = async () => {
    if (open) { setOpen(false); return; }
    setError('');
    try {
      const r = await api.get(`/admin/events/${id}`);
      setData(r.data);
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
    } catch {
      setError(t('admin.review.error'));
    }
  };

  const o = data?.organizer;
  const p = o?.profile;

  return (
    <div>
      <button type="button" className="btn btn-outline" onClick={toggle}>
        {open ? t('admin.review.hide') : t('admin.review.show')}
      </button>
      {error && <p className="alert alert-error" role="alert">{error}</p>}
      {open && (
        <div>
          <h4>{t('admin.review.organizer')}</h4>
          <p className="queue-meta">
            {[o.name, o.email, p?.organization_name, p?.organizer_type, p?.city, p?.phone].filter(Boolean).join(' · ')}
          </p>
          <h4>{t('admin.review.documents')}</h4>
          {data.documents.length === 0 && <p className="queue-meta">{t('admin.review.none')}</p>}
          {data.documents.map((d) => (
            <p key={d.id}>
              <button type="button" className="btn btn-outline" onClick={() => download(d)}>{d.original_name}</button>
            </p>
          ))}
          <h4>{t('admin.review.history')}</h4>
          {data.history.length === 0 && <p className="queue-meta">{t('admin.review.none')}</p>}
          {data.history.map((h) => (
            <p key={h.id} className="queue-meta">
              {new Date(h.created_at).toLocaleString(i18n.language)} · {h.admin?.name || '—'} ·{' '}
              {h.action === 'document_viewed' ? t('admin.review.viewed') : t(`admin.status.${h.action}`)}
              {h.reason ? ` : ${h.reason}` : ''}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
