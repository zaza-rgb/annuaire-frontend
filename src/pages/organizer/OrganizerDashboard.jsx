// src/pages/organizer/OrganizerDashboard.jsx
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useOrganizerEvents, parseLocal } from './useOrganizerEvents';
import EventRow from './EventRow';

export default function OrganizerDashboard() {
  const { t } = useTranslation();
  // Décision provisoire : chiffres calculés côté front sur les 100 derniers événements.
  const { items, loading, error } = useOrganizerEvents({ perPage: 100 });

  const now = Date.now();
  const total = items.length;
  const registrations = items.reduce((n, e) => n + (e.registered_count ?? 0), 0);
  const pending = items.filter((e) => e.status === 'pending').length;
  const upcoming = items.filter(
    (e) => e.status === 'approved' && parseLocal(e.starts_at) > now
  ).length;

  // Présences enregistrées : somme de checked_in_count (renvoyé par GET /organizer/events)
  const present = items.reduce((n, e) => n + (e.checked_in_count ?? 0), 0);

  // Taux de participation : présences / inscrits, sur les événements validés déjà commencés
  // (un événement à venir n'a pas encore de présences, il fausserait le taux).
  const started = items.filter((e) => e.status === 'approved' && parseLocal(e.starts_at) <= now);
  const startedRegistered = started.reduce((n, e) => n + (e.registered_count ?? 0), 0);
  const startedPresent = started.reduce((n, e) => n + (e.checked_in_count ?? 0), 0);
  const rate = startedRegistered > 0 ? `${Math.round((startedPresent / startedRegistered) * 100)} %` : '—';

  const cards = [
    { v: total, l: t('organizer.stats.created', 'Événements créés') },
    { v: registrations, l: t('organizer.stats.registrations', 'Total inscrits') },
    { v: present, l: t('organizer.stats.present', 'Présences enregistrées') },
    {
      v: rate,
      l: t('organizer.stats.rate', 'Taux de participation'),
      hint: t('organizer.stats.rateHint', 'Présences sur inscrits, pour les événements validés déjà commencés'),
    },
    { v: upcoming, l: t('organizer.stats.upcoming', 'Événements à venir') },
    { v: pending, l: t('organizer.stats.pending', 'En attente de validation') },
  ];

  return (
    <>
      <div className="org-head">
        <h1 className="org-title">{t('organizer.dashboard.title', 'Tableau de bord')}</h1>
        <Link className="org-btn org-btn-primary" to="/organizer/events/new">
          {t('organizer.nav.create', 'Créer un événement')}
        </Link>
      </div>
      <p className="org-sub">
        {t('organizer.dashboard.subtitle', 'Gérez vos événements et suivez leur participation')}
      </p>

      <section className="org-cards" aria-busy={loading}>
        {cards.map((c) => (
          <div className="org-card" key={c.l} title={c.hint}>
            <strong>{loading ? '…' : c.v}</strong>
            <span>{c.l}</span>
          </div>
        ))}
      </section>

      <section className="org-panel">
        <header className="org-panel-head">
          <h2>{t('organizer.nav.events', 'Mes événements')}</h2>
          <Link to="/organizer/events">{t('organizer.seeAll', 'Voir tout')}</Link>
        </header>
        {error && <p className="org-error">{t('organizer.loadError', 'Impossible de charger vos événements. Réessayez.')}</p>}
        {!loading && !error && items.length === 0 && (
          <p className="org-empty">{t('organizer.empty', 'Vous n’avez pas encore d’événement.')}</p>
        )}
        <ul className="org-list">
          {items.slice(0, 5).map((e) => <EventRow key={e.id} event={e} />)}
        </ul>
      </section>
    </>
  );
}
