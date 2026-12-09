import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../api';
import '../two-factor.css';

// Bandeau pour les commerçants et les organisateurs : e-mail à vérifier, Google Authenticator à activer.
// Il ne s'affiche pas pour les visiteurs ni les particuliers.
export default function VerificationBanner() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [me, setMe] = useState(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  // On relit le compte à chaque changement de page : le bandeau disparaît dès que tout est fait.
  useEffect(() => {
    let alive = true;
    api
      .get('/me')
      .then((res) => alive && setMe(res.data?.user || res.data))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [pathname]);

  if (!me || !['merchant', 'organizer'].includes(me.role)) return null;

  const needEmail = me.email_verified === false;
  const needTwoFactor = me.two_factor_available && !me.second_factor_active;
  if (!needEmail && !needTwoFactor) return null;

  const resend = async () => {
    setBusy(true);
    setNote('');
    try {
      await api.post('/email/verification-notification');
      setNote(t('verification.resent', 'Lien envoyé. Regarde ta boîte de réception.'));
    } catch (e) {
      setNote(
        e.response?.status === 429
          ? t('verification.tooMany', 'Trop de demandes. Réessaie plus tard.')
          : t('verification.resendError', "Impossible d'envoyer le lien pour le moment.")
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="vb" role="status">
      {needEmail && (
        <div className="vb-item">
          <span>{note || t('verification.bannerEmail', "Vérifie ton adresse e-mail : un lien de vérification t'a été envoyé.")}</span>
          <button type="button" className="btn btn-light" onClick={resend} disabled={busy}>
            {t('verification.resend', 'Renvoyer le lien')}
          </button>
        </div>
      )}
      {needTwoFactor && (
        <div className="vb-item">
          <span>{t('verification.bannerTwoFactor', 'Active Google Authenticator pour sécuriser ton compte.')}</span>
          <Link className="btn btn-primary" to={`/${me.role}/security`}>
            {t('verification.activate', 'Activer')}
          </Link>
        </div>
      )}
    </div>
  );
}
