import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../api';

const REASONS = ['insult', 'fake', 'spam', 'off_topic', 'other'];

// Libellés par défaut (utilisés si la clé de traduction n'existe pas encore)
const REASON_LABELS = {
  insult: 'Insultes ou propos injurieux',
  fake: 'Faux avis',
  spam: 'Publicité ou spam',
  off_topic: 'Hors sujet',
  other: 'Autre',
};

// Bouton « Signaler » d'un avis : POST /reviews/{id}/reports
// <ReportReviewButton reviewId={review.id} />
// Sans connexion : un lien invite à se connecter.
// className = style du bouton qui ouvre le formulaire (par exemple "rev-link" dans « Mes avis »).
export default function ReportReviewButton({ reviewId, className = 'btn btn-outline' }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  if (!localStorage.getItem('token')) {
    return (
      <Link to="/login" className={className}>
        {t('review.report.loginToReport', 'Se connecter pour signaler')}
      </Link>
    );
  }

  if (done) {
    return (
      <p className="alert-success" role="status">
        {t('review.report.sent', 'Merci, votre signalement a été envoyé.')}
      </p>
    );
  }

  if (!open) {
    return (
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {t('review.report.button', 'Signaler')}
      </button>
    );
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (!reason) {
      setError(t('review.report.chooseReason', 'Choisissez un motif.'));
      return;
    }
    setBusy(true);
    try {
      await api.post(`/reviews/${reviewId}/reports`, {
        reason,
        comment: comment.trim() || null,
      });
      setDone(true);
    } catch (err) {
      const status = err.response?.status;
      if (status === 409) setError(t('review.report.already', 'Vous avez déjà signalé cet avis.'));
      else if (status === 403) setError(t('review.report.own', 'Vous ne pouvez pas signaler votre propre avis.'));
      else if (status === 404) setError(t('review.report.notFound', 'Cet avis n’est plus disponible.'));
      else if (status === 429) setError(t('review.report.tooMany', 'Trop de demandes, réessayez dans une minute.'));
      else setError(err.response?.data?.message || t('review.report.error', 'Impossible d’envoyer le signalement.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="report-review" onSubmit={submit} noValidate>
      <label className="field">
        <span>{t('review.report.reason', 'Motif')}</span>
        <select value={reason} onChange={(e) => setReason(e.target.value)}>
          <option value="">{t('review.report.choose', 'Choisir…')}</option>
          {REASONS.map((r) => (
            <option key={r} value={r}>
              {t(`review.report.reasons.${r}`, { defaultValue: REASON_LABELS[r] })}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        <span>{t('review.report.comment', 'Commentaire (facultatif)')}</span>
        <textarea rows={3} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} />
      </label>

      {error && <p className="alert-error" role="alert">{error}</p>}

      <div className="report-review-actions">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {t('review.report.send', 'Envoyer le signalement')}
        </button>
        <button type="button" className="btn btn-outline" disabled={busy} onClick={() => setOpen(false)}>
          {t('review.report.cancel', 'Annuler')}
        </button>
      </div>
    </form>
  );
}