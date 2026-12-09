// src/pages/organizer/OrganizerLayout.jsx
import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router-dom';
import { ArrowLeft, Building2, Check, Clock, Lock, LogOut, Mail, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import api from '../../api';
import VerificationBanner from '../../components/VerificationBanner.jsx';
import './organizer.css';
import './organizer-pending.css';

// Comme Login.jsx : le jeton et l'utilisateur sont dans localStorage (pas de contexte d'authentification).
function readUser() {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null');
  } catch {
    return null;
  }
}

// Pages ouvertes à un organisateur en attente de validation (le back refuse le reste avec 403 account_pending).
// Le profil organisateur (GET et PUT /organizer/profile) est ouvert à un compte en attente : il prépare son dossier.
const PENDING_OPEN = ['/organizer/security', '/organizer/profile'];

// Compte validé mais profil de l'organisation incomplet : seules ces pages restent ouvertes (le reste renvoie vers le profil).
const PROFILE_OPEN = ['/organizer/profile', '/organizer/security'];

// Écran affiché à la place des pages bloquées tant que le compte n'est pas validé
function PendingScreen({ user }) {
  const { t } = useTranslation();
  const emailDone = !!user?.email_verified;
  const securityDone = !!user?.two_factor_enabled;
  const profileDone = !!user?.profile_complete;

  const steps = [
    { key: 'created', state: 'done', label: t('organizer.pending.stepCreated', 'Compte créé') },
    { key: 'review', state: 'current', label: t('organizer.pending.stepReview', 'Validation par un administrateur') },
    { key: 'access', state: 'todo', label: t('organizer.pending.stepAccess', 'Accès complet') },
  ];

  return (
    <section className="pend-card" aria-labelledby="pend-title">
      <div className="pend-top">
        <div className="pend-icon" aria-hidden="true"><Clock size={28} /></div>
        <div>
          <span className="pend-chip">{t('organizer.pending.chip', 'En attente')}</span>
          <h1 id="pend-title" className="org-title pend-title">
            {t('organizer.pending.title', 'Compte en attente de validation')}
          </h1>
        </div>
      </div>

      <p className="pend-text">
        {t(
          'organizer.pending.text',
          'Un administrateur doit valider ton compte avant que tu puisses créer des événements. Tu pourras tout utiliser dès que ce sera fait.'
        )}
      </p>

      <ol className="pend-steps">
        {steps.map((s, i) => (
          <li key={s.key} className={`pend-step is-${s.state}`} aria-current={s.state === 'current' ? 'step' : undefined}>
            <span className="pend-dot" aria-hidden="true">{s.state === 'done' ? <Check size={18} /> : i + 1}</span>
            {s.label}
          </li>
        ))}
      </ol>

      <h2 className="pend-sub">{t('organizer.pending.meanwhile', 'En attendant')}</h2>
      <div className="pend-tasks">
        <div className={`pend-task${emailDone ? ' is-done' : ''}`}>
          <div className="pend-task-head">
            <span className="pend-task-icon" aria-hidden="true"><Mail size={19} /></span>
            <span className="pend-badge">
              {emailDone ? t('organizer.pending.done', 'Fait') : t('organizer.pending.todoBadge', 'À faire')}
            </span>
          </div>
          <h3>{emailDone ? t('organizer.pending.emailDone', 'Adresse e-mail vérifiée') : t('organizer.pending.emailTitle', 'Vérifier ton adresse e-mail')}</h3>
          {!emailDone && (
            <p>{t('organizer.pending.emailText', 'Un lien t’a été envoyé : clique dessus pour confirmer ton adresse. Tu peux le renvoyer depuis le bandeau en haut de la page.')}</p>
          )}
        </div>

        <div className={`pend-task${profileDone ? ' is-done' : ''}`}>
          <div className="pend-task-head">
            <span className="pend-task-icon" aria-hidden="true"><Building2 size={19} /></span>
            <span className="pend-badge">
              {profileDone ? t('organizer.pending.done', 'Fait') : t('organizer.pending.todoBadge', 'À faire')}
            </span>
          </div>
          <h3>{profileDone ? t('organizer.pending.profileDone', 'Profil de l’organisation complet') : t('organizer.pending.profileTitle', 'Compléter le profil de ton organisation')}</h3>
          {!profileDone && (
            <>
              <p>{t('organizer.pending.profileText', 'Nom, type, téléphone, ville et description : ils sont nécessaires pour soumettre un événement.')}</p>
              <Link className="org-btn org-btn-primary" to="/organizer/profile">
                {t('organizer.pending.goProfile', 'Ouvrir le profil')}
              </Link>
            </>
          )}
        </div>

        <div className={`pend-task${securityDone ? ' is-done' : ''}`}>
          <div className="pend-task-head">
            <span className="pend-task-icon" aria-hidden="true"><ShieldCheck size={19} /></span>
            <span className="pend-badge">
              {securityDone ? t('organizer.pending.done', 'Fait') : t('organizer.pending.optional', 'Facultatif')}
            </span>
          </div>
          <h3>{securityDone ? t('organizer.pending.securityDone', 'Google Authenticator activé') : t('organizer.pending.securityTitle', 'Activer Google Authenticator')}</h3>
          {!securityDone && (
            <>
              <p>{t('organizer.pending.securityText', 'Un code à usage unique protège ta connexion, en plus du code reçu par e-mail.')}</p>
              <Link className="org-btn org-btn-primary" to="/organizer/security">
                {t('organizer.pending.goSecurity', 'Ouvrir Sécurité')}
              </Link>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

export default function OrganizerLayout() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [user, setUser] = useState(readUser);

  // Relit le compte : au chargement (le statut peut avoir changé) et après l'enregistrement du profil
  // (la page du profil appelle refreshUser via le contexte de <Outlet />).
  const refreshUser = useCallback(async () => {
    try {
      const { data } = await api.get('/me');
      localStorage.setItem('user', JSON.stringify(data));
      setUser(data);
      return data;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const [unread, setUnread] = useState(0);
  useEffect(() => {
    const load = () => api.get('/notifications/unread-count').then((r) => setUnread(Number(r.data.count) || 0)).catch(() => {});
    load();
    window.addEventListener('notifications-read', load);
    return () => window.removeEventListener('notifications-read', load);
  }, [pathname]);

  const pending = user?.status === 'pending';
  const pageOpen = !pending || PENDING_OPEN.some((p) => pathname.startsWith(p));

  // Organisateur validé dont le profil n'est pas complet : le profil est obligatoire avant tout le reste.
  const profileRequired = !pending && user?.role === 'organizer' && user?.profile_complete === false;
  if (profileRequired && !PROFILE_OPEN.some((p) => pathname.startsWith(p))) {
    return <Navigate to="/organizer/profile" replace />;
  }

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    // Rechargement complet : la navbar et les favoris repartent d'un état vide
    window.location.assign('/login');
  };

  const links = [
    { to: '/organizer', end: true, label: t('organizer.nav.dashboard', 'Tableau de bord') },
    { to: '/organizer/events', end: true, label: t('organizer.nav.events', 'Mes événements') },
    { to: '/organizer/participants', end: true, label: t('organizer.nav.participants', 'Participants') },
    { to: '/organizer/events/new', end: true, label: t('organizer.nav.create', 'Créer un événement') },
    { to: '/organizer/notifications', end: true, label: t('organizer.nav.notifications', 'Notifications') + (unread ? ` (${unread})` : '') },
    // Profil de l'organisation : page /organizer/profile (ouverte à un compte en attente)
    { to: '/organizer/profile', end: true, label: t('organizer.nav.profile', 'Profil') },
    // Sécurité : page /organizer/security (Google Authenticator)
    { to: '/organizer/security', end: true, label: t('organizer.nav.security', 'Sécurité') },
  ];

  return (
    <div className="org-shell">
      <aside className="org-side">
        <div className="org-brand">{t('organizer.role', 'Organisateur')}</div>
        <nav className="org-menu">
          {links.map((l) => {
            const openPaths = pending ? PENDING_OPEN : profileRequired ? PROFILE_OPEN : null;
            const locked = openPaths && !openPaths.includes(l.to);
            if (locked) {
              return (
                <span
                  key={l.to}
                  className="org-link"
                  aria-disabled="true"
                  title={pending
                    ? t('organizer.pending.locked', 'Disponible après validation')
                    : t('organizer.gate.locked', 'Disponible après avoir complété le profil')}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', opacity: 0.55, cursor: 'not-allowed' }}
                >
                  {l.label}
                  <Lock size={14} aria-hidden="true" />
                </span>
              );
            }
            return (
              <NavLink key={l.to} to={l.to} end={l.end}
                className={({ isActive }) => 'org-link' + (isActive ? ' is-active' : '')}>
                {l.label}
              </NavLink>
            );
          })}
        </nav>
        <div className="org-foot">
          <Link className="org-link" to="/">
            <ArrowLeft size={18} aria-hidden="true" /> {t('organizer.nav.backToSite', 'Retour au site')}
          </Link>
          <button type="button" className="org-link org-logout" onClick={logout}>
            <LogOut size={18} aria-hidden="true" /> {t('organizer.nav.logout', 'Déconnexion')}
          </button>
        </div>
      </aside>
      <main className="org-main">
        {user?.name && (
          <p className="org-welcome">{t('organizer.welcome', 'Bienvenue')}, {user.name}</p>
        )}
        {/* E-mail à vérifier, Google Authenticator à activer (affiché sur toutes les pages de l'espace organisateur) */}
        <div className="vb-wrap">
          <VerificationBanner />
        </div>

        {profileRequired && (
          <p className="org-gate" role="status">
            {t('organizer.gate.text', 'Ton compte est validé. Complète le profil de ton organisation pour accéder à ton espace.')}
          </p>
        )}

        {pageOpen ? <Outlet context={{ refreshUser }} /> : <PendingScreen user={user} />}
      </main>
    </div>
  );
}
