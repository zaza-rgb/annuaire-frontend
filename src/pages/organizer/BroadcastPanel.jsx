// src/pages/organizer/BroadcastPanel.jsx
// Écrire à tous les inscrits d'un événement (ligne 69).
// POST /api/v1/events/{id}/broadcast : 5 envois par minute et 20 par heure (429 + Retry-After).
// Réponse attendue : sent_count et skipped_blocked_count.
import { confirmDialog } from '../../components/dialog';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '../../api';

// Nom du champ envoyé à l'API. À corriger ici si la documentation de l'API dit autre chose.
const BODY_FIELD = 'message';
// Attente par défaut si le 429 n'envoie pas d'en-tête Retry-After lisible
const DEFAULT_WAIT = 60;

export default function BroadcastPanel({ eventId, registeredCount = 0 }) {
  const { t } = useTranslation();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null); // { sent, skipped }
  const [error, setError] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [wait, setWait] = useState(0); // secondes restantes avant de pouvoir réessayer

  // Compte à rebours pendant Retry-After
  useEffect(() => {
    if (wait <= 0) return undefined;
    const timer = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const send = async (e) => {
    e.preventDefault();
    const text = message.trim();
    setResult(null);
    setError('');
    setFieldError('');

    if (!text) {
      setFieldError(t('organizer.broadcast.required', 'Écrivez un message avant d’envoyer.'));
      return;
    }

    const ok = await confirmDialog(
      t('organizer.broadcast.confirm', 'Envoyer ce message à {{n}} inscrits ?', { n: registeredCount })
    );
    if (!ok) return;

    setBusy(true);
    try {
      const { data } = await api.post(`/events/${eventId}/broadcast`, { [BODY_FIELD]: text });
      setResult({ sent: data?.sent_count ?? 0, skipped: data?.skipped_blocked_count ?? 0 });
      setMessage('');
    } catch (err) {
      const res = err.response;
      const s = res?.status;
      if (s === 429) {
        const secs = parseInt(res.headers?.['retry-after'], 10);
        setWait(Number.isFinite(secs) && secs > 0 ? secs : DEFAULT_WAIT);
        setError(t('organizer.broadcast.tooMany', 'Trop d’envois. Patientez avant de réessayer.'));
      } else if (s === 422) {
        const first = res.data?.errors ? Object.values(res.data.errors).flat()[0] : null;
        setFieldError(first || t('organizer.broadcast.invalid', 'Le message est invalide.'));
      } else if (s === 403 || s === 404) {
        setError(t('organizer.broadcast.forbidden', 'Envoi impossible pour cet événement.'));
      } else if (s === 409) {
        setError(res.data?.message || t('organizer.broadcast.conflict', 'Envoi refusé pour cet événement.'));
      } else {
        setError(t('organizer.broadcast.error', 'L’envoi a échoué. Réessayez.'));
      }
    } finally {
      setBusy(false);
    }
  };

  const disabled = busy || wait > 0 || registeredCount === 0;

  return (
    <section className="org-panel org-broadcast">
      <h2 className="org-h2">{t('organizer.broadcast.title', 'Écrire aux inscrits')}</h2>

      {registeredCount === 0 ? (
        <p className="org-hint">{t('organizer.broadcast.none', 'Aucun inscrit à qui écrire pour le moment.')}</p>
      ) : (
        <form onSubmit={send}>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={4}
            aria-label={t('organizer.broadcast.label', 'Message aux inscrits')}
            placeholder={t('organizer.broadcast.placeholder', 'Votre message aux inscrits…')}
            aria-invalid={fieldError ? 'true' : undefined}
          />
          {fieldError && <span className="org-field-error" role="alert">{fieldError}</span>}

          <div className="org-row-actions">
            <button type="submit" className="org-btn org-btn-primary" disabled={disabled}>
              {wait > 0
                ? t('organizer.broadcast.retryIn', 'Réessayer dans {{s}} s', { s: wait })
                : t('organizer.broadcast.send', 'Envoyer à {{n}} inscrits', { n: registeredCount })}
            </button>
          </div>
        </form>
      )}

      {error && <p className="org-error" role="alert">{error}</p>}

      {result && (
        <p className="org-success" role="status">
          {t('organizer.broadcast.sent', 'Message envoyé à {{n}} inscrits.', { n: result.sent })}
          {result.skipped > 0 &&
            ` ${t('organizer.broadcast.skipped', '{{n}} inscrits ignorés (blocage).', { n: result.skipped })}`}
        </p>
      )}

      <p className="org-hint">
        {t('organizer.broadcast.limit', 'Limite : 5 envois par minute et 20 par heure.')}
      </p>
    </section>
  );
}
