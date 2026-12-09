import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bell, CheckCheck, ChevronRight, Images, ShieldCheck, Star, Store } from 'lucide-react';
import api from '../../api';
import './MerchantNotifications.css';

const PER_PAGE = 20;

// Une entrée par type de notification (`kind`) envoyé par l'API.
// `tone` colore l'icône : good = validé, bad = refusé, info = information.
const KINDS = {
  review_created: { icon: Star, tone: 'info' },
  business_approved: { icon: Store, tone: 'good' },
  business_rejected: { icon: Store, tone: 'bad' },
  photo_approved: { icon: Images, tone: 'good' },
  photo_rejected: { icon: Images, tone: 'bad' },
  claim_approved: { icon: ShieldCheck, tone: 'good' },
  claim_rejected: { icon: ShieldCheck, tone: 'bad' },
};

// Page vers laquelle mène le lien « Voir… » d'une notification (null = pas de lien)
function targetOf(n) {
  const v = n.values || {};
  switch (n.kind) {
    case 'review_created':
      return { to: '/merchant/reviews', label: 'reviews' };
    case 'photo_approved':
    case 'photo_rejected':
      return { to: '/merchant/gallery', label: 'gallery' };
    case 'business_approved':
    case 'business_rejected':
    case 'claim_approved':
      return v.business_id ? { to: `/merchant/${v.business_id}/edit`, label: 'business' } : null;
    default:
      return null;
  }
}

function dayKey(date) {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

// Regroupe la liste (déjà triée de la plus récente à la plus ancienne) par jour
function groupByDay(list) {
  const groups = [];
  const index = new Map();
  list.forEach((n) => {
    const date = new Date(n.created_at);
    const key = Number.isNaN(date.getTime()) ? 'unknown' : dayKey(date);
    if (!index.has(key)) {
      const group = { key, date, items: [] };
      index.set(key, group);
      groups.push(group);
    }
    index.get(key).items.push(n);
  });
  return groups;
}

function formatTime(iso, lang) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat(lang, { hour: '2-digit', minute: '2-digit' }).format(date);
  } catch {
    return date.toLocaleTimeString();
  }
}

function dayLabel(group, lang, t) {
  if (group.key === 'unknown') return '';
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (group.key === dayKey(now)) return t('merchant.notifications.today');
  if (group.key === dayKey(yesterday)) return t('merchant.notifications.yesterday');
  const options = { weekday: 'long', day: 'numeric', month: 'long' };
  if (group.date.getFullYear() !== now.getFullYear()) options.year = 'numeric';
  try {
    return new Intl.DateTimeFormat(lang, options).format(group.date);
  } catch {
    return group.date.toLocaleDateString();
  }
}

// Page /merchant/notifications : notifications regroupées par jour, filtre Toutes / Non lues,
// « Tout marquer comme lu », clic sur une notification = marquée comme lue,
// et un lien « Voir… » vers la page concernée.
// Le compteur du menu est tenu à jour grâce à refreshNotifications() fourni par MerchantLayout.
export default function MerchantNotifications() {
  const { t, i18n } = useTranslation();
  const outlet = useOutletContext() || {};
  const { refreshNotifications } = outlet;
  const unreadCount = Number(outlet.notifUnread) || 0;

  const [filter, setFilter] = useState('all'); // 'all' | 'unread'
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [items, setItems] = useState([]);
  const [lastPage, setLastPage] = useState(1);
  const [status, setStatus] = useState('loading'); // 'loading' | 'ready' | 'error'
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(false);

  // Chargement de la liste (GET /notifications?filter=…&page=…&per_page=…)
  useEffect(() => {
    let alive = true;
    setStatus('loading');
    api
      .get('/notifications', { params: { filter, page, per_page: PER_PAGE } })
      .then((res) => {
        if (!alive) return;
        const body = res.data || {};
        const list = body.data || [];
        const last = Number(body.last_page) || 1;
        // Si la page demandée n'existe plus (dernière page vidée), on revient en arrière.
        if (list.length === 0 && page > 1) {
          setPage(Math.min(page - 1, last));
          return;
        }
        setItems(list);
        setLastPage(last);
        setStatus('ready');
      })
      .catch(() => {
        if (alive) setStatus('error');
      });
    return () => {
      alive = false;
    };
  }, [filter, page, reloadKey]);

  const changeFilter = (next) => {
    if (next === filter) return;
    setActionError(false);
    setFilter(next);
    setPage(1);
  };

  // Clic sur une notification : on la marque comme lue (PATCH /notifications/{id}/read)
  const markRead = async (notification) => {
    if (notification.read_at) return;
    setActionError(false);
    const readAt = new Date().toISOString();
    setItems((list) => list.map((n) => (n.id === notification.id ? { ...n, read_at: readAt } : n)));
    try {
      await api.patch(`/notifications/${notification.id}/read`);
      if (refreshNotifications) refreshNotifications();
    } catch {
      setItems((list) =>
        list.map((n) => (n.id === notification.id ? { ...n, read_at: null } : n)),
      );
      setActionError(true);
    }
  };

  // POST /notifications/read-all
  const markAll = async () => {
    setBusy(true);
    setActionError(false);
    try {
      await api.post('/notifications/read-all');
      if (refreshNotifications) refreshNotifications();
      setPage(1);
      setReloadKey((k) => k + 1);
    } catch {
      setActionError(true);
    } finally {
      setBusy(false);
    }
  };

  // Le texte n'est jamais stocké par l'API : on le fabrique ici dans la langue de l'utilisateur.
  const message = (notification) => {
    const kind = KINDS[notification.kind] ? notification.kind : 'unknown';
    return t(`merchant.notifications.kinds.${kind}`, {
      ...(notification.values || {}),
      interpolation: { escapeValue: false },
    });
  };

  const groups = groupByDay(items);

  return (
    <div className="mnot">
      <p className="mnot-intro">{t('merchant.notifications.intro')}</p>

      <div className="mnot-bar">
        <div className="mnot-filters" role="group" aria-label={t('merchant.notifications.filterLabel')}>
          {['all', 'unread'].map((f) => (
            <button
              key={f}
              type="button"
              className={`mnot-filter${filter === f ? ' is-active' : ''}`}
              aria-pressed={filter === f}
              onClick={() => changeFilter(f)}
            >
              {t(`merchant.notifications.filter.${f}`)}
              {f === 'unread' && unreadCount > 0 && (
                <b className="mnot-filter__count">{unreadCount > 99 ? '99+' : unreadCount}</b>
              )}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="mnot-readall"
          onClick={markAll}
          disabled={busy || unreadCount === 0}
        >
          <CheckCheck size={16} aria-hidden="true" />
          <span>{t('merchant.notifications.markAll')}</span>
        </button>
      </div>

      {actionError && (
        <p className="mnot-message mnot-message--error" role="alert">
          {t('merchant.notifications.actionError')}
        </p>
      )}

      {status === 'loading' && (
        <div role="status">
          <span className="mnot-sr">{t('merchant.notifications.loading')}</span>
          <div className="mnot-skeletons" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="mnot-skeleton">
                <span className="mnot-skeleton__icon" />
                <span className="mnot-skeleton__lines">
                  <span />
                  <span />
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {status === 'error' && (
        <p className="mnot-message mnot-message--error" role="alert">
          {t('merchant.notifications.loadError')}
        </p>
      )}

      {status === 'ready' && items.length === 0 && (
        <div className="mnot-empty">
          <span className="mnot-empty__icon" aria-hidden="true">
            <Bell size={26} />
          </span>
          <p>
            {filter === 'unread'
              ? t('merchant.notifications.emptyUnread')
              : t('merchant.notifications.empty')}
          </p>
        </div>
      )}

      {status === 'ready' &&
        groups.map((group) => (
          <section key={group.key} className="mnot-group">
            <h2 className="mnot-day">{dayLabel(group, i18n.language, t)}</h2>
            <ul className="mnot-list">
              {group.items.map((n) => {
                const meta = KINDS[n.kind] || { icon: Bell, tone: 'info' };
                const Icon = meta.icon;
                const isUnread = !n.read_at;
                const go = targetOf(n);
                return (
                  <li key={n.id}>
                    <div
                      className={`mnot-item mnot-item--${meta.tone}${isUnread ? ' is-unread' : ''}`}
                    >
                      <button type="button" className="mnot-main" onClick={() => markRead(n)}>
                        <span className="mnot-icon" aria-hidden="true">
                          <Icon size={20} />
                        </span>
                        <span className="mnot-text">
                          {isUnread && (
                            <span className="mnot-sr">{t('merchant.notifications.unreadLabel')} : </span>
                          )}
                          {message(n)}
                        </span>
                        <time className="mnot-time" dateTime={n.created_at}>
                          {formatTime(n.created_at, i18n.language)}
                        </time>
                      </button>
                      {go && (
                        <Link className="mnot-go" to={go.to} onClick={() => markRead(n)}>
                          {t(`merchant.notifications.links.${go.label}`)}
                          <ChevronRight size={15} aria-hidden="true" />
                        </Link>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}

      {status === 'ready' && lastPage > 1 && (
        <nav className="mnot-pager" aria-label="Pagination">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            {t('merchant.notifications.prev')}
          </button>
          <span>{t('merchant.notifications.pageOf', { page, last: lastPage })}</span>
          <button type="button" disabled={page >= lastPage} onClick={() => setPage((p) => p + 1)}>
            {t('merchant.notifications.next')}
          </button>
        </nav>
      )}
    </div>
  );
}
