// src/pages/organizer/eventData.js
// Conversion entre l'événement de l'API, les champs du formulaire et le corps envoyé.
// Socle v4 : le champ « format » (in_person, online, hybrid) remplace is_online.
import { formatOf, needsUrl, needsVenue } from './hostSpace';

export const EMPTY = {
  title: '', description: '', event_category_id: '', language_ids: [],
  starts_at: '', ends_at: '', format: 'in_person', online_url: '',
  country_code: 'BR', city: '', address: '', latitude: '', longitude: '',
  registration_required: true, is_free: true, currency: 'BRL', unlimited_capacity: false, capacity: '',
  contact_email: '', contact_phone: '', contact_whatsapp: '',
  // Lot I : informations de la page de l'événement (toutes facultatives)
  official_website: '', target_audience: '', access_conditions: '', min_age: '', registration_deadline: '',
  program: '', transport_info: '', accommodation_info: '', catering_info: '', accessibility_info: '',
  refund_policy: '',
};

const INFO_TEXT = [
  'official_website', 'target_audience', 'access_conditions', 'program', 'transport_info',
  'accommodation_info', 'catering_info', 'accessibility_info', 'refund_policy',
];

// Modifier l'un de ces champs sur un événement validé le remet « en attente »
export const REVIEW_FIELDS = [
  'title', 'description', 'country_code', 'city', 'address', 'format', 'online_url', 'registration_required', 'is_free',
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
  format: formatOf(e),
  online_url: e.online_url ?? '',
  country_code: e.country_code ?? 'BR',
  city: e.city ?? '',
  address: e.address ?? '',
  latitude: e.latitude ?? '',
  longitude: e.longitude ?? '',
  registration_required: e.registration_required === undefined ? true : Boolean(e.registration_required),
  is_free: e.is_free === undefined ? true : Boolean(e.is_free),
  currency: e.currency ?? 'BRL',
  unlimited_capacity: Boolean(e.unlimited_capacity),
  capacity: e.capacity ?? '',
  contact_email: e.contact_email ?? '',
  contact_phone: e.contact_phone ?? '',
  contact_whatsapp: e.contact_whatsapp ?? '',
  ...Object.fromEntries(INFO_TEXT.map((k) => [k, e.info?.[k] ?? ''])),
  min_age: e.info?.min_age ?? '',
  registration_deadline: toInput(e.info?.registration_deadline),
});

export function toPayload(f) {
  const reg = f.is_free ? f.registration_required : true;
  const unlimited = reg && f.unlimited_capacity;
  return {
    title: f.title.trim(),
    description: text(f.description),
    event_category_id: number(f.event_category_id),
    language_ids: f.language_ids.map(Number),
    starts_at: toApiDate(f.starts_at),
    ends_at: toApiDate(f.ends_at),
    format: f.format,
    online_url: needsUrl(f.format) ? text(f.online_url) : null,
    country_code: f.country_code,
    city: needsVenue(f.format) ? text(f.city) : null,
    address: needsVenue(f.format) ? text(f.address) : null,
    latitude: needsVenue(f.format) ? number(f.latitude) : null,
    longitude: needsVenue(f.format) ? number(f.longitude) : null,
    // Un événement payant exige toujours l'inscription (billet)
    registration_required: reg,
    is_free: f.is_free,
    currency: f.currency,
    unlimited_capacity: unlimited,
    capacity: reg && !unlimited ? number(f.capacity) : null,
    contact_email: text(f.contact_email),
    contact_phone: phone(f.contact_phone),
    contact_whatsapp: phone(f.contact_whatsapp),
    ...Object.fromEntries(INFO_TEXT.map((k) => [k, text(f[k])])),
    // Pas de remboursement pour un événement gratuit
    refund_policy: f.is_free ? null : text(f.refund_policy),
    min_age: number(f.min_age),
    registration_deadline: toApiDate(f.registration_deadline),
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
  starts_at: 1, ends_at: 1, format: 1, online_url: 1, country_code: 1, city: 1, address: 1, latitude: 1, longitude: 1,
  registration_required: 2, is_free: 2, currency: 2, tickets: 3, unlimited_capacity: 2, capacity: 2,
  contact_email: 2, contact_phone: 2, contact_whatsapp: 2,
  official_website: 0, program: 0, transport_info: 1, accommodation_info: 1, catering_info: 1,
  accessibility_info: 1, target_audience: 2, access_conditions: 2, min_age: 2,
  registration_deadline: 2, refund_policy: 2,
  photo: 3, venue_document: 3,
};
