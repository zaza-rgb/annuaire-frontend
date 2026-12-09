// src/pages/organizer/OrganizerEventNew.jsx
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import EventForm from './EventForm';

export default function OrganizerEventNew() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <>
      <h1 className="org-title">{t('organizer.nav.create', 'Créer un événement')}</h1>
      <p className="org-sub">{t('organizer.form.subtitle', 'Partagez un événement avec la communauté')}</p>
      <EventForm
        onDone={() => navigate('/organizer/events', { state: { created: true } })}
        onCancel={() => navigate('/organizer/events')}
      />
    </>
  );
}
