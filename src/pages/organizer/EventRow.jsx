// src/pages/organizer/EventRow.jsx
import { confirmDanger } from '../../components/dialog';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../../api';
import { STATUS_KEYS, parseLocal, timeOf } from './useOrganizerEvents';
import { useHostSpace } from './hostSpace';

export default function EventRow({ event, onChanged }) {
  const { t, i18n } = useTranslation();
  const [status, setStatus] = useState(event.status);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { eventsPath } = useHostSpace();

  useEffect(() => { setStatus(event.status); }, [event.status]);

  const st = STATUS_KEYS[status] ?? STATUS_KEYS.pending;
  const start = parseLocal(event.starts_at);
  const end = parseLocal(event.ends_at);
  const date = start
    ? start.toLocaleDateString(i18n.language, { day: 'numeric', month: 'short', year: 'numeric' })
    : '';

  // L'API refuse (409) de modifier ou d'annuler un événement annulé ou terminé : on masque les boutons.
  const ended = end ? end < new Date() : false;
  const canChange = status !== 'cancelled' && !ended;

  // PATCH /api/v1/organizer/events/{id}/cancel (ligne 65)
  const cancelEvent = async () => {
    const ok = await confirmDanger(
      t(
        'organizer.actions.cancelConfirm',
        'Annuler « {{title}} » ? Cette action est définitive. Les inscrits ne sont pas prévenus automatiquement.',
        { title: event.title, interpolation: { escapeValue: false } }
      )
    );
    if (!ok) return;
    setBusy(true);
    setError('');
    try {
      await api.patch(`${eventsPath}/${event.id}/cancel`);
      setStatus('cancelled');
      if (onChanged) onChanged();
    } catch (e) {
      setError(
        e.response?.status === 409
          ? t('organizer.actions.cancelConflict', 'Cet événement est déjà annulé ou terminé.')
          : t('organizer.actions.cancelError', 'L’annulation a échoué. Réessayez.')
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="org-row">
      <div className="org-row-main">
        <strong>{event.title}</strong>
        <span>{[date, timeOf(event.starts_at), event.city].filter(Boolean).join(' • ')}</span>
        {error && <span className="org-field-error" role="alert">{error}</span>}
      </div>
      <span className={`org-badge ${st.cls}`}>{t(st.key, st.fallback)}</span>
      <span className="org-row-count">
        {t('organizer.registered', '{{n}} inscrits', { n: event.registered_count ?? 0 })}
        {event.places_left != null &&
          ` • ${t('organizer.left', '{{n}} places restantes', { n: Math.max(event.places_left, 0) })}`}
      </span>
      <div className="org-row-actions">
        {/* Inscrits, pointage et message aux inscrits (lignes 67, 68, 69) : événement validé ou annulé */}
        {(status === 'approved' || status === 'cancelled') && (
          <Link
            className="org-btn"
            to={`${eventsPath}/${event.id}/registrations`}
            state={{ title: event.title }}
          >
            {t('organizer.registrations.open', 'Inscrits')}
          </Link>
        )}
        {/* La fiche publique répond 404 tant que l'événement n'est pas validé (section 29) */}
        {status === 'approved' && (
          <Link className="org-btn" to={`/events/${event.id}`}>
            {t('organizer.view', 'Voir la fiche')}
          </Link>
        )}
        {canChange && (
          <>
            <Link className="org-btn" to={`${eventsPath}/${event.id}/edit`} state={{ event }}>
              {t('organizer.actions.edit', 'Modifier')}
            </Link>
            <button type="button" className="org-btn org-btn-danger" onClick={cancelEvent} disabled={busy}>
              {t('organizer.actions.cancel', 'Annuler l’événement')}
            </button>
          </>
        )}
      </div>
    </li>
  );
}
