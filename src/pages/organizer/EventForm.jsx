// src/pages/organizer/EventForm.jsx
// Formulaire d'événement en 5 étapes, pour la création et la modification.
//  - nouveau ou brouillon : « Enregistrer le brouillon », puis « Envoyer à la validation » à l'aperçu ;
//  - refusé : enregistrer ou renvoyer à la validation ;
//  - en attente ou validé : « Enregistrer les modifications ».
// `event` : l'événement à modifier (null pour une création). `onDone(résultat)` : 'submitted' ou 'updated'.
import { confirmDialog } from '../../components/dialog';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Camera } from 'lucide-react';
import api from '../../api';
import { storageUrl } from '../../utils';
import { toRequestBody } from './eventBody';
import EventFiles from './EventFiles';
import EventTickets from './EventTickets';
import PhoneInput from '../../components/PhoneInput';
import { DIAL_CODES } from '../../components/dialCodes';
import { countryName } from '../../components/countryName';
import { parseLocal } from './useOrganizerEvents';
import { FORMATS, needsUrl, needsVenue, useHostSpace } from './hostSpace';
import {
  REVIEW_FIELDS, STEP_OF, toForm, toPayload, withoutEmpty, changedFields, unwrap,
} from './eventData';
import './event-form-steps.css';

const LANGUAGES_URL = '/languages';
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const PHOTO_MAX = 4 * 1024 * 1024; // 4 Mo, comme l'API
const LAST = 4;

const asList = (d) => (Array.isArray(d) ? d : d?.data ?? []);

export default function EventForm({ event = null, onDone, onCancel }) {
  const { t, i18n } = useTranslation();
  const tr = (key, fallback) => t(`organizer.eventForm.${key}`, fallback);
  // Espace Organisateur ou Entreprise : même formulaire, préfixe différent (lot H)
  const { prefix, eventsPath } = useHostSpace();

  const [saved, setSaved] = useState(event); // dernier état connu côté API
  const [form, setForm] = useState(() => toForm(event));
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState('');
  const [missing, setMissing] = useState([]);
  const [resent, setResent] = useState('');
  const [busy, setBusy] = useState(false);
  const [categories, setCategories] = useState([]);
  const [languages, setLanguages] = useState([]);
  const [cities, setCities] = useState([]);
  const [listsError, setListsError] = useState(false);
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState('');
  const [tickets, setTickets] = useState(null); // billets montrés à l'aperçu (null : pas encore chargés)

  const status = saved?.status ?? 'draft';
  const isDraft = status === 'draft';
  const canSubmit = isDraft || status === 'rejected';
  // Brouillon dont la fin est passée : l'API demande de nouvelles dates (409 draft_expired)
  const savedEnd = saved?.ends_at ? parseLocal(saved.ends_at) : null;
  const expiredDraft = isDraft && Boolean(saved?.id) && (savedEnd ? savedEnd < new Date() : false);

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([api.get('/event-categories'), api.get(LANGUAGES_URL), api.get('/cities')])
      .then(([cat, lang, city]) => {
        if (cancelled) return;
        if (cat.status === 'fulfilled') setCategories(asList(cat.value.data));
        if (lang.status === 'fulfilled') setLanguages(asList(lang.value.data));
        if (city.status === 'fulfilled') setCities(asList(city.value.data));
        setListsError(cat.status === 'rejected' || lang.status === 'rejected');
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  // Aperçu d'un événement payant : relire les billets enregistrés
  useEffect(() => {
    if (step !== LAST || form.is_free || !saved?.id) return undefined;
    let cancelled = false;
    setTickets(null);
    api.get(`${eventsPath}/${saved.id}/tickets`)
      .then(({ data }) => { if (!cancelled) setTickets(asList(data)); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [step, form.is_free, saved?.id, eventsPath]);

  const set = (name, value) => { setForm((f) => ({ ...f, [name]: value })); setNotice(''); };
  const change = (e) => set(e.target.name, e.target.value);

  const toggleLanguage = (id) => set(
    'language_ids',
    form.language_ids.includes(id) ? form.language_ids.filter((x) => x !== id) : [...form.language_ids, id]
  );

  const useMyPosition = () => navigator.geolocation?.getCurrentPosition((pos) =>
    setForm((f) => ({
      ...f,
      latitude: pos.coords.latitude.toFixed(6),
      longitude: pos.coords.longitude.toFixed(6),
    }))
  );

  const pickPhoto = (file) => {
    if (!file) return;
    let problem = '';
    if (!PHOTO_TYPES.includes(file.type)) problem = t('organizer.form.photoType', 'Formats acceptés : JPG, PNG ou WebP.');
    else if (file.size > PHOTO_MAX) problem = t('organizer.form.photoSize', 'Image trop lourde (4 Mo maximum).');
    if (problem) { setErrors((er) => ({ ...er, photo: [problem] })); return; }
    setErrors(({ photo: _ignored, ...rest }) => rest);
    setPhoto(file);
    setPreview(URL.createObjectURL(file));
    setNotice('');
  };

  const removePhoto = () => { setPhoto(null); setPreview(''); };

  const resendVerification = async () => {
    setResent('');
    try {
      await api.post('/email/verification-notification');
      setResent('ok');
    } catch (error) {
      setResent(error.response?.status === 429 ? 'limit' : 'error');
    }
  };

  const showError = (error) => {
    const code = error.response?.status;
    const data = error.response?.data;
    if (code === 403 && data?.code === 'verification_required') {
      setMissing(Array.isArray(data.missing) ? data.missing : []);
    } else if (code === 403 && data?.code === 'account_pending') {
      setMessage(t('organizer.form.pending', 'Votre compte est en attente de validation par un administrateur.'));
    } else if (code === 422 && data?.code === 'venue_document_required') {
      // Message traduit ici : le back répond en français seulement
      const msg = tr('venueMissing', 'Pour votre premier événement payant, ajoutez une preuve du lieu (réservation ou autorisation) dans les justificatifs.');
      setErrors({ venue_document: [msg] });
      setStep(STEP_OF.venue_document);
      setMessage(msg);
    } else if (code === 422 && data?.errors) {
      setErrors(data.errors);
      const steps = Object.keys(data.errors).map((k) => STEP_OF[k.split('.')[0]]).filter((n) => n !== undefined);
      if (steps.length) setStep(Math.min(...steps));
      setMessage([...new Set(Object.values(data.errors).flat())].join(' '));
    } else if (code === 409 && data?.code === 'draft_expired') {
      setMessage(tr('draftExpired', 'La date de fin de ce brouillon est passée. Choisissez de nouvelles dates, puis enregistrez à nouveau.'));
      setStep(1);
    } else if (code === 409 && data?.code === 'has_registrations') {
      setMessage(data.message ?? tr('hasRegistrations', 'Il y a déjà des inscrits : impossible de passer en entrée libre.'));
    } else {
      setMessage(data?.message ?? t('organizer.form.genericError', 'L’événement n’a pas pu être enregistré. Réessayez.'));
    }
  };

  // Crée ou met à jour l'événement. Renvoie l'événement à jour, ou null si rien n'a été envoyé.
  const persist = async () => {
    const body = toPayload(form);
    let id = saved?.id;
    let known = saved;

    if (!id) {
      const { data } = await api.post('/events', toRequestBody({ ...withoutEmpty(body), draft: true }, photo));
      known = { status: 'draft', ...unwrap(data) };
      id = known.id;
    } else {
      const changes = changedFields(body, saved);
      if (Object.keys(changes).length === 0 && !photo) return saved;
      const needsReview = photo || REVIEW_FIELDS.some((k) => k in changes);
      if (status === 'approved' && needsReview && !(await confirmDialog(t(
        'organizer.edit.reviewConfirm',
        'Ce changement remet l’événement en attente de validation : il ne sera plus visible du public avant d’être revalidé. Continuer ?'
      )))) return null;
      // Laravel ne lit pas un fichier envoyé en PUT : POST + _method=PUT
      const { data } = photo
        ? await api.post(`${eventsPath}/${id}`, toRequestBody({ ...changes, _method: 'PUT' }, photo))
        : await api.put(`${eventsPath}/${id}`, changes);
      known = { ...saved, ...unwrap(data) };
    }

    setSaved(known); // gardé tout de suite : un second clic ne doit pas créer un doublon
    removePhoto();
    try {
      const { data } = await api.get(`${eventsPath}/${id}`);
      known = unwrap(data);
      setSaved(known);
    } catch { /* l'enregistrement a réussi : on garde la réponse précédente */ }
    return known;
  };

  const run = async (action) => {
    setMessage(''); setNotice(''); setMissing([]); setResent(''); setErrors({});
    if (!form.title.trim()) {
      setErrors({ title: [tr('needTitle', 'Le titre est obligatoire.')] });
      setStep(0);
      return;
    }
    if (form.starts_at && form.ends_at && form.ends_at <= form.starts_at) {
      setErrors({ ends_at: [t('organizer.form.endBeforeStart', 'La fin doit être après le début.')] });
      setStep(1);
      return;
    }
    setBusy(true);
    try {
      await action();
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  };

  const save = () => run(async () => {
    const result = await persist();
    if (!result) return;
    if (result.status === 'draft') setNotice(tr('draftSaved', 'Brouillon enregistré.'));
    else onDone('updated');
  });

  const submit = () => run(async () => {
    const result = await persist();
    if (!result) return;
    // Un événement refusé puis modifié repart déjà « en attente »
    if (result.status === 'draft' || result.status === 'rejected') {
      await api.post(`${eventsPath}/${result.id}/submit`);
    }
    onDone('submitted');
  });

  // La galerie et les justificatifs ont besoin d'un événement existant :
  // le brouillon est enregistré en arrivant à l'étape 4.
  const goTo = (target) => {
    if (busy) return;
    setStep(target);
    // Le brouillon est aussi enregistré si « gratuit / payant » a changé : les billets en dépendent
    if (target === 3 && form.title.trim() && (!saved?.id || (saved.is_free ?? true) !== form.is_free)) {
      run(async () => {
        await persist();
        setNotice(tr('draftSaved', 'Brouillon enregistré.'));
      });
    }
  };

  const photosChanged = (photos, newStatus) => {
    if (newStatus && newStatus !== status) {
      setNotice(tr('backToReview', 'L’événement est reparti en attente de validation.'));
    }
    setSaved((s) => ({ ...s, photos, status: newStatus ?? s.status }));
  };

  const fileError = (error) => {
    setMissing([]);
    setMessage('');
    if (error) { showError(error); setErrors({}); }
  };

  const err = (field) => {
    const msg = errors[field]?.[0] ?? errors[`${field}.0`]?.[0];
    return msg ? <p className="org-field-error" role="alert">{msg}</p> : null;
  };

  const field = (name, label, props = {}) => (
    <div className="org-field">
      <label htmlFor={name}>{label}</label>
      <input id={name} name={name} value={form[name]} onChange={change} {...props} />
      {err(name)}
    </div>
  );

  const area = (name, label, max = 1000, rows = 3) => (
    <div className="org-field">
      <label htmlFor={name}>{label}</label>
      <textarea id={name} name={name} rows={rows} maxLength={max} value={form[name]} onChange={change} />
      {err(name)}
    </div>
  );

  const check = (name, label) => (
    <label className="org-check">
      <input type="checkbox" checked={form[name]} onChange={(e) => set(name, e.target.checked)} />
      {label}
    </label>
  );

  const phoneField = (name, label) => (
    <div className="org-field">
      <label htmlFor={name}>{label}</label>
      <PhoneInput id={name} defaultCountry={form.country_code} value={form[name]} onChange={(v) => set(name, v)} />
      {err(name)}
    </div>
  );

  const current = saved?.photo_url ?? saved?.photo_path ?? saved?.photo;
  const shownPhoto = preview || (current ? (/^https?:/.test(current) ? current : storageUrl(current)) : '');

  const STEPS = [
    tr('stepAbout', 'Présentation'),
    tr('stepWhen', 'Date et lieu'),
    tr('stepRegistration', 'Inscription'),
    form.is_free ? tr('stepFiles', 'Photos et documents') : tr('stepFilesPaid', 'Photos, billets et documents'),
    tr('stepPreview', 'Aperçu'),
  ];

  const formatLabel = (f) => ({
    in_person: tr('formatInPerson', 'Présentiel'),
    online: tr('formatOnline', 'En ligne'),
    hybrid: tr('formatHybrid', 'Hybride'),
  }[f] ?? f);

  const category = categories.find((c) => String(c.id) === String(form.event_category_id))?.name;
  const summary = [
    [t('organizer.form.title', 'Titre de l’événement'), form.title],
    [t('organizer.form.description', 'Description'), form.description],
    [t('organizer.form.category', 'Catégorie'), category],
    [t('organizer.form.languages', 'Langues de l’événement'),
      languages.filter((l) => form.language_ids.includes(l.id)).map((l) => l.name).join(', ')],
    [t('organizer.form.startsAt', 'Début'), form.starts_at.replace('T', ' ')],
    [t('organizer.form.endsAt', 'Fin'), form.ends_at.replace('T', ' ')],
    [tr('format', 'Format'), formatLabel(form.format)],
    [tr('place', 'Lieu'), needsVenue(form.format) ? [form.address, form.city, countryName(form.country_code, i18n.language)].filter(Boolean).join(', ') : ''],
    [tr('onlineUrl', 'Lien de l’événement'), needsUrl(form.format) ? form.online_url : ''],
    [tr('entry', 'Entrée'), form.is_free ? tr('free', 'Gratuit') : `${tr('paid', 'Payant (vente de billets)')} · ${form.currency}`],
    [tr('stepRegistration', 'Inscription'), form.is_free && !form.registration_required
      ? tr('freeEntry', 'Entrée libre')
      : form.unlimited_capacity
        ? tr('unlimited', 'Places illimitées')
        : form.capacity && `${form.capacity} ${tr('places', 'places')}`],
    [tr('contactTitle', 'Contact'),
      [form.contact_email, form.contact_phone, form.contact_whatsapp && `WhatsApp ${form.contact_whatsapp}`]
        .filter(Boolean).join(' · ')],
  ];

  // Ligne « Billets » juste après « Entrée », seulement pour un événement payant
  if (!form.is_free) {
    const price = (n) => {
      try { return new Intl.NumberFormat(i18n.language, { style: 'currency', currency: form.currency }).format(n); } catch { return `${n} ${form.currency}`; }
    };
    let value = tr('noTicketYet', 'Aucun billet : ajoutez-en un à l’étape « Photos, billets et documents ».');
    if (saved?.id && tickets === null) value = t('organizer.edit.loading', 'Chargement…');
    else if (tickets?.length) {
      value = tickets.map((tk) => (
        <div key={tk.id}>
          <strong>{tk.name}</strong> · {price(tk.price)}
          {tk.quantity != null ? ` · ${tk.quantity} ${tr('places', 'places')}` : ''}
          {tk.description && <><br /><small>{tk.description}</small></>}
        </div>
      ));
    }
    const at = summary.findIndex(([label]) => label === tr('entry', 'Entrée'));
    summary.splice(at + 1, 0, [tr('tickets', 'Billets'), value]);
  }

  return (
    <form className="evf" onSubmit={(e) => e.preventDefault()} noValidate>
      {listsError && (
        <p className="org-error" role="alert">
          {t('organizer.form.listsError', 'Impossible de charger les catégories ou les langues. Rechargez la page.')}
        </p>
      )}
      {message && <p className="org-error" role="alert">{message}</p>}
      {notice && <p className="org-hint" role="status">{notice}</p>}
      {expiredDraft && !message && (
        <p className="org-hint" role="status">
          {tr('draftExpiredHint', 'La date de fin de ce brouillon est passée. Choisissez de nouvelles dates à l’étape « Date et lieu » avant d’enregistrer ou d’envoyer à la validation.')}
        </p>
      )}

      {missing.length > 0 && (
        <div className="org-error" role="alert">
          <p><strong>{t('organizer.form.missingTitle', 'Avant de soumettre un événement, terminez ces étapes.')}</strong></p>
          <ul>
            {missing.includes('email') && (
              <li>
                {t('organizer.form.missingEmail', 'Vérifiez votre adresse e-mail grâce au lien que nous vous avons envoyé.')}{' '}
                <button type="button" className="org-btn" onClick={resendVerification}>
                  {t('organizer.form.resendLink', 'Renvoyer le lien')}
                </button>
                {resent === 'ok' && <span> {t('organizer.form.resentOk', 'Lien envoyé.')}</span>}
                {resent === 'limit' && <span> {t('organizer.form.resentLimit', 'Trop de demandes. Réessayez dans une heure.')}</span>}
                {resent === 'error' && <span> {t('organizer.form.resentError', 'Envoi impossible pour le moment.')}</span>}
              </li>
            )}
            {missing.includes('second_factor') && (
              <li><Link to={`${prefix}/security`}>{t('organizer.form.missingSecurity', 'Mettez en place votre double authentification')}</Link></li>
            )}
            {missing.includes('profile') && (
              <li><Link to={`${prefix}/profile`}>{t('organizer.form.missingProfile', 'Complétez le profil de votre organisation')}</Link></li>
            )}
          </ul>
        </div>
      )}

      <ol className="evf-steps">
        {STEPS.map((label, i) => (
          <li key={label}>
            <button type="button" className={i === step ? 'is-current' : ''} aria-current={i === step ? 'step' : undefined} onClick={() => goTo(i)}>
              <span>{i + 1}</span> {label}
            </button>
          </li>
        ))}
      </ol>

      <section className="evf-card">
        <h2 className="evf-h">{STEPS[step]}</h2>

        {step === 0 && (
          <>
            {field('title', `${t('organizer.form.title', 'Titre de l’événement')} *`, { maxLength: 150 })}
            <div className="org-field">
              <label htmlFor="description">{t('organizer.form.description', 'Description')}</label>
              <textarea id="description" name="description" rows={5} maxLength={5000} value={form.description} onChange={change} />
              {err('description')}
            </div>
            {field('official_website', tr('officialWebsite', 'Site officiel'), { type: 'url', placeholder: 'https://', maxLength: 500 })}
            {area('program', tr('program', 'Programme (activités, horaires, artistes, intervenants)'), 5000, 5)}
            <div className="org-field">
              <label htmlFor="event_category_id">{t('organizer.form.category', 'Catégorie')} *</label>
              <select id="event_category_id" name="event_category_id" value={form.event_category_id} onChange={change}>
                <option value="">{t('organizer.form.choose', 'Choisir…')}</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              {err('event_category_id')}
            </div>
            <fieldset className="org-field org-langs">
              <legend>{t('organizer.form.languages', 'Langues de l’événement')} *</legend>
              <div className="org-checks">
                {languages.map((l) => (
                  <label key={l.id} className="org-check">
                    <input type="checkbox" checked={form.language_ids.includes(l.id)} onChange={() => toggleLanguage(l.id)} />
                    {l.name}
                  </label>
                ))}
              </div>
              {err('language_ids')}
            </fieldset>
          </>
        )}

        {step === 1 && (
          <>
            <div className="org-grid">
              {field('starts_at', `${t('organizer.form.startsAt', 'Début')} *`, { type: 'datetime-local' })}
              {field('ends_at', `${t('organizer.form.endsAt', 'Fin')} *`, { type: 'datetime-local' })}
            </div>
            <fieldset className="org-field">
              <legend>{tr('format', 'Format')} *</legend>
              <div className="org-checks">
                {FORMATS.map((f) => (
                  <label key={f} className="org-check">
                    <input type="radio" name="format" value={f} checked={form.format === f} onChange={() => set('format', f)} />
                    {formatLabel(f)}
                  </label>
                ))}
              </div>
              {err('format')}
            </fieldset>
            {needsUrl(form.format) &&
              field('online_url', `${tr('onlineUrl', 'Lien de l’événement')} *`, { type: 'url', placeholder: 'https://' })}
            {needsVenue(form.format) && (
              <>
                <div className="org-field">
                  <label htmlFor="country_code">{tr('country', 'Pays')} *</label>
                  <p id="country_code"><strong>{countryName(form.country_code, i18n.language)}</strong></p>
                  {err('country_code')}
                </div>
                {field('city', `${t('organizer.form.city', 'Ville')} *`, { list: 'org-cities', maxLength: 100 })}
                <datalist id="org-cities">{cities.map((c) => <option key={c} value={c} />)}</datalist>
                {field('address', `${t('organizer.form.address', 'Adresse')} *`, { maxLength: 255 })}
                <p className="org-hint">{t('organizer.form.location', 'Position sur la carte (facultatif)')}</p>
                <div className="org-grid">
                  {field('latitude', t('organizer.form.latitude', 'Latitude'), { type: 'number', step: 'any' })}
                  {field('longitude', t('organizer.form.longitude', 'Longitude'), { type: 'number', step: 'any' })}
                </div>
                <button type="button" className="org-btn evf-geo" onClick={useMyPosition}>
                  {t('organizer.form.useMyPosition', 'Utiliser ma position')}
                </button>
              </>
            )}
            <h3>{tr('practical', 'Informations pratiques (facultatif)')}</h3>
            {area('transport_info', tr('transportInfo', 'Transport'))}
            {area('accommodation_info', tr('accommodationInfo', 'Hébergement'))}
            {area('catering_info', tr('cateringInfo', 'Restauration'))}
            {area('accessibility_info', tr('accessibilityInfo', 'Accessibilité'))}
          </>
        )}

        {step === 2 && (
          <>
            <fieldset className="org-field">
              <legend>{tr('entry', 'Entrée')} *</legend>
              <div className="org-checks">
                <label className="org-check">
                  <input type="radio" name="is_free" checked={form.is_free} onChange={() => set('is_free', true)} />
                  {tr('free', 'Gratuit')}
                </label>
                <label className="org-check">
                  <input type="radio" name="is_free" checked={!form.is_free} onChange={() => { set('is_free', false); set('registration_required', true); }} />
                  {tr('paid', 'Payant (vente de billets)')}
                </label>
              </div>
              {err('is_free')}
            </fieldset>
            {!form.is_free && (
              <>
                <div className="org-field">
                  <label htmlFor="currency">{tr('currency', 'Devise')}</label>
                  <p id="currency"><strong>{form.currency === 'BRL' ? 'BRL (R$)' : form.currency}</strong></p>
                </div>
                <p className="org-hint">{tr('paidHint', 'Vous créerez les billets (nom, prix, quantité) à l’étape « Photos, billets et documents », une fois le brouillon enregistré.')}</p>
              </>
            )}
            {form.is_free && check('registration_required', tr('registrationRequired', 'Inscription obligatoire'))}
            {err('registration_required')}
            {(!form.is_free || form.registration_required) ? (
              <>
                {check('unlimited_capacity', tr('unlimited', 'Places illimitées'))}
                {!form.unlimited_capacity && field('capacity', `${t('organizer.form.capacity', 'Nombre de places')} *`, { type: 'number', min: 1, max: 100000 })}
              </>
            ) : (
              <p className="org-hint">{tr('freeEntryHint', 'Entrée libre : pas d’inscription ni de pointage.')}</p>
            )}
            <h3>{tr('participation', 'Participation (facultatif)')}</h3>
            {field('target_audience', tr('targetAudience', 'Public visé'), { maxLength: 255 })}
            {area('access_conditions', tr('accessConditions', 'Conditions et règles d’accès'))}
            <div className="org-grid">
              {field('min_age', tr('minAge', 'Âge minimum'), { type: 'number', min: 0, max: 99 })}
              {field('registration_deadline', tr('registrationDeadline', 'Date limite d’inscription'), { type: 'datetime-local' })}
            </div>
            {!form.is_free && area('refund_policy', tr('refundPolicy', 'Conditions de remboursement'))}
            <h3>{tr('contact', 'Contact (facultatif)')}</h3>
            {field('contact_email', tr('contactEmail', 'E-mail de contact'), { type: 'email', maxLength: 150 })}
            <div className="org-grid">
              {phoneField('contact_phone', tr('contactPhone', 'Téléphone'))}
              {phoneField('contact_whatsapp', 'WhatsApp')}
            </div>
          </>
        )}

        {step === 3 && (
          <>
          <div className="evf-photo">
            <h3>{tr('poster', 'Affiche')}</h3>
            <label
              htmlFor="photo"
              className={`evf-drop${shownPhoto ? ' has-img' : ''}`}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); pickPhoto(e.dataTransfer.files?.[0]); }}
            >
              {shownPhoto ? <img src={shownPhoto} alt="" /> : (
                <>
                  <Camera size={34} strokeWidth={1.6} />
                  <strong>{t('organizer.form.photoDrop', 'Ajouter une photo ou glisser-déposer')}</strong>
                  <span>{t('organizer.form.photoHint', 'JPG, PNG ou WebP, 4 Mo maximum.')}</span>
                </>
              )}
            </label>
            <input id="photo" className="evf-file" type="file" accept={PHOTO_TYPES.join(',')} onChange={(e) => pickPhoto(e.target.files?.[0])} />
            {photo && (
              <button type="button" className="org-btn org-btn-danger" onClick={removePhoto}>
                {t('organizer.form.photoRemove', 'Retirer la photo choisie')}
              </button>
            )}
            {err('photo')}
          </div>
          {saved?.id ? (
            <>
            {!form.is_free && (
              <EventTickets eventId={saved.id} currency={form.currency} onError={fileError} />
            )}
            <EventFiles
              eventId={saved.id}
              status={status}
              photos={saved.photos ?? []}
              onPhotos={photosChanged}
              onError={fileError}
              isFree={form.is_free}
            />
            {err('venue_document')}
            </>
          ) : (
            <p className="org-hint">
              {tr('needDraft', 'Donnez un titre puis enregistrez le brouillon pour ajouter des photos et des justificatifs.')}
            </p>
          )}
          </>
        )}

        {step === LAST && (
          <>
            {shownPhoto && <img className="evf-preview-img" src={shownPhoto} alt="" />}
            {saved?.photos?.length > 0 && (
              <div className="evf-gallery">
                {saved.photos.map((p) => <img key={p.id} src={storageUrl(p.file_path)} alt="" />)}
              </div>
            )}
            <dl className="evf-summary">
              {summary.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value || '—'}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </section>

      <div className="org-actions evf-actions">
        <button type="button" className="org-btn" onClick={onCancel} disabled={busy}>
          {t('organizer.form.cancel', 'Annuler')}
        </button>
        {step > 0 && (
          <button type="button" className="org-btn" onClick={() => goTo(step - 1)} disabled={busy}>
            {tr('previous', 'Précédent')}
          </button>
        )}
        {step < LAST && (
          <button type="button" className="org-btn" onClick={() => goTo(step + 1)} disabled={busy}>
            {tr('next', 'Suivant')}
          </button>
        )}
        <button type="button" className="org-btn" onClick={save} disabled={busy}>
          {isDraft ? tr('saveDraft', 'Enregistrer le brouillon') : t('organizer.edit.submit', 'Enregistrer les modifications')}
        </button>
        {step === LAST && canSubmit && (
          <button type="button" className="org-btn org-btn-primary" onClick={submit} disabled={busy}>
            {tr('submit', 'Envoyer à la validation')}
          </button>
        )}
      </div>
    </form>
  );
}
