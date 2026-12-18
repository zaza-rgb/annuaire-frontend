// src/pages/organizer/hostSpace.js
// Lot H : les pages d'événements servent à la fois à l'espace Organisateur (/organizer/…)
// et à l'espace Entreprise (/merchant/…). Le même préfixe sert pour les adresses du site
// et pour l'API (/api/v1/organizer/events… ou /api/v1/merchant/events…).
import { useLocation } from 'react-router-dom';

export function useHostSpace() {
  const { pathname } = useLocation();
  const isMerchant = pathname.startsWith('/merchant');
  const prefix = isMerchant ? '/merchant' : '/organizer';
  return { prefix, isMerchant, eventsPath: `${prefix}/events` };
}

// Format de l'événement (socle v4) : présentiel, en ligne ou hybride.
export const FORMATS = ['in_person', 'online', 'hybrid'];

// Ancien événement sans « format » : on le déduit de is_online.
export const formatOf = (e) => e?.format ?? (e?.is_online ? 'online' : 'in_person');
export const needsVenue = (format) => format === 'in_person' || format === 'hybrid';
export const needsUrl = (format) => format === 'online' || format === 'hybrid';
