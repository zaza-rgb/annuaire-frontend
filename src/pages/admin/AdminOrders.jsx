import { promptDialog } from '../../components/dialog';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '../../api';
import { money } from '../eventPrice';
import './admin-orders.css';

const PER_PAGE = 15;
const STATUSES = ['paid', 'to_refund', 'refunded', 'pending', 'expired'];

function chip(status) {
  if (status === 'paid') return 'status';
  if (status === 'to_refund' || status === 'pending') return 'status pending';
  return 'status off';
}

// Ventes et remboursements des billets payés : GET /admin/orders, POST /admin/orders/{id}/refund
export default function AdminOrders() {
  const { t, i18n } = useTranslation();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [orders, setOrders] = useState([]);
  const [totals, setTotals] = useState([]);
  const [last, setLast] = useState(1);
  const [total, setTotal] = useState(0);
  const [state, setState] = useState('loading');
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async (silent = false) => {
    if (!silent) setState('loading');
    try {
      const params = { page, per_page: PER_PAGE };
      if (status) params.status = status;
      const { data } = await api.get('/admin/orders', { params });
      const list = data.orders?.data ?? [];
      if (list.length === 0 && page > 1) { setPage(page - 1); return; }
      setOrders(list);
      setTotals(data.totals ?? []);
      setLast(data.orders?.last_page ?? 1);
      setTotal(data.orders?.total ?? list.length);
      setState('ready');
    } catch {
      setState('error');
    }
  }, [page, status]);

  useEffect(() => { load(); }, [load]);

  async function refund(order) {
    const amount = money(order.amount, order.currency, i18n.language);
    // Une seule fenêtre : confirmation et motif facultatif (Annuler = ne rien faire)
    const reason = await promptDialog({
      title: t('admin.orders.refundTitle', 'Rembourser cette commande'),
      message: order.receipt_url
        ? t('admin.orders.confirmManual', { amount, email: order.email, defaultValue: 'Mobile Money : envoyez d’abord {{amount}} à la main à {{email}} (numéro sur le reçu), puis validez. Le billet sera annulé.' })
        : t('admin.orders.confirm', { amount, email: order.email, defaultValue: 'Rembourser {{amount}} à {{email}} ? Le billet sera annulé.' }),
      label: t('admin.orders.reasonHint', 'Motif (facultatif) :'),
      confirmLabel: t('admin.orders.refundConfirm', 'Rembourser'),
      danger: true,
    });
    if (reason === null) return;

    setBusyId(order.id);
    setError('');
    setNotice('');
    try {
      await api.post(`/admin/orders/${order.id}/refund`, reason.trim() ? { reason: reason.trim() } : {});
      setNotice(t('admin.orders.done', { id: order.id, defaultValue: 'Commande {{id}} remboursée.' }));
      await load(true);
    } catch (e) {
      setError(e.response?.data?.message || t('admin.actionError'));
    } finally {
      setBusyId(null);
    }
  }

  // Totaux par devise : payées, remboursées, à rembourser
  const currencies = [...new Set(totals.map((row) => row.currency))];
  const sum = (currency, st) => totals.find((row) => row.currency === currency && row.status === st);

  const cards = [
    { st: 'paid', label: t('admin.orders.sold', 'Ventes payées') },
    { st: 'refunded', label: t('admin.orders.refunded', 'Remboursées') },
    { st: 'to_refund', label: t('admin.orders.toRefund', 'À rembourser') },
  ];

  return (
    <>
      <div className="admin-head">
        <h1 className="admin-h1">{t('admin.orders.title', 'Ventes et remboursements')}</h1>
        {state === 'ready' && <p className="muted">{t('admin.orders.count', { count: total, defaultValue: '{{count}} commande(s)' })}</p>}
      </div>

      {state === 'ready' && totals.length > 0 && (
        <div className="ord-totals">
          {cards.map(({ st, label }) => (
            <section className="panel ord-card" key={st}>
              <h2>{label}</h2>
              {currencies.map((currency) => {
                const row = sum(currency, st);
                return (
                  <p key={currency}>
                    {money(row?.amount ?? 0, currency, i18n.language)}
                    <small>{t('admin.orders.orders', { count: row?.orders ?? 0, defaultValue: '{{count}} commande(s)' })}</small>
                  </p>
                );
              })}
            </section>
          ))}
        </div>
      )}

      <div className="admin-filters">
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label={t('admin.queue.filter')}>
          <option value="">{t('admin.queue.filter')} : {t('admin.users.all')}</option>
          {STATUSES.map((s) => <option key={s} value={s}>{t(`admin.orders.status.${s}`, s)}</option>)}
        </select>
      </div>

      {notice && <p className="alert alert-success" role="status">{notice}</p>}
      {error && <p className="alert alert-error" role="alert">{error}</p>}
      {state === 'loading' && <p className="muted" role="status">…</p>}
      {state === 'error' && <p className="alert alert-error" role="alert">{t('admin.queue.loadError')}</p>}
      {state === 'ready' && orders.length === 0 && <div className="panel empty">{t('admin.orders.empty', 'Aucune commande.')}</div>}

      {state === 'ready' && orders.length > 0 && (
        <div className="admin-table-wrap panel">
          <table className="admin-table">
            <thead>
              <tr>
                <th>{t('admin.orders.number', 'N°')}</th>
                <th>{t('admin.orders.event', 'Événement')}</th>
                <th>{t('admin.orders.ticket', 'Billet')}</th>
                <th>{t('admin.orders.amount', 'Montant')}</th>
                <th>{t('admin.orders.buyer', 'Acheteur')}</th>
                <th>{t('admin.queue.filter')}</th>
                <th>{t('admin.orders.date', 'Date')}</th>
                <th><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => {
                const date = o.refunded_at || o.paid_at;
                return (
                  <tr key={o.id}>
                    <td>{o.id}</td>
                    <td>{o.event?.title}</td>
                    <td>{o.ticket_name}</td>
                    <td>
                      {money(o.amount, o.currency, i18n.language)}
                      {o.receipt_url && <small><br /><a href={o.receipt_url} target="_blank" rel="noreferrer">{t('admin.orders.receipt', 'Reçu Mobile Money')}</a></small>}
                    </td>
                    <td className="ord-buyer">{o.full_name}<small>{o.email}</small></td>
                    <td>
                      <span className={chip(o.status)}>{t(`admin.orders.status.${o.status}`, o.status)}</span>
                      {o.refund_reason && <span className="ord-reason">{o.refund_reason}</span>}
                    </td>
                    <td>{date ? new Date(date.replace(' ', 'T')).toLocaleString(i18n.language) : ''}</td>
                    <td className="admin-cell-action">
                      {(o.status === 'paid' || o.status === 'to_refund') && (
                        <button type="button" className="btn btn-outline" disabled={busyId === o.id} onClick={() => refund(o)}>
                          {t('admin.orders.refund', 'Rembourser')}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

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
