import { QRCodeSVG } from 'qrcode.react';
import { useTranslation } from 'react-i18next';

// Billet d'un événement : le code QR, puis le code d'entrée en dessous.
// Le code QR contient simplement le code d'entrée (8 caractères) : le pointage de l'organisateur ne change pas.
export default function TicketCard({ registration }) {
  const { t } = useTranslation();
  if (!registration?.entry_code) return null;

  return (
    <div className="ev-panel" style={{ textAlign: 'center' }}>
      <h3>{t('events.yourTicket', 'Ton billet')}</h3>
      {/* Fond blanc fixe : un code QR doit rester lisible quel que soit le thème */}
      <div style={{ display: 'inline-block', padding: 12, background: '#fff', borderRadius: 12 }}>
        <QRCodeSVG value={registration.entry_code} size={176} level="M" />
      </div>
      <div className="ev-code" style={{ marginTop: 12 }}>{registration.entry_code}</div>
      <small>{t('events.codeHint', "Présente ce code à l'entrée.")}</small>
    </div>
  );
}
