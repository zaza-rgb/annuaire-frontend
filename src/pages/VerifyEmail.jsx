import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CircleCheck, CircleX, Clock } from 'lucide-react';

// Route : /verify-email?status=success|invalid|expired
// L'API redirige ici après le clic sur le lien reçu par e-mail.

// Espace de chaque rôle (le particulier n'a pas d'espace : accueil)
const SPACES = { merchant: '/merchant', organizer: '/organizer', admin: '/admin' };

function readRole() {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null')?.role ?? null;
  } catch {
    return null;
  }
}

export default function VerifyEmail() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const raw = params.get('status');
  const status = raw === 'success' || raw === 'expired' ? raw : 'invalid';
  const loggedIn = Boolean(localStorage.getItem('token'));
  const space = SPACES[readRole()] ?? null;

  const content = {
    success: {
      icon: <CircleCheck size={46} aria-hidden="true" />,
      title: t('verification.successTitle', 'E-mail vérifié'),
      text: t('verification.successText', 'Ton adresse e-mail est confirmée. Merci !'),
    },
    expired: {
      icon: <Clock size={46} aria-hidden="true" />,
      title: t('verification.expiredTitle', 'Lien expiré'),
      // Connecté : on renvoie vers l'espace (bandeau « Renvoyer le lien ») ; déconnecté : vers la connexion
      text: loggedIn
        ? t('verification.expiredTextLoggedIn', 'Ce lien a expiré. Demande un nouveau lien depuis ton espace.')
        : t('verification.expiredText', 'Ce lien a expiré. Connecte-toi pour en recevoir un nouveau.'),
    },
    invalid: {
      icon: <CircleX size={46} aria-hidden="true" />,
      title: t('verification.invalidTitle', 'Lien invalide'),
      text: t('verification.invalidText', "Ce lien n'est pas valide. Demande un nouveau lien depuis ton espace."),
    },
  }[status];

  // Bouton : déconnecté → connexion ; connecté → son espace (ou l'accueil pour un particulier)
  let target = '/login';
  let label = t('verification.goLogin', 'Aller à la connexion');
  if (loggedIn && space) {
    target = space;
    label = t('verification.goSpace', 'Aller à mon espace');
  } else if (loggedIn) {
    target = '/';
    label = t('verification.goHome', "Aller à l'accueil");
  }

  return (
    <div className="page narrow-520">
      <div className="panel big" style={{ textAlign: 'center' }}>
        {content.icon}
        <h2>{content.title}</h2>
        <p>{content.text}</p>
        <Link className="btn btn-primary" to={target}>
          {label}
        </Link>
      </div>
    </div>
  );
}
