// src/pages/organizer/OrganizerEventNew.jsx
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import EventForm from './EventForm';
import { useHostSpace } from './hostSpace';

export default function OrganizerEventNew() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { eventsPath } = useHostSpace();

  return (
    <>
      <h1 className="org-title">{t('organizer.nav.create', 'Créer un événement')}</h1>
      <p className="org-sub">{t('organizer.form.subtitle', 'Partagez un événement avec la communauté')}</p>
      <EventForm
        onDone={() => navigate(eventsPath, { state: { created: true } })}
        onCancel={() => navigate(eventsPath)}
      />
    </>
  );
}
