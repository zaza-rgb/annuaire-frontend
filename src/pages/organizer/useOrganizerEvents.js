// src/pages/organizer/useOrganizerEvents.js
import { useEffect, useState } from 'react';
import api from '../../api'; // instance axios existante (baseURL = .../api/v1, jeton déjà géré)

// GET /api/v1/organizer/events (ligne 66) : tous les statuts, filtre ?status=, paginée.
export function useOrganizerEvents({ status = '', page = 1, perPage = 20 } = {}) {
  const [state, setState] = useState({ items: [], meta: null, loading: true, error: null });

  useEffect(() => {
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: null }));
    api
      .get('/organizer/events', { params: { status: status || undefined, page, per_page: perPage } })
      .then(({ data }) => {
        if (cancelled) return;
        const items = Array.isArray(data) ? data : data.data ?? [];
        setState({ items, meta: data.meta ?? null, loading: false, error: null });
      })
      .catch((e) => {
        if (!cancelled) setState({ items: [], meta: null, loading: false, error: e });
      });
    return () => { cancelled = true; };
  }, [status, page, perPage]);

  return state;
}

// Libellés et classes par statut.
export const STATUS_KEYS = {
  draft: { key: 'organizer.status.draft', fallback: 'Brouillon', cls: 'st-draft' },
  pending: { key: 'organizer.status.pending', fallback: 'En attente de validation', cls: 'st-pending' },
  approved: { key: 'organizer.status.approved', fallback: 'Validé', cls: 'st-approved' },
  rejected: { key: 'organizer.status.rejected', fallback: 'Refusé', cls: 'st-rejected' },
  complement_requested: { key: 'organizer.status.complement_requested', fallback: 'Compl\u00e9ment demand\u00e9', cls: 'st-complement_requested' },
  unpublished: { key: 'organizer.status.unpublished', fallback: 'D\u00e9publi\u00e9', cls: 'st-unpublished' },
  cancelled: { key: 'organizer.status.cancelled', fallback: 'Annulé', cls: 'st-cancelled' },
};

// Les dates de l'API sont « AAAA-MM-JJ HH:MM:SS », heure locale du lieu, sans fuseau : on ne convertit rien.
export const parseLocal = (s) => (s ? new Date(String(s).replace(' ', 'T')) : null);
export const timeOf = (s) => (s ? String(s).slice(11, 16) : '');
