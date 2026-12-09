// Organisateurs et badge « vérifié » : GET /admin/organizers, PATCH /admin/organizers/{id}/verification
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '../../api';

export default function AdminOrganizers() {
  const { t } = useTranslation();
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [last, setLast] = useState(1);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/organizers', { params: { page } });
      setItems(data.data);
      setLast(data.last_page);
    } catch {
      setError(t('admin.queue.loadError'));
    }
  }, [page, t]);

  useEffect(() => { load(); }, [load]);

  const toggle = async (o) => {
    setError('');
    try {
      await api.patch(`/admin/organizers/${o.id}/verification`, { verified: !o.verified });
      await load();
    } catch (e) {
      setError(e.response?.data?.message || t('admin.actionError'));
    }
  };

  return (
    <>
      <div className="admin-head"><h1 className="admin-h1">{t('admin.nav.organizers')}</h1></div>
      {error && <p className="alert alert-error" role="alert">{error}</p>}
      <ul className="queue">
        {items.map((o) => (
          <li key={o.id} className="panel queue-item">
            <div className="queue-body">
              <h3>{o.organization_name || o.name}</h3>
              <p className="queue-meta">{[o.name, o.email, o.city, o.phone].filter(Boolean).join(' · ')}</p>
              <p className="queue-meta">
                <span className={o.verified ? 'status' : 'status wait'}>
                  {t(o.verified ? 'admin.organizers.verified' : 'admin.organizers.unverified')}
                </span>
                {!o.profile_complete && ` ${t('admin.organizers.incomplete')}`}
              </p>
            </div>
            <div className="queue-actions">
              <button type="button" className={`btn ${o.verified ? 'btn-outline' : 'btn-green'}`} disabled={!o.verified && !o.profile_complete} onClick={() => toggle(o)}>
                {t(o.verified ? 'admin.organizers.remove' : 'admin.organizers.verify')}
              </button>
            </div>
          </li>
        ))}
      </ul>
      {last > 1 && (
        <nav className="pagination">
          <button className="btn btn-outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t('admin.prev')}</button>
          <span>{t('admin.page', { current: page, last })}</span>
          <button className="btn btn-outline" disabled={page >= last} onClick={() => setPage(page + 1)}>{t('admin.next')}</button>
        </nav>
      )}
    </>
  );
}
