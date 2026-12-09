// src/pages/organizer/eventData.js
// Conversion entre l'événement de l'API, les champs du formulaire et le corps envoyé.

export const EMPTY = {
  title: '', description: '', event_category_id: '', language_ids: [],
  starts_at: '', ends_at: '', is_online: false, online_url: '',
  city: '', address: '', latitude: '', longitude: '',
  registration_required: true, unlimited_capacity: false, capacity: '',
  contact_email: '', contact_phone: '', contact_whatsapp: '',
};

// Modifier l'un de ces champs sur un événement validé le remet « en attente »
export const REVIEW_FIELDS = [
  'title', 'description', 'city', 'address', 'is_online', 'online_url', 'registration_required',
];

// « 2026-12-20 18:00:00 » -> « 2026-12-20T18:00 » (format de <input type="datetime-local">)
const toInput = (s) => (s ? String(s).slice(0, 16).replace(' ', 'T') : '');
const toApiDate = (v) => (v ? `${v.replace('T', ' ')}:00` : null);
const text = (v) => v.trim() || null;
// Même nettoyage que l'API : espaces, tirets, parenthèses et points retirés
const phone = (v) => v.replace(/[\s\-().]/g, '') || null;
const number = (v) => (v === '' || v === null ? null : Number(v));

export const toForm = (e) => (!e ? { ...EMPTY } : {
  title: e.title ?? '',
  description: e.description ?? '',
  event_category_id: e.category?.id ?? e.event_category_id ?? '',
  language_ids: (e.languages ?? []).map((l) => l.id),
  starts_at: toInput(e.starts_at),
  ends_at: toInput(e.ends_at),
  is_online: Boolean(e.is_online),
  online_url: e.online_url ?? '',
  city: e.city ?? '',
  address: e.address ?? '',
  latitude: e.latitude ?? '',
  longitude: e.longitude ?? '',
  registration_required: e.registration_required === undefined ? true : Boolean(e.registration_required),
  unlimited_capacity: Boolean(e.unlimited_capacity),
  capacity: e.capacity ?? '',
  contact_email: e.contact_email ?? '',
  contact_phone: e.contact_phone ?? '',
  contact_whatsapp: e.contact_whatsapp ?? '',
});

export function toPayload(f) {
  const unlimited = f.registration_required && f.unlimited_capacity;
  return {
    title: f.title.trim(),
    description: text(f.description),
    event_category_id: number(f.event_category_id),
    language_ids: f.language_ids.map(Number),
    starts_at: toApiDate(f.starts_at),
    ends_at: toApiDate(f.ends_at),
    is_online: f.is_online,
    online_url: f.is_online ? text(f.online_url) : null,
    city: f.is_online ? null : text(f.city),
    address: f.is_online ? null : text(f.address),
    latitude: f.is_online ? null : number(f.latitude),
    longitude: f.is_online ? null : number(f.longitude),
    registration_required: f.registration_required,
    unlimited_capacity: unlimited,
    capacity: f.registration_required && !unlimited ? number(f.capacity) : null,
    contact_email: text(f.contact_email),
    contact_phone: phone(f.contact_phone),
    contact_whatsapp: phone(f.contact_whatsapp),
  };
}

// Création : on n'envoie pas les champs vides
export const withoutEmpty = (body) => Object.fromEntries(
  Object.entries(body).filter(([, v]) => v !== null && !(Array.isArray(v) && v.length === 0))
);

// Modification : seulement les champs qui ont changé
export function changedFields(body, event) {
  const base = toPayload(toForm(event));
  const norm = (v) => JSON.stringify(Array.isArray(v) ? [...v].sort((a, b) => a - b) : v);
  return Object.fromEntries(Object.entries(body).filter(([k, v]) => norm(v) !== norm(base[k])));
}

// La réponse peut être l'événement seul, ou rangé sous « data » ou « event »
export const unwrap = (d) => d?.data ?? d?.event ?? d;

// Étape (0 à 4) où se trouve chaque champ, pour y revenir en cas d'erreur
export const STEP_OF = {
  title: 0, description: 0, event_category_id: 0, language_ids: 0,
  starts_at: 1, ends_at: 1, is_online: 1, online_url: 1, city: 1, address: 1, latitude: 1, longitude: 1,
  registration_required: 2, unlimited_capacity: 2, capacity: 2,
  contact_email: 2, contact_phone: 2, contact_whatsapp: 2,
  photo: 3,
};
