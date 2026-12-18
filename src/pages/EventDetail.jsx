import { confirmDanger } from '../components/dialog';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { money, priceLabel } from './eventPrice';
import { countryName } from '../components/countryName';
import { ArrowLeft, Calendar, Check, Flag, Languages, Link2, Mail, MapPin, MessageCircle, Share2, Ticket, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import api from '../api';
import { apiMessage, dateBadge, eventPhotoUrl, formatEventDate, toneClass } from '../eventUtils';
import TicketCard from '../components/TicketCard';
import EventRegisterForm from './EventRegisterForm';
import { HeroSlides, RelatedEvents, useExtras } from './EventExtras';
import InvitationRequest from './InvitationRequest';
import '../events.css';

export default function EventDetail() {
  const isAdmin = JSON.parse(localStorage.getItem('user') || 'null')?.role === 'admin';
  const { id } = useParams();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage || 'fr';
  const loggedIn = Boolean(localStorage.getItem('token'));

  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [registration, setRegistration] = useState(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', text }
  const [showReport, setShowReport] = useState(false);
  const [report, setReport] = useState({ reason: '', message: '' });
  const [copied, setCopied] = useState(false);
  const [ticketId, setTicketId] = useState(null); // billet en cours de réservation

  const loadEvent = useCallback(() => api.get(`/events/${id}`).then((res) => setEvent(res.data)), [id]);

  // Fiche de l'événement
  useEffect(() => {
    setLoading(true);
    setNotFound(false);
    setFeedback(null);
    loadEvent()
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [loadEvent]);

  const [showInvite, setShowInvite] = useState(() => new URLSearchParams(window.location.search).has('invitation'));
  const extras = useExtras(id);
  // Mon inscription éventuelle à cet événement
  useEffect(() => {
    setRegistration(null);
    if (!loggedIn) return;
    api
      .get('/my-registrations')
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : res.data?.data || [];
        setRegistration(list.find((r) => String(r.event_id) === String(id)) || null);
      })
      .catch(() => {});
  }, [id, loggedIn]);

  const fail = (e, fallback) => setFeedback({ type: 'error', text: apiMessage(e, fallback) });

  // L'inscription se fait maintenant sur la page du formulaire (/events/:id/register)
 const goToRegister = () => navigate(`/events/${id}/register`);

  const unregister = async () => {
    if (!(await confirmDanger(t('events.confirmUnregister', 'Te désinscrire de cet événement ?')))) return;
    setBusy(true);
    setFeedback(null);
    try {
      await api.delete(`/events/${id}/registrations`);
      setRegistration(null);
      setFeedback({ type: 'success', text: t('events.unregisteredOk', 'Inscription annulée.') });
      loadEvent().catch(() => {});
    } catch (e) {
      fail(e, t('events.unregisterError', 'Impossible de te désinscrire.'));
    } finally {
      setBusy(false);
    }
  };

  const contactOrganizer = async () => {
    if (!loggedIn) {
      navigate('/login');
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const { data } = await api.post(`/events/${id}/conversations`);
      navigate(`/messages/${data.id}`);
    } catch (e) {
      fail(e, t('events.contactError', "Impossible d'écrire à l'organisateur."));
      setBusy(false);
    }
  };

  const sendReport = async (e) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const body = { reason: report.reason };
      if (report.message.trim() !== '') body.message = report.message;
      await api.post(`/events/${id}/reports`, body);
      setShowReport(false);
      setReport({ reason: '', message: '' });
      setFeedback({ type: 'success', text: t('events.reportOk', 'Merci, ton signalement a été envoyé.') });
    } catch (err) {
      fail(err, t('events.reportError', "Impossible d'envoyer le signalement."));
    } finally {
      setBusy(false);
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* presse-papiers indisponible : on ignore */
    }
  };

  if (loading) {
    return (
      <div className="ev">
        <div className="ev-wrap">
          <p className="ev-count">{t('events.loading', 'Chargement…')}</p>
        </div>
      </div>
    );
  }

  if (notFound || !event) {
    return (
      <div className="ev">
        <div className="ev-wrap">
          <Link className="ev-back" to="/events">
            <ArrowLeft size={16} /> {t('events.backToList', 'Retour aux événements')}
          </Link>
          <div className="ev-empty">{t('events.notFound', 'Événement introuvable.')}</div>
        </div>
      </div>
    );
  }

  const full = event.places_left === 0;
  const badge = dateBadge(event.starts_at, locale);
  const photo = eventPhotoUrl(event.photo_path);
  const hasCoords = event.latitude != null && event.longitude != null;
  const mapUrl = hasCoords
    ? `https://www.openstreetmap.org/?mlat=${event.latitude}&mlon=${event.longitude}#map=16/${event.latitude}/${event.longitude}`
    : null;
  const pageUrl = encodeURIComponent(window.location.href);
  const shareText = encodeURIComponent(event.title);
  // Lot H : nom de la structure si l'organisateur en a une, sinon le nom du compte (Entreprise comprise)
  const organizerName = event.organizer?.organization_name || event.organizer?.name || '';
  const format = event.format ?? (event.is_online ? 'online' : 'in_person');
  // Lot I : informations facultatives ; on n'affiche que les lignes remplies
  const info = event.info ?? {};
  const dateTime = (v) => formatEventDate(v);
  const participation = [
    [t('events.infoAudience', 'Public visé'), info.target_audience],
    [t('events.infoConditions', 'Conditions et règles d’accès'), info.access_conditions],
    [t('events.infoMinAge', 'Âge minimum'), info.min_age != null ? t('events.infoMinAgeValue', { age: info.min_age, defaultValue: '{{age}} ans et plus' }) : null],
    [t('events.infoDeadline', 'Inscription jusqu’au'), info.registration_deadline ? dateTime(info.registration_deadline) : null],
    [t('events.infoRefund', 'Remboursement'), event.is_free === false ? info.refund_policy : null],
  ].filter(([, v]) => v);
  const practical = [
    [t('events.infoTransport', 'Transport'), info.transport_info],
    [t('events.infoAccommodation', 'Hébergement'), info.accommodation_info],
    [t('events.infoCatering', 'Restauration'), info.catering_info],
    [t('events.infoAccessibility', 'Accessibilité'), info.accessibility_info],
  ].filter(([, v]) => v);

  return (
    <div className="ev">
      <div className="ev-wrap">
        <Link className="ev-back" to="/events">
          <ArrowLeft size={16} /> {t('events.backToList', 'Retour aux événements')}
        </Link>

        <div className="ev-detail">
          {/* Colonne gauche : visuel, description, partage */}
          <div>
            <div
              className={`ev-banner ${photo ? '' : toneClass(event)}`}
              style={photo ? { backgroundImage: `url(${photo})` } : undefined}
            >
              <HeroSlides main={photo} photos={extras.photos} />
              {badge && (
                <div className="ev-badge">
                  <small>{badge.weekday}</small>
                  <b>{badge.day}</b>
                  <small>{badge.month}</small>
                </div>
              )}
            </div>

            {event.description && (
              <div className="ev-panel">
                <h3>{t('events.description', 'Description')}</h3>
                <p className="ev-desc">{event.description}</p>
              </div>
            )}

            {/* Carte du lieu : coordonnées si elles existent, sinon adresse */}
            {event.format !== 'online' && (hasCoords || event.address) && (
              <div className="ev-panel">
                <h3>{t('events.venueMap', 'Lieu')}</h3>
                <p>{[event.address, event.city].filter(Boolean).join(', ')}</p>
                <iframe
                  title={t('events.venueMap', 'Lieu')}
                  loading="lazy"
                  style={{ width: '100%', height: 280, border: 0, borderRadius: 12 }}
                  src={`https://maps.google.com/maps?q=${encodeURIComponent(
                    hasCoords
                      ? `${event.latitude},${event.longitude}`
                      : [event.address, event.city, event.country_code].filter(Boolean).join(', ')
                  )}&z=15&output=embed`}
                />
              </div>
            )}

            {/* Lot I : informations facultatives données par l'organisateur */}
            {info.program && (
              <div className="ev-panel">
                <h3>{t('events.infoProgram', 'Programme')}</h3>
                <p className="ev-desc" style={{ whiteSpace: 'pre-line' }}>{info.program}</p>
              </div>
            )}
            {participation.length > 0 && (
              <div className="ev-panel">
                <h3>{t('events.infoConditions', 'Conditions d’accès')}</h3>
                <ul className="ev-info">
                  {participation.map(([label, value]) => (
                    <li key={label}><span><strong>{label}</strong> : {value}</span></li>
                  ))}
                </ul>
              </div>
            )}
            {practical.length > 0 && (
              <div className="ev-panel">
                <h3>{t('events.infoPractical', 'Informations pratiques')}</h3>
                <ul className="ev-info">
                  {practical.map(([label, value]) => (
                    <li key={label}><span><strong>{label}</strong> : {value}</span></li>
                  ))}
                </ul>
              </div>
            )}

            <div className="ev-panel">
              <h3>{t('events.share', 'Partager cet événement')}</h3>
              <div className="ev-share">
                <a href={`https://wa.me/?text=${shareText}%20${pageUrl}`} target="_blank" rel="noopener noreferrer">
                  <MessageCircle size={16} /> WhatsApp
                </a>
                <a
                  href={`https://www.facebook.com/sharer/sharer.php?u=${pageUrl}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Share2 size={16} /> Facebook
                </a>
                <a
                  href={`https://twitter.com/intent/tweet?text=${shareText}&url=${pageUrl}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Share2 size={16} /> X
                </a>
                <button type="button" onClick={copyLink}>
                  {copied ? <Check size={16} /> : <Link2 size={16} />}{' '}
                  {copied ? t('events.copied', 'Lien copié') : t('events.copyLink', 'Copier le lien')}
                </button>
              </div>
            </div>
          </div>

          {/* Colonne droite : infos, inscription, organisateur */}
          <aside className="ev-side">
            {event.category?.name && <div className="ev-eyebrow">{event.category.name}</div>}
            <h1>{event.title}</h1>

            {feedback && (
              <p className={`ev-alert ${feedback.type === 'success' ? 'ev-alert-success' : 'ev-alert-error'}`}>
                {feedback.text}
              </p>
            )}

            <ul className="ev-info">
              <li>
                <span className="ico"><Calendar size={17} /></span>
                <span>
                  {formatEventDate(event.starts_at)}
                  <br />
                  <small>→ {formatEventDate(event.ends_at)}</small>
                </span>
              </li>
              {/* Socle v4 : lieu pour présentiel et hybride, lien pour en ligne et hybride */}
              {format !== 'online' && (
                <li>
                  <span className="ico"><MapPin size={17} /></span>
                  <span>
                    {[event.address, event.city, countryName(event.country_code, i18n.language)].filter(Boolean).join(', ')}{' '}
                    {mapUrl && (
                      <a href={mapUrl} target="_blank" rel="noopener noreferrer">
                        ({t('events.seeOnMap', 'voir sur la carte')})
                      </a>
                    )}
                    {format === 'hybrid' && (
                      <>
                        <br />
                        <small>{t('events.hybridHint', 'Aussi en ligne')}</small>
                      </>
                    )}
                  </span>
                </li>
              )}
              {format !== 'in_person' && (
                <li>
                  <span className="ico"><Link2 size={17} /></span>
                  <span>
                    {t('events.formatOnline', 'En ligne')}
                    {event.online_url && (
                      <>
                        {' · '}
                        <a href={event.online_url} target="_blank" rel="noopener noreferrer">
                          {t('events.onlineLink', 'lien de l’événement')}
                        </a>
                      </>
                    )}
                  </span>
                </li>
              )}
              {event.languages?.length > 0 && (
                <li>
                  <span className="ico"><Languages size={17} /></span>
                  <span>{event.languages.map((l) => l.name).join(', ')}</span>
                </li>
              )}
              <li>
                <span className="ico"><Ticket size={17} /></span>
                <span>{priceLabel(event, t, i18n.language)}</span>
              </li>
              <li>
                <span className="ico"><Users size={17} /></span>
                <span>
                  {event.registration_required === false
                    ? t('organizer.eventForm.freeEntry', 'Entrée libre')
                    : event.unlimited_capacity
                    ? t('organizer.eventForm.unlimited', 'Places illimitées')
                    : full
                    ? t('events.full', 'Complet')
                    : t('events.placesOf', {
                        left: event.places_left,
                        capacity: event.capacity,
                        defaultValue: '{{left}} restante(s) sur {{capacity}}',
                      })}
                </span>
              </li>
            </ul>

            {/* Lot G : billets d'un événement payant */}
            {event.is_free === false && (
              <div className="ev-panel" style={{ marginTop: 14 }}>
                <h3>{t('events.tickets', 'Billets')}</h3>
                <ul className="ev-tickets">
                  {(event.tickets ?? []).filter((tk) => tk.on_sale && !tk.sold_out).map((tk) => {
                    const canBuy = !registration && !isAdmin && !event.is_own && !full;
                    return (
                      <li key={tk.id}>
                        <button type="button" className="ev-ticket" disabled={!canBuy} onClick={() => setTicketId(tk.id)}>
                          <span className="ev-ticket-name">
                            <strong>{tk.name}</strong>
                            {tk.description && <small>{tk.description}</small>}
                          </span>
                          <span className="ev-ticket-price">
                            <strong>{money(tk.price, event.currency, i18n.language)}</strong>
                            {canBuy && <small>{t('events.reserve', 'Réserver')}</small>}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {!(event.tickets ?? []).some((tk) => tk.on_sale && !tk.sold_out) && (
                  <p className="queue-meta">{t('events.noTicket', 'Aucun billet en vente')}</p>
                )}
              </div>
            )}

            {registration && <TicketCard registration={registration} />}

            <div className="ev-actions">
              {registration ? (
                // Un billet payé ne s'annule pas en ligne
                event.is_free === false ? null : (
                  <button className="ev-btn ev-btn-outline ev-btn-block" disabled={busy} onClick={unregister}>
                    {t('events.unregister', 'Me désinscrire')}
                  </button>
                )
              ) : isAdmin ? null : event.is_own ? (
                <p className="queue-meta">{t('events.ownEvent', "Tu organises cet événement : tu ne peux pas t'y inscrire.")}</p>
              ) : event.is_free === false ? null : (
                <button className="ev-btn ev-btn-orange ev-btn-block" disabled={busy || full} onClick={goToRegister}>
                  {full ? t('events.full', 'Complet') : `${t('events.registerEvent', "S'inscrire à l'événement")}`}
                </button>
              )}
              {event.registration_required !== false && !isAdmin && !event.is_own && (
                <button type="button" className="ev-btn ev-btn-outline ev-btn-block" onClick={() => setShowInvite(true)}>
                  {t('invitation.title', 'Demander une invitation')}
                </button>
              )}
              <button className="ev-btn ev-btn-plum ev-btn-block" disabled={busy} onClick={contactOrganizer}>
                <Mail size={17} /> {t('events.contactOrganizer', "Contacter l'organisateur")}
              </button>
              <button
                className="ev-btn ev-btn-outline ev-btn-block"
                onClick={() => (loggedIn ? setShowReport((v) => !v) : navigate('/login'))}
              >
                <Flag size={17} /> {t('events.report', 'Signaler')}
              </button>
            </div>

            {showReport && (
              <form className="ev-panel" style={{ marginTop: 14 }} onSubmit={sendReport}>
                <div className="ev-field" style={{ marginBottom: 10 }}>
                  <label htmlFor="rp-reason">{t('events.reportReason', 'Motif')}</label>
                  <input
                    id="rp-reason"
                    maxLength={100}
                    required
                    value={report.reason}
                    onChange={(e) => setReport((r) => ({ ...r, reason: e.target.value }))}
                  />
                </div>
                <div className="ev-field" style={{ marginBottom: 12 }}>
                  <label htmlFor="rp-message">{t('events.reportMessage', 'Détails (facultatif)')}</label>
                  <textarea
                    id="rp-message"
                    maxLength={2000}
                    rows={4}
                    value={report.message}
                    onChange={(e) => setReport((r) => ({ ...r, message: e.target.value }))}
                  />
                </div>
                <button className="ev-btn ev-btn-plum" type="submit" disabled={busy}>
                  {t('events.reportSend', 'Envoyer le signalement')}
                </button>
              </form>
            )}

            {organizerName && (
              <div className="ev-org">
                <small>{t('events.organizedBy', 'Organisé par')}</small>
                <div className="ev-org-name">
                  <span className="ev-avatar">{organizerName.charAt(0).toUpperCase()}</span>
                  {organizerName}
                </div>
                {info.official_website && (
                  <p style={{ marginTop: 8 }}>
                    <a href={info.official_website} target="_blank" rel="noopener noreferrer">{t('events.infoWebsite', 'Site officiel')}</a>
                  </p>
                )}
              </div>
            )}
          </aside>
        </div>
      </div>
      {/* Gratuit : formulaire de demande seul. Payant : réservation du billet avec la case lettre cochée. */}
      {showInvite && event.is_free !== false && !event.is_own && !isAdmin && (
        <InvitationRequest eventId={id} onClose={() => setShowInvite(false)} />
      )}
      {showInvite && event.is_free === false && !event.is_own && !isAdmin && ticketId === null && (
        <EventRegisterForm eventId={id} initialLetter onClose={() => setShowInvite(false)} />
      )}
      <RelatedEvents data={extras} />
      {ticketId !== null && (
        <EventRegisterForm eventId={id} initialTicket={ticketId} onClose={() => setTicketId(null)} />
      )}
    </div>
  );
}
