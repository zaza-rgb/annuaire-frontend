import { useEffect, useState } from 'react';
import { ChevronRight, CreditCard, QrCode, Smartphone } from 'lucide-react';
import api from '../api';
import './mobileMoney.css';

const CHOICES = [
  ['card', CreditCard, 'Payer par Stripe', 'Carte Visa, Mastercard'],
  ['pix', QrCode, 'Payer par Pix', 'QR code Pix'],
  ['mobile', Smartphone, 'Autre paiement', 'Mobile Money : Moov, Mixx by Yas'],
];

// Écran affiché après le formulaire : un bouton par moyen de paiement
export default function PaymentMethods({ eventId, amount, onPick }) {
  const [methods, setMethods] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/events/${eventId}/payment-methods`)
      .then(({ data }) => setMethods(data.methods))
      .catch(() => { setMethods([]); setError('Impossible de charger les moyens de paiement.'); });
  }, [eventId]);

  const pick = async (key) => {
    setBusy(key);
    setError('');
    try {
      await onPick(key);
    } catch (e) {
      const res = e.response?.data;
      setError(Object.values(res?.errors ?? {}).flat().join(' ') || res?.message || 'Le paiement n’a pas pu démarrer.');
      setBusy('');
    }
  };

  if (!methods) return <p className="muted" role="status">…</p>;

  return (
    <div className="pm">
      <h3>Comment voulez-vous payer {amount} ?</h3>
      {error && <p className="ev-alert ev-alert-error" role="alert">{error}</p>}
      {CHOICES.map(([key, Icon, label, hint]) => {
        const off = !methods.includes(key);
        return (
          <button key={key} type="button" className="pm-item" disabled={off || Boolean(busy)} onClick={() => pick(key)}>
            <Icon size={22} aria-hidden="true" />
            <span><strong>{label}</strong><small>{off ? 'Pas encore disponible' : hint}</small></span>
            {busy === key ? '…' : <ChevronRight size={18} aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );
}
