import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

const SCRIPT = 'https://js.stripe.com/dahlia/stripe.js';
const KEY = import.meta.env.VITE_STRIPE_PUBLIC_KEY;

let loading = null;
// Stripe.js doit toujours être chargé depuis js.stripe.com, une seule fois
function loadStripe() {
  if (window.Stripe) return Promise.resolve(window.Stripe(KEY));
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT;
    script.onload = resolve;
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error('Stripe.js inaccessible'));
    };
    document.head.appendChild(script);
  });
  return loading.then(() => window.Stripe(KEY));
}

// Stripe n'accepte qu'un formulaire à la fois : les montages se font l'un après l'autre
let queue = Promise.resolve();

export default function StripeEmbeddedForm({ clientSecret, onComplete }) {
  const { t } = useTranslation();
  const box = useRef(null);
  const done = useRef(onComplete);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    done.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    let cancelled = false;
    let checkout = null;

    queue = queue.then(async () => {
      if (cancelled) return;
      try {
        if (!KEY) throw new Error('VITE_STRIPE_PUBLIC_KEY manquante');
        const stripe = await loadStripe();
        const created = await stripe.createEmbeddedCheckoutPage({
          fetchClientSecret: async () => clientSecret,
          onComplete: () => done.current(),
        });
        if (cancelled) {
          created.destroy();
          return;
        }
        checkout = created;
        checkout.mount(box.current);
      } catch (e) {
        console.error(e);
        if (!cancelled) setFailed(true);
      }
    });

    return () => {
      cancelled = true;
      checkout?.destroy();
      checkout = null;
    };
  }, [clientSecret]);

  return (
    <>
      {failed && (
        <p className="ev-alert ev-alert-error">
          {t('events.payment.formError', 'Le formulaire de paiement ne peut pas s’afficher. Réessaie plus tard.')}
        </p>
      )}
      <div ref={box} />
    </>
  );
}
