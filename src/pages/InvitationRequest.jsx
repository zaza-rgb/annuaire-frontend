import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '../api';
import { apiMessage } from '../eventUtils';
import { DIAL_CODES } from '../components/dialCodes';
import { countryName } from '../components/countryName';
import './invitation.css';

const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Liste avec saisie : on tape quelques lettres (ou l'indicatif) puis on choisit
function Combo({ label, options, value, onChange, placeholder, empty }) {
  const id = useId();
  const [query, setQuery] = useState(null);
  const [active, setActive] = useState(0);
  const open = query !== null;
  const found = open ? options.filter((o) => plain(o.label).includes(plain(query))) : [];
  const pick = (o) => { onChange(o.value); setQuery(null); };
  const onKey = (e) => {
    if (!open) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next = Math.max(0, Math.min(found.length - 1, active + (e.key === 'ArrowDown' ? 1 : -1)));
      setActive(next);
      document.getElementById(`${id}-${next}`)?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (found[active]) pick(found[active]);
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      setQuery(null);
    }
  };

  return (
    <div className="inv-field inv-combo">
      <label htmlFor={id}>{label}</label>
      <input id={id} role="combobox" aria-expanded={open} aria-controls={`${id}-list`} autoComplete="off"
        placeholder={placeholder} onKeyDown={onKey}
        value={open ? query : options.find((o) => o.value === value)?.short || ''}
        onFocus={() => { setQuery(''); setActive(0); }}
        onClick={() => !open && setQuery('')}
        onChange={(e) => { setQuery(e.target.value); setActive(0); }}
        onBlur={() => setQuery(null)} />
      {open && (
        <ul id={`${id}-list`} role="listbox">
          {found.map((o, i) => (
            <li key={o.value} id={`${id}-${i}`} role="option" aria-selected={i === active}
              onMouseDown={(e) => { e.preventDefault(); pick(o); }}>{o.label}</li>
          ))}
          {!found.length && <li>{empty}</li>}
        </ul>
      )}
    </div>
  );
}

export default function InvitationRequest({ eventId, onClose }) {
  const { t, i18n } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [nationality, setNationality] = useState('');
  const [residence, setResidence] = useState('');
  const [dialCountry, setDialCountry] = useState('');
  const [number, setNumber] = useState('');
  const [fileName, setFileName] = useState('');

  const dial = (c) => String(DIAL_CODES[c] ?? '').replace(/\D/g, '');
  const countries = Object.keys(DIAL_CODES)
    .map((c) => ({ value: c, label: countryName(c, i18n.language) }))
    .map((o) => ({ ...o, short: o.label }))
    .sort((a, b) => a.label.localeCompare(b.label, i18n.language));
  const dials = countries.map((o) => ({ value: o.value, label: `${o.label} (+${dial(o.value)})`, short: `${o.value} +${dial(o.value)}` }));

  const submit = async (e) => {
    e.preventDefault();
    if (!nationality || !residence || !dialCountry) {
      setError(t('invitation.pickCountries', 'Choisissez la nationalité, le pays de résidence et l’indicatif dans les listes.'));
      return;
    }
    const body = new FormData(e.target);
    body.set('nationality', nationality);
    body.set('residence_country', residence);
    body.set('phone', `+${dial(dialCountry)}${number.replace(/\D/g, '')}`);
    setBusy(true);
    setError('');
    try {
      await api.post(`/events/${eventId}/invitation-requests`, body, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setSent(true);
    } catch (err) {
      setError(apiMessage(err, t('invitation.error', 'Envoi impossible. Vérifiez les champs.')));
    } finally {
      setBusy(false);
    }
  };

  const field = (name, label, props = {}) => (
    <label className="inv-field">
      {label}
      <input name={name} required {...props} />
    </label>
  );
  const visa = t('invitation.visa', "La lettre d'invitation ne garantit pas l'obtention du visa. La décision appartient aux autorités consulaires.");
  const combo = { placeholder: t('invitation.search', 'Tapez pour chercher'), empty: t('invitation.none', 'Aucun pays trouvé') };

  return (
    <div className="inv-back" role="dialog" aria-modal="true" aria-labelledby="inv-title" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      {sent ? (
        <div className="inv-box inv-success" role="status">
          <div className="inv-check" aria-hidden="true">✓</div>
          <h2 id="inv-title">{t('invitation.sentTitle', 'Demande envoyée')}</h2>
          <p>{t('invitation.wait', "Attendez la réponse de l'organisateur.")}</p>
          <p className="inv-visa">{visa}</p>
          <button type="button" className="inv-send" onClick={onClose} autoFocus>
            {t('invitation.back', "Retour à l'événement")}
          </button>
        </div>
      ) : (
        <div className="inv-box">
          <header>
            <h2 id="inv-title">{t('invitation.title', 'Demander une invitation')}</h2>
            <button type="button" onClick={onClose} aria-label={t('invitation.close', 'Fermer')}>×</button>
          </header>
          <p className="inv-visa">{visa}</p>
          <form onSubmit={submit}>
            <fieldset>
              <legend>{t('invitation.identity', 'Votre identité')}</legend>
              {field('last_name', t('invitation.lastName', 'Nom (comme sur le passeport)'), { autoComplete: 'family-name' })}
              {field('first_names', t('invitation.firstNames', 'Prénoms'), { autoComplete: 'given-name' })}
              <Combo label={t('invitation.nationality', 'Nationalité')} options={countries} value={nationality} onChange={setNationality} {...combo} />
              <Combo label={t('events.registerForm.residenceCountry', 'Pays de résidence')} options={countries} value={residence}
                onChange={(c) => { setResidence(c); setDialCountry((d) => d || c); }} {...combo} />
              {field('residence_city', t('invitation.city', 'Ville de résidence'))}
            </fieldset>
            <fieldset>
              <legend>{t('invitation.contact', 'Vos coordonnées')}</legend>
              {field('email', 'E-mail', { type: 'email', autoComplete: 'email' })}
              <div className="inv-phone">
                <Combo label={t('invitation.dial', 'Indicatif')} options={dials} value={dialCountry} onChange={setDialCountry} {...combo} />
                <label className="inv-field">
                  {t('invitation.number', 'Numéro de téléphone')}
                  <input type="tel" required value={number} onChange={(e) => setNumber(e.target.value)} />
                </label>
              </div>
            </fieldset>
            <fieldset>
              <legend>{t('invitation.passportTitle', 'Votre passeport')}</legend>
              {field('passport_number', t('invitation.passport', 'Numéro de passeport'), { maxLength: 20 })}
              {field('passport_issued_on', t('invitation.issued', 'Date de délivrance'), { type: 'date' })}
              {field('passport_expires_on', t('invitation.expires', "Date d'expiration"), { type: 'date' })}
              <label className="inv-file">
                <strong>{fileName || t('invitation.pickFile', 'Ajouter la copie du passeport')}</strong>
                <span>{t('invitation.fileHelp', 'PDF, JPG ou PNG, 5 Mo maximum')}</span>
                <input type="file" name="passport_file" required accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => setFileName(e.target.files[0]?.name || '')} />
              </label>
            </fieldset>
            <label className="inv-consent">
              <input type="checkbox" name="accept_terms" value="1" required />
              <span>{t('invitation.consent', "J'accepte que ces données soient transmises à l'organisateur pour préparer ma lettre.")}</span>
            </label>
            {error && <p className="inv-error" role="alert">{error}</p>}
            <button className="inv-send" disabled={busy}>{t('invitation.send', 'Envoyer ma demande')}</button>
          </form>
        </div>
      )}
    </div>
  );
}
