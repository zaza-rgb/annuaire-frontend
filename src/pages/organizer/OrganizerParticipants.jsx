// src/pages/organizer/OrganizerParticipants.jsx
// Participants : liste des inscrits d'un événement, recherche, filtres, pointage et export CSV.
// API : GET /organizer/events, GET /organizer/events/{id}/registrations, POST /organizer/events/{id}/check-in
// LGPD : seuls le nom, le code d'entrée et la présence sont affichés (pas d'e-mail).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Download, Search } from 'lucide-react';
import api from '../../api';

const asList = (d) => (Array.isArray(d) ? d : d?.data ?? []);
const dateOf = (s) => (s ? String(s).slice(0, 10) : '');

const initials = (name) =>
  String(name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('') || '?';

const timeOf = (s) => {
  if (!s) return '';
  const d = new Date(String(s).replace(' ', 'T'));
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

// Cellule CSV : guillemets doublés, et apostrophe devant =, +, -, @ pour éviter l'exécution dans Excel
const csvCell = (v) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

export default function OrganizerParticipants() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const eventId = params.get('event') || '';

  const [events, setEvents] = useState([]);
  const [eventsState, setEventsState] = useState('loading'); // loading | ready | error
  const [data, setData] = useState(null);
  const [state, setState] = useState('idle'); // idle | loading | ready | notfound | error
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all'); // all | present | waiting
  const [busyId, setBusyId] = useState(null);
  const [feedback, setFeedback] = useState(null); // { type: 'ok' | 'error', text }

  // Événements pouvant avoir des inscrits : validés ou annulés
  useEffect(() => {
    let cancelled = false;
    api
      .get('/organizer/events', { params: { per_page: 100 } })
      .then(({ data: d }) => {
        if (cancelled) return;
        const list = asList(d).filter((e) => e.status === 'approved' || e.status === 'cancelled');
        setEvents(list);
        setEventsState('ready');
        if (!eventId && list.length) {
          const first = list.find((e) => e.status === 'approved') ?? list[0];
          setParams({ event: String(first.id) }, { replace: true });
        }
      })
      .catch(() => { if (!cancelled) setEventsState('error'); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const load = useCallback(async () => {
    if (!eventId) return;
    setState('loading');
    try {
      const { data: r } = await api.get(`/organizer/events/${eventId}/registrations`);
      setData(r);
      setState('ready');
    } catch (e) {
      setState([403, 404].includes(e.response?.status) ? 'notfound' : 'error');
    }
  }, [eventId]);

  useEffect(() => {
    setQuery('');
    setFilter('all');
    setFeedback(null);
    load();
  }, [load]);

  const registrations = data?.registrations ?? [];
  const registered = data?.registered_count ?? registrations.length;
  const present = data?.checked_in_count ?? registrations.filter((r) => r.checked_in_at).length;
  const waiting = Math.max(registered - present, 0);
  const selected = events.find((e) => String(e.id) === String(eventId));

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return registrations.filter((r) => {
      if (filter === 'present' && !r.checked_in_at) return false;
      if (filter === 'waiting' && r.checked_in_at) return false;
      return !q || r.user?.name?.toLowerCase().includes(q) || r.entry_code?.toLowerCase().includes(q);
    });
  }, [registrations, query, filter]);

  const checkIn = async (r) => {
    setBusyId(r.id);
    setFeedback(null);
    try {
      await api.post(`/organizer/events/${eventId}/check-in`, { entry_code: r.entry_code });
      setFeedback({
        type: 'ok',
        text: t('organizer.registrations.checkedInName', 'Présence enregistrée : {{name}}.', {
          name: r.user?.name ?? '',
          interpolation: { escapeValue: false },
        }),
      });
      await load();
    } catch (e) {
      const s = e.response?.status;
      setFeedback({
        type: 'error',
        text:
          s === 409
            ? t('organizer.registrations.alreadyChecked', 'Présence déjà enregistrée pour ce code.')
            : t('organizer.registrations.genericError', 'Le pointage a échoué. Réessayez.'),
      });
    } finally {
      setBusyId(null);
    }
  };

  const exportCsv = () => {
    const head = [
      t('organizer.participants.colName', 'Nom'),
      t('organizer.participants.colCode', 'Code d’entrée'),
      t('organizer.participants.colStatus', 'Statut'),
      t('organizer.participants.colTime', 'Heure de présence'),
    ];
    const lines = registrations.map((r) => [
      r.user?.name ?? '',
      r.entry_code ?? '',
      r.checked_in_at
        ? t('organizer.registrations.present', 'Présent')
        : t('organizer.registrations.waiting', 'Pas encore arrivé'),
      timeOf(r.checked_in_at),
    ]);
    const csv = [head, ...lines].map((l) => l.map(csvCell).join(';')).join('\r\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `participants-${eventId}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const chips = [
    ['all', t('organizer.status.all', 'Tous')],
    ['present', t('organizer.registrations.statPresent', 'Présents')],
    ['waiting', t('organizer.registrations.statWaiting', 'Attendus')],
  ];

  return (
    <>
      <div className="org-head">
        <div>
          <h1 className="org-title">{t('organizer.participants.title', 'Participants')}</h1>
          <p className="org-sub">
            {t('organizer.participants.subtitle', 'Consultez la liste des inscrits et gérez les présences.')}
          </p>
        </div>
        {eventId && state === 'ready' && (
          <div className="prt-head-actions">
            <button type="button" className="org-btn" onClick={exportCsv} disabled={registrations.length === 0}>
              <Download size={16} /> {t('organizer.participants.export', 'Exporter')}
            </button>
            <Link
              className="org-btn org-btn-primary"
              to={`/organizer/events/${eventId}/registrations`}
              state={{ title: selected?.title }}
            >
              {t('organizer.participants.manage', 'Pointage et messages')}
            </Link>
          </div>
        )}
      </div>

      {eventsState === 'loading' && <p className="org-empty">{t('organizer.edit.loading', 'Chargement…')}</p>}
      {eventsState === 'error' && <p className="org-error" role="alert">{t('organizer.loadError', 'Impossible de charger vos événements. Réessayez.')}</p>}
      {eventsState === 'ready' && events.length === 0 && (
        <div className="evt-empty">{t('organizer.participants.noEvents', 'Aucun événement validé pour le moment : les inscrits apparaîtront ici.')}</div>
      )}

      {events.length > 0 && (
        <div className="org-field prt-select">
          <label htmlFor="prt-event">{t('organizer.participants.event', 'Événement')}</label>
          <select id="prt-event" value={eventId} onChange={(e) => setParams({ event: e.target.value })}>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title} · {dateOf(ev.starts_at)}
              </option>
            ))}
          </select>
        </div>
      )}

      {state === 'loading' && <p className="org-empty">{t('organizer.edit.loading', 'Chargement…')}</p>}
      {state === 'notfound' && <p className="org-error" role="alert">{t('organizer.edit.notFound', 'Événement introuvable.')}</p>}
      {state === 'error' && (
        <p className="org-error" role="alert">
          {t('organizer.registrations.loadError', 'Impossible de charger les inscrits.')}{' '}
          <button type="button" className="org-btn" onClick={load}>{t('organizer.registrations.refresh', 'Actualiser')}</button>
        </p>
      )}

      {state === 'ready' && (
        <>
          <div className="org-cards">
            <div className="org-card"><strong>{registered}</strong><span>{t('organizer.registrations.statRegistered', 'Inscrits')}</span></div>
            <div className="org-card"><strong>{present}</strong><span>{t('organizer.registrations.statPresent', 'Présents')}</span></div>
            <div className="org-card"><strong>{waiting}</strong><span>{t('organizer.registrations.statWaiting', 'Attendus')}</span></div>
            {data?.capacity != null && (
              <div className="org-card"><strong>{data.capacity}</strong><span>{t('organizer.registrations.statCapacity', 'Places')}</span></div>
            )}
          </div>

          <section className="org-panel prt-panel">
            <div className="prt-toolbar">
              <div className="prt-search">
                <Search size={17} aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t('organizer.registrations.search', 'Rechercher un nom ou un code')}
                  aria-label={t('organizer.registrations.search', 'Rechercher un nom ou un code')}
                />
              </div>
              <div className="prt-chips">
                {chips.map(([key, label]) => (
                  <button key={key} type="button" className={`org-chip${filter === key ? ' is-on' : ''}`} onClick={() => setFilter(key)}>
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {feedback && (
              <p className={feedback.type === 'ok' ? 'org-success' : 'org-error'} role={feedback.type === 'ok' ? 'status' : 'alert'}>
                {feedback.text}
              </p>
            )}

            {registrations.length === 0 && (
              <p className="evt-empty">{t('organizer.registrations.empty', 'Aucun inscrit pour le moment.')}</p>
            )}
            {registrations.length > 0 && rows.length === 0 && (
              <p className="evt-empty">{t('organizer.registrations.noMatch', 'Aucun résultat.')}</p>
            )}

            <ul className="prt-list">
              {rows.map((r) => {
                const at = timeOf(r.checked_in_at);
                return (
                  <li key={r.id} className="prt-row">
                    <span className="prt-avatar" aria-hidden="true">{initials(r.user?.name)}</span>
                    <div className="prt-who">
                      <strong>{r.user?.name ?? '—'}</strong>
                      <span>{r.entry_code}</span>
                    </div>
                    {r.checked_in_at ? (
                      <span className="org-badge st-approved">
                        {at
                          ? t('organizer.registrations.presentAt', 'Présent à {{time}}', { time: at })
                          : t('organizer.registrations.present', 'Présent')}
                      </span>
                    ) : (
                      <>
                        <span className="org-badge st-pending">{t('organizer.registrations.waiting', 'Pas encore arrivé')}</span>
                        <button type="button" className="org-btn" disabled={busyId === r.id} onClick={() => checkIn(r)}>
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
        </>
      )}
    </>
  );
}