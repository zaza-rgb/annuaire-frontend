import { useEffect } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, BadgeCheck, CalendarDays, Flag, Globe, Image as ImageIcon, Languages, LayoutDashboard, LogOut, Receipt, ShieldAlert, Star, Store, Tags, Users } from 'lucide-react';


const ITEMS = [
  { to: '/admin', end: true, icon: LayoutDashboard, key: 'dashboard' },
  { to: '/admin/businesses', icon: Store, key: 'businesses' },
  { to: '/admin/events', icon: CalendarDays, key: 'events' },
  { to: '/admin/reviews', icon: Star, key: 'reviews' },
  { to: '/admin/review-reports', icon: ShieldAlert, key: 'reviewReports' },
  { to: '/admin/photos', icon: ImageIcon, key: 'photos' },
  { to: '/admin/reports', icon: Flag, key: 'reports' },
  { to: '/admin/claims', icon: BadgeCheck, key: 'claims' },
  { to: '/admin/organizers', icon: BadgeCheck, key: 'organizers' },
  { to: '/admin/users', icon: Users, key: 'users' },
  { to: '/admin/orders', icon: Receipt, key: 'orders' },
  { to: '/admin/categories', icon: Tags, key: 'categories' },
  { to: '/admin/countries', icon: Globe, key: 'countries' },
  { to: '/admin/languages', icon: Languages, key: 'languages' },
];

// Cadre de l'espace administrateur : barre latérale + page courante.
// Route : <ProtectedRoute roles={['admin']}><AdminLayout /></ProtectedRoute>
export default function AdminLayout() {
  const { t } = useTranslation();

  // Active le style pleine largeur de admin-theme.css, uniquement dans l'espace admin
  useEffect(() => {
    document.body.classList.add('is-admin');
    return () => document.body.classList.remove('is-admin');
  }, []);

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.assign('/login');
  };

  return (
    <div className="admin-shell">
      <aside className="admin-side">
        <p className="admin-side-title">{t('admin.title')}</p>
        <nav aria-label={t('admin.title')}>
          {ITEMS.map(({ to, end, icon: Icon, key }) => (
            <NavLink key={key} to={to} end={end} className={({ isActive }) => `admin-link${isActive ? ' active' : ''}`}>
              <Icon size={18} aria-hidden="true" /> {t(`admin.nav.${key}`)}
            </NavLink>
          ))}
        </nav>
        <div className="admin-side-foot">
          <Link className="admin-link" to="/">
            <ArrowLeft size={18} aria-hidden="true" /> {t('admin.nav.backToSite', 'Retour au site')}
          </Link>
          <button type="button" className="admin-link admin-link-btn" onClick={logout}>
            <LogOut size={18} aria-hidden="true" /> {t('admin.nav.logout', 'Déconnexion')}
          </button>
        </div>
      </aside>
      <main className="admin-main">
        <Outlet />
      </main>
    </div>
  );
}