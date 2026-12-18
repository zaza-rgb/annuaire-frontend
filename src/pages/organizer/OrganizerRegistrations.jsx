// src/pages/organizer/OrganizerRegistrations.jsx
// Liste des inscrits (ligne 67, section 34) et pointage à l'entrée (ligne 68, section 35).
// LGPD : l'API ne renvoie que le nom, le code d'entrée et la présence. Pas d'e-mail ici.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../../api';
import BroadcastPanel from './BroadcastPanel';
import InvitationList from './InvitationList';
import { useHostSpace } from './hostSpace';

// Le code est mis en majuscules et sans espaces (l'API fait pareil de son côté)
const cleanCode = (v) => v.replace(/\s+/g, '').toUpperCase();

// Heure de présence : si le format n'est pas lisible, on n'affiche pas d'heure
const timeOf = (s) => {
  if (!s) return '';
  const d = new Date(String(s).replace(' ', 'T'));
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

export default function OrganizerRegistrations() {
  const { t } = useTranslation();
  const { id } = useParams();
  const { state } = useLocation();
  const title = state?.title;
  const { eventsPath } = useHostSpace();

  const [data, setData] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | ready | notfound | error
  const [code, setCode] = useState('');
  const [query, setQuery] = useState('');
  const [feedback, setFeedback] = useState(null); // { type: 'ok' | 'error', text }
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);

  // GET /api/v1/organizer/events/{id}/registrations
  const load = useCallback(async () => {
    try {
      const { data: r } = await api.get(`${eventsPath}/${id}/registrations`);
      setData(r);
      setStatus('ready');
    } catch (e) {
      setStatus([403, 404].includes(e.response?.status) ? 'notfound' : 'error');
    }
  }, [id, eventsPath]);

  useEffect(() => { load(); }, [load]);

  // POST /api/v1/organizer/events/{id}/check-in  { entry_code }
  const checkIn = async (raw) => {
    const entry = cleanCode(raw);
    if (!entry) {
      setFeedback({ type: 'error', text: t('organizer.registrations.codeRequired', 'Saisissez un code d’entrée.') });
      return;
    }
    const known = data?.registrations?.find((r) => r.entry_code === entry);
    setBusy(true);
    setFeedback(null);
    try {
      await api.post(`${eventsPath}/${id}/check-in`, { entry_code: entry });
      setFeedback({
        type: 'ok',
        text: known?.user?.name
          ? t('organizer.registrations.checkedInName', 'Présence enregistrée : {{name}}.', { name: known.user.name, interpolation: { escapeValue: false } })
          : t('organizer.registrations.checkedIn', 'Présence enregistrée.'),
      });
      setCode('');
      await load();
    } catch (e) {
      const s = e.response?.status;
      let text = t('organizer.registrations.genericError', 'Le pointage a échoué. Réessayez.');
      if (s === 409) text = t('organizer.registrations.alreadyChecked', 'Présence déjà enregistrée pour ce code.');
      else if (s === 404) text = t('organizer.registrations.invalidCode', 'Code invalide pour cet événement.');
      else if (s === 422) text = t('organizer.registrations.codeRequired', 'Saisissez un code d’entrée.');
      setFeedback({ type: 'error', text });
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  };

  const submit = (e) => {
    e.preventDefault();
    checkIn(code);
  };

  const back = (
    <Link className="org-btn" to={eventsPath}>
      {t('organizer.edit.back', 'Retour à mes événements')}
    </Link>
  );

  if (status === 'loading') return <p className="org-sub">{t('organizer.edit.loading', 'Chargement…')}</p>;

  if (status === 'notfound') {
    return (
      <>
        <p className="org-error" role="alert">{t('organizer.edit.notFound', 'Événement introuvable.')}</p>
        {back}
      </>
    );
  }

  if (status === 'error') {
    return (
      <>
        <p className="org-error" role="alert">{t('organizer.registrations.loadError', 'Impossible de charger les inscrits.')}</p>
        <button type="button" className="org-btn" onClick={() => { setStatus('loading'); load(); }}>
          {t('organizer.registrations.refresh', 'Actualiser')}
        </button>{' '}
        {back}
      </>
    );
  }

  const registrations = data?.registrations ?? [];
  const registered = data?.registered_count ?? registrations.length;
  const present = data?.checked_in_count ?? registrations.filter((r) => r.checked_in_at).length;
  const q = query.trim().toLowerCase();
  const rows = registrations.filter(
    (r) => !q || r.user?.name?.toLowerCase().includes(q) || r.entry_code?.toLowerCase().includes(q)
  );

  return (
    <>
      <h1 className="org-title">{t('organizer.registrations.title', 'Inscrits')}</h1>
      <p className="org-sub">{title || `#${id}`}</p>

      <div className="org-mini-stats">
        <div className="org-mini-stat"><strong>{registered}</strong><span>{t('organizer.registrations.statRegistered', 'Inscrits')}</span></div>
        <div className="org-mini-stat"><strong>{present}</strong><span>{t('organizer.registrations.statPresent', 'Présents')}</span></div>
        <div className="org-mini-stat"><strong>{Math.max(registered - present, 0)}</strong><span>{t('organizer.registrations.statWaiting', 'Attendus')}</span></div>
        {data?.capacity != null && (
          <div className="org-mini-stat"><strong>{data.capacity}</strong><span>{t('organizer.registrations.statCapacity', 'Places')}</span></div>
        )}
      </div>

      <section className="org-panel">
        <h2 className="org-h2">{t('organizer.registrations.checkInTitle', 'Pointage à l’entrée')}</h2>
        <form className="org-checkin" onSubmit={submit}>
          <input
            ref={inputRef}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            maxLength={16}
            autoFocus
            autoComplete="off"
            aria-label={t('organizer.registrations.codeLabel', 'Code d’entrée')}
            placeholder={t('organizer.registrations.codePlaceholder', 'Code d’entrée (8 caractères)')}
          />
          <button type="submit" className="org-btn org-btn-primary" disabled={busy}>
            {t('organizer.registrations.submit', 'Pointer')}
          </button>
        </form>
        {feedback && (
          <p className={feedback.type === 'ok' ? 'org-success' : 'org-error'} role={feedback.type === 'ok' ? 'status' : 'alert'}>
            {feedback.text}
          </p>
        )}
      </section>

      {/* Ligne 69 : message à tous les inscrits */}
      <BroadcastPanel eventId={id} registeredCount={registered} />

      <section className="org-panel">
        <div className="org-checkin">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={t('organizer.registrations.search', 'Rechercher un nom ou un code')}
            placeholder={t('organizer.registrations.search', 'Rechercher un nom ou un code')}
          />
          <button type="button" className="org-btn" onClick={load}>
            {t('organizer.registrations.refresh', 'Actualiser')}
          </button>
        </div>

        {registrations.length === 0 && (
          <p className="org-hint">{t('organizer.registrations.empty', 'Aucun inscrit pour le moment.')}</p>
        )}
        {registrations.length > 0 && rows.length === 0 && (
          <p className="org-hint">{t('organizer.registrations.noMatch', 'Aucun résultat.')}</p>
        )}

        <ul className="org-reg-list">
          {rows.map((r) => {
            const at = timeOf(r.checked_in_at);
            return (
              <li key={r.id} className="org-reg">
                <span className="org-reg-name">{r.user?.name ?? '—'}</span>
                <span className="org-reg-code">{r.entry_code}</span>
                {r.checked_in_at ? (
                  <span className="org-badge st-approved">
                    {at
                      ? t('organizer.registrations.presentAt', 'Présent à {{time}}', { time: at })
                      : t('organizer.registrations.present', 'Présent')}
                  </span>
                ) : (
                  <>
                    <span className="org-badge st-pending">{t('organizer.registrations.waiting', 'Pas encore arrivé')}</span>
                    <button type="button" className="org-btn" disabled={busy} onClick={() => checkIn(r.entry_code)}>
                      {t('organizer.registrations.submit', 'Pointer')}
                    </button>
                  </>
                )}
              </li>
            );
          })}
        </ul>

        <p className="org-hint">
          {t('organizer.registrations.privacy', 'Seuls le nom et le code d’entrée sont affichés (protection des données).')}
        </p>
      </section>

      <InvitationList base={`${eventsPath}/${id}`} />
    </>
  );
}
