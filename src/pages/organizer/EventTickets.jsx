// src/pages/organizer/EventTickets.jsx
// Lot G : billets d'un événement payant (nom, prix, quantité, période de vente).
// Chaque billet est enregistré tout de suite (API /…/events/{id}/tickets), comme les photos et justificatifs.
import { confirmDanger } from '../../components/dialog';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '../../api';
import { useHostSpace } from './hostSpace';

const EMPTY = { name: '', description: '', price: '', quantity: '', sales_start: '', sales_end: '' };
const NAMES = ['Normal', 'VIP', 'Étudiant', 'Enfant', 'Early bird', 'Groupe'];
const OTHER = '__other__';
const toApiDate = (v) => (v ? `${v.replace('T', ' ')}:00` : null);
const toInput = (s) => (s ? String(s).slice(0, 16).replace(' ', 'T') : '');

export default function EventTickets({ eventId, currency, onError, onCount }) {
  const { t, i18n } = useTranslation();
  const tr = (key, fallback) => t(`organizer.eventForm.${key}`, fallback);
  const { eventsPath } = useHostSpace();
  const base = `${eventsPath}/${eventId}/tickets`;
  const [tickets, setTickets] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null); // id du billet en cours de modification
  const [busy, setBusy] = useState(false);
  const [custom, setCustom] = useState(false); // « Autre… » : nom saisi librement
  const fields = useRef(null);
  const [failure, setFailure] = useState(''); // raison du refus, affichée sous le bouton

  const money = (n) => {
    try { return new Intl.NumberFormat(i18n.language, { style: 'currency', currency }).format(n); } catch { return `${n} ${currency}`; }
  };

  useEffect(() => {
    let cancelled = false;
    api.get(base).then(({ data }) => {
      if (cancelled) return;
      const list = Array.isArray(data) ? data : data?.data ?? [];
      setTickets(list);
      onCount?.(list.length);
    }).catch((e) => { if (!cancelled) onError(e); });
    return () => { cancelled = true; };
  }, [base]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const body = () => ({
    name: form.name.trim(),
    description: form.description.trim() || null,
    price: form.price === '' ? null : Number(form.price),
    quantity: form.quantity === '' ? null : Number(form.quantity),
    sales_start: toApiDate(form.sales_start),
    sales_end: toApiDate(form.sales_end),
  });

  const update = (list) => { setTickets(list); onCount?.(list.length); };

  const save = async () => {
    // Pas de <form> ici (on est déjà dans celui de l'événement) : on vérifie les champs à la main
    const valid = [...fields.current.querySelectorAll('input, select')].every((input) => input.reportValidity());
    if (!valid || busy) return;
    onError(null);
    setFailure('');
    setBusy(true);
    try {
      if (editing) {
        const { data } = await api.put(`${base}/${editing}`, body());
        update(tickets.map((x) => (x.id === editing ? data : x)));
      } else {
        const { data } = await api.post(base, body());
        update([...tickets, data]);
      }
      setForm(EMPTY);
      setCustom(false);
      setEditing(null);
    } catch (error) {
      console.log('ERREUR BILLET', error.response?.status, error.response?.data);
      onError(error);
      const res = error.response;
      const details = Object.values(res?.data?.errors ?? {}).flat().join(' ');
      setFailure(res ? `${details || res.data?.message || ''} (erreur ${res.status})` : 'Le serveur ne répond pas.');
    } finally {
      setBusy(false);
    }
  };

  // Touche Entrée dans un champ du billet
  const onEnter = (e) => {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT') {
      e.preventDefault();
      save();
    }
  };

  const edit = (tk) => {
    setEditing(tk.id);
    setCustom(!NAMES.includes(tk.name));
    setForm({
      name: tk.name, description: tk.description ?? '', price: tk.price, quantity: tk.quantity ?? '',
      sales_start: toInput(tk.sales_start), sales_end: toInput(tk.sales_end),
    });
  };

  const remove = async (tk) => {
    if (!(await confirmDanger(tr('confirmRemoveTicket', 'Supprimer ce billet ?')))) return;
    onError(null);
    setBusy(true);
    try {
      await api.delete(`${base}/${tk.id}`);
      update(tickets.filter((x) => x.id !== tk.id));
    } catch (error) {
      onError(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h3>{tr('tickets', 'Billets')} ({tickets.length}/10)</h3>
      <p className="org-hint">{tr('ticketsHint', 'Au moins un billet est nécessaire pour envoyer un événement payant en validation.')}</p>
      <ul className="evf-documents">
        {tickets.map((tk) => (
          <li key={tk.id}>
            <span>
              <strong>{tk.name}</strong> · {money(tk.price)}
              {tk.quantity != null ? ` · ${tk.quantity} ${tr('places', 'places')}` : ''}
            </span>
            <button type="button" className="org-btn" disabled={busy} onClick={() => edit(tk)}>{tr('edit', 'Modifier')}</button>
            <button type="button" className="org-btn org-btn-danger" disabled={busy} onClick={() => remove(tk)}>{tr('remove', 'Supprimer')}</button>
          </li>
        ))}
      </ul>
      {(editing || tickets.length < 10) && (
        <div ref={fields} onKeyDown={onEnter}>
          <div className="org-grid">
            <div className="org-field">
              <label htmlFor="ticket-name">{tr('ticketName', 'Nom du billet')} *</label>
              <select
                id="ticket-name"
                value={custom ? OTHER : form.name}
                onChange={(e) => {
                  const other = e.target.value === OTHER;
                  setCustom(other);
                  set('name', other ? '' : e.target.value);
                }}
                required
              >
                <option value="">{tr('chooseTicketName', 'Choisir…')}</option>
                {NAMES.map((n) => <option key={n} value={n}>{n}</option>)}
                <option value={OTHER}>{tr('otherTicketName', 'Autre…')}</option>
              </select>
              {custom && (
                <input value={form.name} maxLength={100} onChange={(e) => set('name', e.target.value)} placeholder={tr('customTicketName', 'Nom libre')} aria-label={tr('customTicketName', 'Nom libre')} required />
              )}
            </div>
            <div className="org-field">
              <label htmlFor="ticket-price">{tr('ticketPrice', 'Prix')} ({currency}) *</label>
              <input id="ticket-price" type="number" min={currency === 'XOF' ? 100 : 1} step={currency === 'XOF' ? 1 : 0.01} value={form.price} onChange={(e) => set('price', e.target.value)} required />
            </div>
          </div>
          <div className="org-field">
            <label htmlFor="ticket-desc">{tr('ticketDescription', 'Description du billet')}</label>
            <input id="ticket-desc" value={form.description} maxLength={500} onChange={(e) => set('description', e.target.value)} />
          </div>
          <div className="org-grid">
            <div className="org-field">
              <label htmlFor="ticket-qty">{tr('ticketQuantity', 'Quantité (vide = illimitée)')}</label>
              <input id="ticket-qty" type="number" min="1" value={form.quantity} onChange={(e) => set('quantity', e.target.value)} />
            </div>
            <div className="org-field">
              <label htmlFor="ticket-start">{tr('salesStart', 'Début de la vente')}</label>
              <input id="ticket-start" type="datetime-local" value={form.sales_start} onChange={(e) => set('sales_start', e.target.value)} />
            </div>
            <div className="org-field">
              <label htmlFor="ticket-end">{tr('salesEnd', 'Fin de la vente')}</label>
              <input id="ticket-end" type="datetime-local" value={form.sales_end} onChange={(e) => set('sales_end', e.target.value)} />
            </div>
          </div>
          {failure && <p className="ev-alert ev-alert-error" role="alert" style={{ color: '#b42318' }}>{failure}</p>}
          <button type="button" className="org-btn" disabled={busy} onClick={save}>
            {editing ? tr('saveTicket', 'Enregistrer le billet') : tr('addTicket', 'Ajouter le billet')}
          </button>
          {editing && (
            <button type="button" className="org-btn" disabled={busy} onClick={() => { setEditing(null); setForm(EMPTY); setCustom(false); }}>
              {tr('cancelEdit', 'Annuler')}
            </button>
          )}
        </div>
      )}
    </>
  );
}
