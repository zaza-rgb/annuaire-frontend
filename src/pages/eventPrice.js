// src/pages/eventPrice.js
// Lot G : affichage Gratuit / Payant et prix des billets (cartes et fiche d'un événement).
export const money = (amount, currency = 'BRL', lang = 'fr') => {
  try {
    return new Intl.NumberFormat(lang, { style: 'currency', currency }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
};

// Prix le plus bas parmi les billets (null s'il n'y en a pas)
export const lowestPrice = (ev) => {
  const prices = (ev.tickets ?? []).map((tk) => tk.price).filter((p) => p != null);
  return prices.length ? Math.min(...prices) : null;
};

// « Gratuit », ou « Payant · à partir de R$ 20,00 »
export function priceLabel(ev, t, lang) {
  if (ev.is_free !== false) return t('events.free', 'Gratuit');
  const low = lowestPrice(ev);
  return low == null
    ? t('events.paid', 'Payant')
    : t('events.fromPrice', { price: money(low, ev.currency, lang), defaultValue: 'À partir de {{price}}' });
}
