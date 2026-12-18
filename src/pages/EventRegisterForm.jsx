import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Calendar, MapPin, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import api from '../api';
import { apiMessage, formatEventDate } from '../eventUtils';
import TicketCard from '../components/TicketCard';
import { money } from './eventPrice';
import PaymentResult from '../components/PaymentResult';
import StripeEmbeddedForm from '../components/StripeEmbeddedForm';
import MobileMoneyFrame from '../components/MobileMoneyFrame';
import PaymentMethods from '../components/PaymentMethods';
import PhoneInput from '../components/PhoneInput';
import { DIAL_CODES } from '../components/dialCodes';
import { countryName } from '../components/countryName';
import '../events.css';
import './register.css';

// Fenêtre par-dessus la page (Échap ou la croix pour fermer)
function Modal({ title, subtitle, onClose, closeLabel, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (!dialog.open) dialog.showModal();
    return () => { document.body.style.overflow = overflow; };
  }, []);
  return (
    <dialog ref={ref} className="ev rf rf-modal" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <header className="rf-modal-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <button type="button" className="rf-modal-x" onClick={onClose} aria-label={closeLabel}>
          <X size={20} />
        </button>
      </header>
      {children}
    </dialog>
  );
}

// Route : /events/:id/register, ou fenêtre ouverte depuis la fiche (eventId + onClose)
export default function EventRegisterForm({ eventId, initialTicket, onClose }) {
  const routeParams = useParams();
  const id = eventId ?? routeParams.id;
  const inModal = Boolean(onClose);
  const { t, i18n } = useTranslation();

  const [params] = useSearchParams();
  const [ticketId, setTicketId] = useState(String(initialTicket ?? params.get('ticket') ?? ''));
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [form, setForm] = useState({
    last_name: '', first_names: '', nationality: '', residence_country: '', residence_city: '', email: '', phone: '',
  });
  const countries = Object.keys(DIAL_CODES)
    .map((code) => [code, countryName(code, i18n.language)])
    .sort((a, b) => a[1].localeCompare(b[1], i18n.language));
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [registration, setRegistration] = useState(null);
  const [justRegistered, setJustRegistered] = useState(false);
  // Événement payant : session Stripe en cours, puis paiement terminé
  const [payment, setPayment] = useState(null);
  // Lot K : demande de lettre d'invitation avec le billet (événement payant)
  const [letter, setLetter] = useState({ on: false, passport_number: '', passport_issued_on: '', passport_expires_on: '', file: null });
  const setLetterField = (name) => (e) => setLetter((l) => ({ ...l, [name]: e.target.value }));

  useEffect(() => {
    setLoading(true);
    setNotFound(false);

    api
      .get(`/events/${id}`)
      .then((res) => setEvent(res.data))
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));

    // Sans compte : rien à préremplir
    if (!localStorage.getItem('token')) return;

    // E-mail et téléphone préremplis depuis le compte (le nom se saisit comme sur le passeport)
    api
      .get('/me')
      .then((res) => {
        const me = res.data?.user || res.data || {};
        setForm((f) => ({
          ...f,
          email: f.email || me.email || '',
          phone: f.phone || me.phone || '',
        }));
      })
      .catch(() => {});

    // Déjà inscrit : on affiche directement le billet
    api
      .get('/my-registrations')
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : res.data?.data || [];
        setRegistration(list.find((r) => String(r.event_id) === String(id)) || null);
      })
      .catch(() => {});
  }, [id]);

  const setField = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));

  // Billets en vente uniquement ; le premier est choisi par défaut
  const tickets = (event?.tickets ?? []).filter((tk) => tk.on_sale && !tk.sold_out);
  const chosen = tickets.find((tk) => String(tk.id) === ticketId) ?? tickets[0];
  const selected = chosen?.id;

  // Lance le paiement avec le moyen choisi
  const pay = async (method) => {
    let payload = { ...payment.body, payment_method: method };
    let config;
    if (payment.letter) {
      const fd = new FormData();
      Object.entries({
        ...payload,
        invitation: 1,
        passport_number: payment.letter.passport_number.trim(),
        passport_issued_on: payment.letter.passport_issued_on,
        passport_expires_on: payment.letter.passport_expires_on,
      }).forEach(([k, v]) => fd.append(k, v));
      fd.append('passport_file', payment.letter.file);
      payload = fd;
      config = { headers: { 'Content-Type': 'multipart/form-data' } };
    }
    const { data } = await api.post(`/events/${id}/checkout`, payload, config);
    setPayment({
      body: payment.body,
      letter: payment.letter,
      sessionId: data.session_id,
      clientSecret: data.client_secret,
      checkoutUrl: data.checkout_url,
      done: Boolean(data.sent),
    });
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!accepted) {
      setError(t('events.registerForm.consentRequired', "Tu dois accepter les conditions pour t'inscrire."));
      return;
    }
    setBusy(true);
    try {
      const body = {
        ...Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()])),
        accept_terms: true,
      };
      // Événement payant : on demande d'abord comment le client veut payer
      if (event.is_free === false) {
        setPayment({
          choose: true,
          body: { ...body, ticket_type_id: Number(selected) },
          letter: letter.on ? letter : null,
        });
        return;
      }
      const { data } = await api.post(`/events/${id}/registrations`, body);
      setRegistration(data);
      setJustRegistered(true);
    } catch (err) {
      setError(apiMessage(err, t('events.registerError', "Impossible de t'inscrire.")));
    } finally {
      setBusy(false);
    }
  };

  const back = (
    <Link className="ev-back" to={`/events/${id}`}>
      <ArrowLeft size={16} /> {t('events.registerForm.backToEvent', "Retour à l'événement")}
    </Link>
  );

  const modalProps = {
    title: t('events.registerForm.modalTitle', 'Réserver mon billet'),
    subtitle: event?.title,
    onClose,
    closeLabel: t('events.close', 'Fermer'),
  };

  if (inModal && (loading || notFound || !event)) {
    return (
      <Modal {...modalProps}>
        <p className="rf-modal-state">
          {loading ? t('events.loading', 'Chargement…') : t('events.notFound', 'Événement introuvable.')}
        </p>
      </Modal>
    );
  }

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
  const paid = event.is_free === false;
  const soldOut = paid && !chosen;

  const content = (
    payment ? (
      <div className="rf-pay">
        {payment.done ? (
          <PaymentResult sessionId={payment.sessionId} />
        ) : (
          <>
            <button type="button" className="ev-back rf-pay-back" onClick={() => setPayment(null)}>
              <ArrowLeft size={16} /> {t('events.payment.edit', 'Modifier mes informations')}
            </button>
            {payment.choose ? (
              <PaymentMethods eventId={id} amount={chosen && money(chosen.price, event.currency, i18n.language)} onPick={pay} />
            ) : payment.checkoutUrl ? (
              <MobileMoneyFrame url={payment.checkoutUrl} amount={chosen && money(chosen.price, event.currency, i18n.language)} onDone={() => setPayment((p) => ({ ...p, done: true }))} />
            ) : (
              <StripeEmbeddedForm
                clientSecret={payment.clientSecret}
                onComplete={() => setPayment((p) => ({ ...p, done: true }))}
              />
            )}
          </>
        )}
      </div>
    ) : registration ? (
      <>
        <p className="ev-alert ev-alert-success">
          {justRegistered && registration.email_sent
            ? t('events.registerForm.emailSent', 'Inscription confirmée. Ton code QR a aussi été envoyé par e-mail.')
            : justRegistered
            ? t('events.registerForm.success', "Inscription confirmée. Garde ton code d'entrée.")
            : t('events.registerForm.alreadyRegistered', 'Tu es déjà inscrit à cet événement.')}
        </p>
        <TicketCard registration={registration} autoOpen />
      </>
    ) : (
      <form className="ev-panel rf-form" onSubmit={submit}>
        {error && <p className="ev-alert ev-alert-error">{error}</p>}

        {paid && chosen && (
          <div className="ev-field rf-wide">
            <label htmlFor="rf-ticket">{t('events.registerForm.ticket', 'Billet')}</label>
            <select id="rf-ticket" required value={String(selected)} onChange={(e) => setTicketId(e.target.value)}>
              {tickets.map((tk) => (
                <option key={tk.id} value={tk.id}>
                  {tk.name} · {money(tk.price, event.currency, i18n.language)}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="ev-field">
          <label htmlFor="rf-last">{t('events.registerForm.lastName', 'Nom (comme sur le passeport)')}</label>
          <input id="rf-last" required maxLength={80} value={form.last_name} onChange={setField('last_name')} />
        </div>

        <div className="ev-field">
          <label htmlFor="rf-first">{t('events.registerForm.firstNames', 'Prénoms (comme sur le passeport)')}</label>
          <input id="rf-first" required maxLength={120} value={form.first_names} onChange={setField('first_names')} />
        </div>

        <div className="ev-field">
          <label htmlFor="rf-nat">{t('events.registerForm.nationality', 'Nationalité')}</label>
          <select id="rf-nat" required value={form.nationality} onChange={setField('nationality')}>
            <option value="">{t('events.registerForm.choose', 'Choisir…')}</option>
            {countries.map(([code, label]) => <option key={code} value={code}>{label}</option>)}
          </select>
        </div>

        <div className="ev-field">
          <label htmlFor="rf-country">{t('events.registerForm.residenceCountry', 'Pays de résidence')}</label>
          <select id="rf-country" required value={form.residence_country} onChange={setField('residence_country')}>
            <option value="">{t('events.registerForm.choose', 'Choisir…')}</option>
            {countries.map(([code, label]) => <option key={code} value={code}>{label}</option>)}
          </select>
        </div>

        <div className="ev-field">
          <label htmlFor="rf-city">{t('events.registerForm.residenceCity', 'Ville de résidence')}</label>
          <input id="rf-city" required maxLength={100} value={form.residence_city} onChange={setField('residence_city')} />
        </div>

        <div className="ev-field rf-wide">
          <label htmlFor="rf-email">{t('events.registerForm.email', 'E-mail')}</label>
          <input
            id="rf-email"
            type="email"
            required
            maxLength={255}
            value={form.email}
            onChange={setField('email')}
          />
        </div>

        <div className="ev-field rf-wide">
          <label htmlFor="rf-phone">{t('events.registerForm.phone', 'Téléphone')}</label>
          <PhoneInput id="rf-phone" required value={form.phone} onChange={(phone) => setForm((f) => ({ ...f, phone }))} />
        </div>

        {paid && (
          <>
            <label className="rf-wide rf-consent">
              <input type="checkbox" checked={letter.on}
                onChange={(e) => setLetter((l) => ({ ...l, on: e.target.checked }))} />
              <span>{t('events.registerForm.wantLetter', "Je demande une lettre d'invitation pour mon visa")}</span>
            </label>

            {letter.on && (
              <>
                <p className="ev-alert rf-wide">
                  {t('invitation.visa', "La lettre d'invitation ne garantit pas l'obtention du visa. La décision appartient aux autorités consulaires.")}
                  {' '}
                  {t('events.registerForm.letterFlow', "Le billet est payé maintenant. Votre lettre, votre reçu et votre code QR vous sont envoyés par e-mail quand l'organisateur accepte la demande ; s'il la refuse, vous êtes remboursé.")}
                </p>
                <div className="ev-field">
                  <label htmlFor="rf-pp">{t('invitation.passport', 'Numéro de passeport')}</label>
                  <input id="rf-pp" required maxLength={20} value={letter.passport_number} onChange={setLetterField('passport_number')} />
                </div>
                <div className="ev-field">
                  <label htmlFor="rf-pp-file">{t('invitation.pickFile', 'Ajouter la copie du passeport')}</label>
                  <input id="rf-pp-file" type="file" required accept=".pdf,.jpg,.jpeg,.png"
                    onChange={(e) => setLetter((l) => ({ ...l, file: e.target.files[0] || null }))} />
                  <small>{t('invitation.fileHelp', 'PDF, JPG ou PNG, 5 Mo maximum')}</small>
                </div>
                <div className="ev-field">
                  <label htmlFor="rf-pp-issued">{t('invitation.issued', 'Date de délivrance')}</label>
                  <input id="rf-pp-issued" type="date" required value={letter.passport_issued_on} onChange={setLetterField('passport_issued_on')} />
                </div>
                <div className="ev-field">
                  <label htmlFor="rf-pp-exp">{t('invitation.expires', "Date d'expiration")}</label>
                  <input id="rf-pp-exp" type="date" required value={letter.passport_expires_on} onChange={setLetterField('passport_expires_on')} />
                </div>
                <p className="rf-wide muted">
                  {t('invitation.consent', "J'accepte que ces données soient transmises à l'organisateur pour préparer ma lettre.")}
                </p>
              </>
            )}
          </>
        )}

        <label className="rf-wide rf-consent">
          <input
            type="checkbox"
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
          />
          <span>
            {t(
              'events.registerForm.consent',
              "J'accepte les conditions d'utilisation et la politique de confidentialité."
            )}
          </span>
        </label>

        <button className="ev-btn ev-btn-orange ev-btn-block" type="submit" disabled={busy || full || soldOut}>
          {full
            ? t('events.full', 'Complet')
            : soldOut
            ? t('events.noTicket', 'Aucun billet en vente')
            : paid
            ? busy
              ? t('events.registerForm.openingPayment', 'Ouverture du paiement…')
              : `${t('events.registerForm.pay', 'Payer')} ${money(chosen.price, event.currency, i18n.language)}`
            : busy
              ? t('events.registerForm.submitting', 'Inscription…')
              : t('events.registerForm.submit', 'Confirmer mon inscription')}
        </button>
      </form>
    )
  );

  if (inModal) return <Modal {...modalProps}>{content}</Modal>;

  return (
    <div className="ev rf">
      <div className="ev-wrap">
        {back}

        <div className="ev-detail">
          <div>
            {content}
          </div>

          {/* Récapitulatif de l'événement */}
          <aside className="ev-side">
            <div className="ev-eyebrow">{t('events.registerForm.summary', 'Récapitulatif')}</div>
            <h2 style={{ marginTop: 0 }}>{event.title}</h2>
            <ul className="ev-info">
              <li>
                <span className="ico"><Calendar size={17} /></span>
                <span>{formatEventDate(event.starts_at)}</span>
              </li>
              <li>
                <span className="ico"><MapPin size={17} /></span>
                <span>
                  {(event.format ?? (event.is_online ? 'online' : 'in_person')) === 'online'
                    ? t('events.formatOnline', 'En ligne')
                    : [event.address, event.city].filter(Boolean).join(', ')}
                  {event.format === 'hybrid' ? ` · ${t('events.formatHybrid', 'Hybride')}` : ''}
                </span>
              </li>
            </ul>
          </aside>
        </div>
      </div>
    </div>
  );
}
