import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { BadgeCheck, ExternalLink } from 'lucide-react';
import './mobileMoney.css';

const TEXTS = {
  fr: { title: 'Paiement Mobile Money', sent: 'J’ai envoyé ma preuve : vérifier', open: 'Ouvrir dans un nouvel onglet' },
  en: { title: 'Mobile Money payment', sent: 'I sent my proof: check', open: 'Open in a new tab' },
  pt: { title: 'Pagamento Mobile Money', sent: 'Enviei o comprovante: verificar', open: 'Abrir em uma nova aba' },
};

// Page de paiement Mobile Money affichée dans AfroPonte, sans habillage autour
export default function MobileMoneyFrame({ url, onDone }) {
  const { i18n } = useTranslation();
  const text = TEXTS[i18n.language?.slice(0, 2)] ?? TEXTS.fr;

  // La page de retour, chargée dans le cadre, prévient que le paiement est envoyé
  useEffect(() => {
    const listen = (e) => {
      if (e.origin === window.location.origin && e.data?.type === 'afroponte:payment-return') onDone();
    };
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, [onDone]);

  return (
    <>
      <iframe className="mm-frame" src={url} title={text.title} />
      {/* Reste visible en bas de la fenêtre pendant le défilement */}
      <div className="mm-bar">
        <button type="button" className="mm-done" onClick={onDone}>
          <BadgeCheck size={18} /> {text.sent}
        </button>
        <a className="mm-link" href={url} target="_blank" rel="noreferrer">
          <ExternalLink size={14} /> {text.open}
        </a>
      </div>
    </>
  );
}
