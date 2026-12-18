import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import PaymentResult from '../components/PaymentResult';
import '../events.css';

// Route : /payment/success?event=ID&session_id=... (moyens de paiement qui passent par une redirection)
export default function PaymentReturn() {
  const [params] = useSearchParams();
  const { t } = useTranslation();
  const eventId = params.get('event');
  // Chargée dans le cadre de paiement : la fenêtre principale affiche le résultat
  const framed = window.self !== window.top;

  useEffect(() => {
    if (framed) window.parent.postMessage({ type: 'afroponte:payment-return' }, window.location.origin);
  }, [framed]);

  if (framed) return null;

  return (
    <div className="ev">
      <div className="ev-wrap">
        <Link className="ev-back" to={eventId ? `/events/${eventId}` : '/events'}>
          <ArrowLeft size={16} /> {t('events.registerForm.backToEvent', "Retour à l'événement")}
        </Link>
        <div className="ev-panel">
          <PaymentResult sessionId={params.get('session_id')} />
        </div>
      </div>
    </div>
  );
}
