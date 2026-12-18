import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, Printer, Receipt } from 'lucide-react';
import './receipt.css';
import api from '../api';
import { apiMessage } from '../eventUtils';
import { money } from '../pages/eventPrice';
import TicketCard from './TicketCard';

// Vérifie le paiement auprès de l'API, puis affiche le billet
export default function PaymentResult({ sessionId }) {
  const { t, i18n } = useTranslation();

  const [ticket, setTicket] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const asked = useRef(false);

  // Reçu PDF : téléchargé, ou ouvert dans un onglet pour l'imprimer
  const receipt = async (print) => {
    try {
      const { data } = await api.get('/payments/receipt', { params: { session_id: sessionId }, responseType: 'blob' });
      const url = URL.createObjectURL(data);
      if (print) {
        window.open(url, '_blank');
      } else {
        const a = document.createElement('a');
        a.href = url;
        a.download = `recu-${ticket?.receipt?.number || 'afroponte'}.pdf`;
        a.click();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) {
      setError(t('events.payment.receiptError', "Le reçu n'a pas pu être téléchargé. Réessaie dans un instant."));
    }
  };

  const confirm = useCallback(async () => {
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/payments/confirm', { session_id: sessionId });
      setTicket(data);
    } catch (e) {
      setError(apiMessage(e, t('events.payment.error', "Le paiement n'a pas pu être vérifié.")));
    } finally {
      setBusy(false);
    }
  }, [sessionId, t]);

  // Une seule demande à l'ouverture de la page
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    confirm();
  }, [confirm]);

  return (
    <>
      {busy && <p className="ev-count">{t('events.payment.checking', 'Vérification du paiement…')}</p>}
      {!busy && error && (
        <>
          <p className="ev-alert ev-alert-error">{error}</p>
          <button type="button" className="ev-btn ev-btn-plum" onClick={confirm}>
            {t('events.payment.retry', 'Vérifier à nouveau')}
          </button>
        </>
      )}
      {/* Billet payant avec demande de lettre : pas de code QR avant l'acceptation */}
      {!busy && ticket?.invitation === 'pending' && (
        <section className="rc" aria-label="Paiement reçu">
          <p className="ev-alert ev-alert-success">
            {t('events.payment.letterPending', "Paiement reçu. Votre demande de lettre d'invitation est en cours d'examen par l'organisateur.")}
          </p>
          <p>
            {t('events.payment.letterNext', "Vous recevrez par e-mail votre lettre, votre reçu et votre code QR dès qu'elle sera acceptée. Si elle est refusée, votre paiement vous sera remboursé.")}
          </p>
          <dl>
            {[['Événement', ticket.event?.title], ['Billet', ticket.ticket_name], ['Nom', ticket.full_name]]
              .filter(([, value]) => value).map(([label, value]) => (
                <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
              ))}
            <div className="rc-total"><dt>Total payé</dt><dd>{money(ticket.amount, ticket.currency, i18n.language)}</dd></div>
          </dl>
        </section>
      )}
      {!busy && ticket && ticket.invitation !== 'pending' && (
        <>
          <p className="ev-alert ev-alert-success">
            {t('events.payment.success', 'Paiement confirmé. Garde ton code d’entrée.')}
          </p>
          {/* Le reçu s'affiche avant le code QR */}
          <section className="rc" aria-label="Reçu">
            <header>
              <span><Receipt size={18} aria-hidden="true" /> Reçu</span>
              <span>{ticket.receipt?.number}</span>
            </header>
            <dl>
              {[
                ['Événement', ticket.event?.title],
                ['Billet', ticket.ticket_name],
                ['Acheteur', ticket.full_name],
                ['E-mail', ticket.receipt?.email],
                ['Payé par', ticket.receipt?.method],
                ['Date', ticket.receipt?.date && new Date(ticket.receipt.date).toLocaleString(i18n.language)],
              ].filter(([, value]) => value).map(([label, value]) => (
                <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
              ))}
              <div className="rc-total"><dt>Total payé</dt><dd>{money(ticket.amount, ticket.currency, i18n.language)}</dd></div>
            </dl>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
              <button type="button" className="ev-btn ev-btn-outline ev-btn-sm" onClick={() => receipt(false)}>
                <Download size={15} aria-hidden="true" /> {t('events.payment.download', 'Télécharger le reçu (PDF)')}
              </button>
              <button type="button" className="ev-btn ev-btn-outline ev-btn-sm" onClick={() => receipt(true)}>
                <Printer size={15} aria-hidden="true" /> {t('events.payment.print', 'Imprimer')}
              </button>
            </div>
          </section>
          {ticket.email_sent && <p>{t('events.payment.emailSent', 'Ton billet et ton reçu ont été envoyés par e-mail.')}</p>}
          <TicketCard registration={ticket} />
        </>
      )}
    </>
  );
}
