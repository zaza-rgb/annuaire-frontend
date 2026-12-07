import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  BarChart3,
  Bell,
  ChevronDown,
  Images,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  PlusCircle,
  Settings,
  ShieldCheck,
  Star,
  Store,
  Undo2,
  User,
} from 'lucide-react';
import api from '../../api';
import VerificationBanner from '../../components/VerificationBanner.jsx';
import '../../merchant-dashboard.css';
import '../../merchant-layout.css';

// Libellés par défaut si une clé manque dans les fichiers de traduction.
const DEFAULT_LABELS = {
  dashboard: 'Tableau de bord',
  business: 'Mon établissement',
  register: 'Inscrire mon établissement',
  profile: 'Profil',
  photos: 'Galerie photos',
  reviews: 'Mes avis',
  messages: 'Messagerie',
  stats: 'Statistiques',
  notifications: 'Notifications',
  settings: 'Paramètres',
  security: 'Sécurité',
};

function readUser() {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null');
  } catch {
    return null;
  }
}

// Menu de l'espace commerçant (maquette « Espace Commerçant »).
// Un élément sans `to` n'a pas encore de page : il est affiché grisé avec « Bientôt ».
// Un commerçant n'a qu'une activité : tant qu'il n'en a pas, le menu propose « Inscrire mon établissement » ;
// dès qu'il en a une (en attente ou validée), cette entrée devient « Mon établissement » (page de sa fiche).
function buildItems(businessId) {
  return [
    { key: 'dashboard', to: '/merchant', end: true, icon: LayoutDashboard },
    businessId
      ? { key: 'business', to: `/merchant/${businessId}/edit`, icon: Store }
      : { key: 'register', to: '/merchant/new', icon: PlusCircle },
    // Profil : page /merchant/profile (téléphone, ville, type de vendeur ; obligatoire pour créer une fiche)
    { key: 'profile', to: '/merchant/profile', icon: User },
    // Galerie photos : page /merchant/gallery (photos facultatives, validées par l'admin)
    { key: 'photos', to: '/merchant/gallery', icon: Images },
    // Mes avis : page /merchant/reviews (avis validés, réponses du commerçant)
    { key: 'reviews', to: '/merchant/reviews', icon: Star },
    { key: 'messages', to: '/messages', icon: MessageCircle },
    // Statistiques : page /merchant/stats (visites, consultations, note, messages)
    { key: 'stats', to: '/merchant/stats', icon: BarChart3 },
    // Notifications : page /merchant/notifications (avis reçus, décisions de l'équipe)
    { key: 'notifications', to: '/merchant/notifications', icon: Bell },
    // Sécurité : page /merchant/security (Google Authenticator)
    { key: 'security', to: '/merchant/security', icon: ShieldCheck },
    { key: 'settings', to: '/profile', icon: Settings },
  ];
}

// Titre affiché dans la barre du haut selon la page
function titleKey(pathname) {
  if (pathname.endsWith('/new')) return 'register';
  if (pathname.endsWith('/edit')) return 'business';
  if (pathname.endsWith('/profile')) return 'profile';
  if (pathname.endsWith('/gallery')) return 'photos';
  if (pathname.endsWith('/reviews')) return 'reviews';
  if (pathname.endsWith('/stats')) return 'stats';
  if (pathname.endsWith('/notifications')) return 'notifications';
  if (pathname.endsWith('/security')) return 'security';
  return 'dashboard';
}

// Route parente de /merchant : menu à gauche, barre du haut, puis la page choisie dans <Outlet />.
// Pendant qu'elle est affichée, la navbar et le pied de page du site sont masqués (classe is-merchant).
// Les pages enfants reçoivent { unread, notifUnread, refreshNotifications } avec useOutletContext() :
// - unread : messages non lus
// - notifUnread : notifications non lues
// - refreshNotifications() : relit le compteur de notifications (à appeler après avoir marqué comme lu)
export default function MerchantLayout() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const name = readUser()?.name || '';
  const [businessId, setBusinessId] = useState(null);
  const [unread, setUnread] = useState(0);
  const [notifUnread, setNotifUnread] = useState(0);

  useEffect(() => {
    document.body.classList.add('is-merchant');
    return () => document.body.classList.remove('is-merchant');
  }, []);

  // On relit la fiche à chaque changement de page : le menu change dès qu'elle est créée.
  useEffect(() => {
    let alive = true;
    api
      .get('/my-businesses', { params: { per_page: 100 } })
      .then((res) => {
        if (!alive) return;
        const current = (res.data.data || []).find((b) => b.status !== 'rejected');
        setBusinessId(current ? current.id : null);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [pathname]);

  // Messages non lus (GET /conversations/unread-count), actualisés toutes les 30 secondes
  useEffect(() => {
    let alive = true;
    const load = () =>
      api
        .get('/conversations/unread-count')
        .then((res) => alive && setUnread(Number(res.data.unread_count) || 0))
        .catch(() => {});
    load();
    const timer = setInterval(load, 30000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [pathname]);

  // Notifications non lues (GET /notifications/unread-count → { count }).
  // Relues à chaque changement de page, toutes les 30 secondes, et à la demande des pages enfants.
  const refreshNotifications = useCallback(
    () =>
      api
        .get('/notifications/unread-count')
        .then((res) => setNotifUnread(Number(res.data.count) || 0))
        .catch(() => {}),
    [],
  );

  useEffect(() => {
    refreshNotifications();
    const timer = setInterval(refreshNotifications, 30000);
    return () => clearInterval(timer);
  }, [pathname, refreshNotifications]);

  // ATTENTION : à aligner sur le bouton « Déconnexion » de Navbar.jsx
  // (clés du localStorage et adresse de connexion à vérifier).
  const logout = async () => {
    try {
      await api.post('/logout');
    } catch {
      /* on déconnecte quand même côté navigateur */
    }
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.assign('/login');
  };

  const label = (key) => t(`merchant.nav.${key}`, { defaultValue: DEFAULT_LABELS[key] });
  const fmt = (n) => (n > 99 ? '99+' : n);
  // Nombre affiché en pastille à côté de chaque entrée du menu
  const counts = { messages: unread, notifications: notifUnread };

  return (
    <div className="mlay">
      <aside className="mlay-side" aria-label={t('merchant.nav.menu', { defaultValue: 'Menu' })}>
        <Link to="/" className="mlay-brand">
          afro<em>ponte</em>
        </Link>

        <nav className="mlay-nav">
          {buildItems(businessId).map(({ key, to, end, icon: Icon }) =>
            to ? (
              <NavLink
                key={key}
                to={to}
                end={end}
                className={({ isActive }) => `mlay-item${isActive ? ' is-active' : ''}`}
              >
                <Icon size={18} aria-hidden="true" />
                <span>{label(key)}</span>
                {counts[key] > 0 && <b className="mlay-count">{fmt(counts[key])}</b>}
              </NavLink>
            ) : (
              <span key={key} className="mlay-item is-soon" aria-disabled="true">
                <Icon size={18} aria-hidden="true" />
                <span>{label(key)}</span>
                <em>{t('merchant.nav.soon', { defaultValue: 'Bientôt' })}</em>
              </span>
            ),
          )}
        </nav>

        <div className="mlay-foot">
          <Link to="/" className="mlay-item">
            <Undo2 size={18} aria-hidden="true" />
            <span>{t('merchant.nav.backSite', { defaultValue: 'Retour au site' })}</span>
          </Link>
          <button type="button" className="mlay-item mlay-logout" onClick={logout}>
            <LogOut size={18} aria-hidden="true" />
            <span>{t('merchant.nav.logout', { defaultValue: 'Déconnexion' })}</span>
          </button>
        </div>

        <div className="mlay-art" aria-hidden="true" />
      </aside>

      <main className="mlay-main">
        {/* Barre du haut : titre de la page, notifications non lues, compte */}
        <header className="mlay-top">
          <h1>{label(titleKey(pathname))}</h1>
          <div className="mlay-top__right">
            <Link
              to="/merchant/notifications"
              className="mlay-bell"
              aria-label={label('notifications')}
            >
              <Bell size={22} />
              {notifUnread > 0 && <span className="mlay-bell__dot">{fmt(notifUnread)}</span>}
            </Link>
            <Link to="/profile" className="mlay-user">
              <span className="mlay-user__avatar" aria-hidden="true">
                {name.charAt(0).toUpperCase() || '?'}
              </span>
              <span className="mlay-user__name">{name}</span>
              <ChevronDown size={16} aria-hidden="true" />
            </Link>
          </div>
        </header>

        {/* E-mail à vérifier, Google Authenticator à activer */}
        <VerificationBanner />

        <Outlet context={{ unread, notifUnread, refreshNotifications }} />
      </main>
    </div>
  );
}
