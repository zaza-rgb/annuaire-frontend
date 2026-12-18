import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { QrCode, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useTranslation } from 'react-i18next';
import './ticket.css';

// Billet : un bouton qui ouvre le code QR au premier plan, sur fond sombre.
export default function TicketCard({ registration, autoOpen = false }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(autoOpen);
  // Dans une fenêtre <dialog>, le billet doit s'afficher à l'intérieur : sinon il reste caché derrière
  const [host, setHost] = useState(null);
  const anchor = useCallback((el) => {
    if (el) setHost(el.closest('dialog') ?? document.body);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!registration?.entry_code) return null;

  return (
    <>
      <button type="button" ref={anchor} className="tk-open" onClick={() => setOpen(true)}>
        <QrCode size={18} /> {t('events.viewTicket', 'Voir mon billet')}
      </button>
      {open && host && createPortal(
        <div className="tk-back" onClick={() => setOpen(false)}>
          <div className="tk" role="dialog" aria-modal="true" aria-label={t('events.yourTicket', 'Ton billet')}
            onClick={(e) => e.stopPropagation()}>
            <button type="button" className="tk-x" autoFocus onClick={() => setOpen(false)}
              aria-label={t('events.close', 'Fermer')}>
              <X size={20} />
            </button>
            <h3>{t('events.yourTicket', 'Ton billet')}</h3>
            {registration.full_name && <p className="tk-name">{registration.full_name}</p>}
            <div className="tk-qr">
              <QRCodeSVG value={registration.entry_code} size={220} level="M" />
            </div>
            <div className="tk-code">{registration.entry_code}</div>
            <p className="tk-hint">{t('events.codeHint', "Présente ce code à l'entrée.")}</p>
          </div>
        </div>,
        host
      )}
    </>
  );
}
