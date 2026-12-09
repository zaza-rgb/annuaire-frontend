// Notifications de l'organisateur : GET /notifications, PATCH /notifications/{id}/read, POST /notifications/read-all
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BadgeCheck, CircleCheck, CircleX, EyeOff, Info } from 'lucide-react';
import api from '../../api';
import './organizer-notifications.css';

const KINDS = {
  event_approved: [CircleCheck, 'is-good'],
  organizer_verified: [BadgeCheck, 'is-good'],
  event_rejected: [CircleX, 'is-bad'],
  event_unpublished: [EyeOff, 'is-bad'],
  event_complement_requested: [Info, 'is-warn'],
};

export default function OrganizerNotifications() {
  const { t, i18n } = useTranslation();
  const [items, setItems] = useState(null);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/notifications', { params: { per_page: 50 } });
      setItems(data.data);
      setError(false);
    } catch {
      setError(true);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const act = async (call) => {
    try { await call(); window.dispatchEvent(new Event('notifications-read')); await load(); } catch { setError(true); }
  };

  return (
    <>
      <div className="org-head">
        <h1 className="org-title">{t('organizer.nav.notifications')}</h1>
        <button type="button" className="org-btn" onClick={() => act(() => api.post('/notifications/read-all'))}>
          {t('organizer.notifications.markAll')}
        </button>
      </div>
      {error && <p className="org-error" role="alert">{t('organizer.notifications.error')}</p>}
      {items?.length === 0 && <div className="evt-empty">{t('organizer.notifications.empty')}</div>}
      <div className="onot-list">
        {items?.map((n) => {
          const [Icon, tone] = KINDS[n.kind] || [Info, ''];
          return (
            <article key={n.id} className={`onot-item ${tone}${n.read_at ? '' : ' is-unread'}`}>
              <span className="onot-icon" aria-hidden="true"><Icon size={22} /></span>
              <div className="onot-body">
                <p className="onot-title">
                  {t(`organizer.notifications.kinds.${n.kind}`, { ...n.values, interpolation: { escapeValue: false } })}
                </p>
                {n.values?.reason && <p>{t('organizer.list.reason')} : {n.values.reason}</p>}
                <p className="onot-meta">{new Date(n.created_at).toLocaleString(i18n.language)}</p>
              </div>
              <div className="onot-actions">
                {!n.read_at && (
                  <button type="button" className="org-btn" onClick={() => act(() => api.patch(`/notifications/${n.id}/read`))}>
                    {t('organizer.notifications.markRead')}
                  </button>
                )}
                {n.values?.event_id && <Link className="org-btn" to="/organizer/events">{t('organizer.nav.events')}</Link>}
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}
