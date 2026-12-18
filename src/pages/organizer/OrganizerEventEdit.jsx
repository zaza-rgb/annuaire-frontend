// src/pages/organizer/OrganizerEventEdit.jsx
// Modifier un événement : GET puis PUT /api/v1/organizer/events/{id}.
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../../api';
import EventForm from './EventForm';
import { unwrap } from './eventData';
import { parseLocal } from './useOrganizerEvents';
import { useHostSpace } from './hostSpace';

export default function OrganizerEventEdit() {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const { eventsPath } = useHostSpace();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    api.get(`${eventsPath}/${id}`)
      .then(({ data }) => { if (!cancelled) setEvent(unwrap(data)); })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [id, eventsPath]);

  if (loading) return <p className="org-sub">{t('organizer.edit.loading', 'Chargement…')}</p>;

  const back = (
    <Link className="org-btn" to={eventsPath}>{t('organizer.edit.back', 'Retour à mes événements')}</Link>
  );

  if (!event) {
    return (
      <>
        <p className="org-error" role="alert">{t('organizer.edit.notFound', 'Événement introuvable.')}</p>
        {back}
      </>
    );
  }

  const end = parseLocal(event.ends_at);
  const ended = end ? end < new Date() : false;
  // L'API refuse toute modification d'un événement annulé ou terminé.
  // Exception : un brouillon périmé reste ouvert pour corriger ses dates (409 draft_expired sinon).
  const locked = event.status === 'cancelled' || (ended && event.status !== 'draft');

  if (locked) {
    return (
      <>
        <p className="org-error" role="alert">
          {t('organizer.edit.locked', 'Cet événement est annulé ou terminé : il ne peut plus être modifié.')}
        </p>
        {back}
      </>
    );
  }

  return (
    <>
      <h1 className="org-title">{t('organizer.edit.title', 'Modifier l’événement')}</h1>
      <p className="org-sub">{event.title}</p>
      {event.status === 'approved' && (
        <p className="org-hint">
          {t('organizer.eventForm.reviewHint', 'Si vous changez le titre, la description, le format, le lieu, le lien, l’inscription ou l’affiche, l’événement repassera en attente de validation.')}
        </p>
      )}
      {event.status === 'rejected' && (
        <p className="org-hint">
          {t('organizer.edit.rejectedHint', 'Cet événement a été refusé : après modification, il repassera en attente de validation.')}
        </p>
      )}
      <EventForm
        key={event.id}
        event={event}
        onDone={(result) => navigate(eventsPath, {
          state: result === 'submitted' ? { created: true } : { updated: true },
        })}
        onCancel={() => navigate(eventsPath)}
      />
    </>
  );
}
