import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useOutletContext } from 'react-router-dom';
import api from '../../api';
import PhoneInput from '../../components/PhoneInput';
import './merchant-profile.css';

// Ordre d'affichage : sert aussi à placer le curseur sur le premier champ en erreur.
const FIELDS = ['seller_type', 'tax_id', 'phone', 'whatsapp', 'city', 'description'];
const REQUIRED = ['seller_type', 'phone', 'city'];
const TYPES = ['individual', 'company'];

const PHONE_RE = /^\+55[1-9]{2}\d{8,9}$/; // Brésil : +55, DDD, puis 8 ou 9 chiffres
const MAX_DESC = 1000;
const MAX_TAX_ID = 20;

const EMPTY = {
  seller_type: '',
  tax_id: '',
  phone: '',
  whatsapp: '',
  city: '',
  description: '',
};

// Même nettoyage que le serveur : espaces, tirets, parenthèses et points retirés.
const cleanPhone = (v) => String(v ?? '').replace(/[\s\-().]/g, '');

const describedBy = (id, hasHint, hasError) =>
  [hasHint && `${id}-hint`, hasError && `${id}-error`].filter(Boolean).join(' ') || undefined;

function Field({ id, label, hint, error, children }) {
  return (
    <div className={`mp__field${error ? ' has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && (
        <p className="mp__hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      {error && (
        <p className="mp__error" id={`${id}-error`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

// Profil du commerçant : GET et PUT /merchant/profile (section 62 de l'API).
// Obligatoires : seller_type, phone, city. Facultatifs : whatsapp, tax_id, description.
export default function MerchantProfile() {
  const { t } = useTranslation();
  const k = (key, opts) => t(`profile.merchant.${key}`, opts);
  const { refreshProfile } = useOutletContext() || {};

  const [state, setState] = useState('loading'); // loading | ready | error
  const [form, setForm] = useState(EMPTY);
  const [meta, setMeta] = useState({ isComplete: false, missing: [] });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null); // { type: 'success' | 'error', text }

  const applyProfile = useCallback((raw) => {
    const p = raw?.data ?? raw ?? {};
    const next = Object.fromEntries(FIELDS.map((f) => [f, p[f] ?? '']));
    // Un ancien numéro étranger est vidé : il faut saisir un numéro brésilien
    ['phone', 'whatsapp'].forEach((f) => {
      if (!next[f].startsWith('+55')) next[f] = '';
    });
    setForm(next);
    setMeta({
      isComplete: Boolean(p.is_complete),
      missing: Array.isArray(p.missing) ? p.missing : [],
    });
  }, []);

  const load = useCallback(async () => {
    setState('loading');
    try {
      const { data } = await api.get('/merchant/profile');
      applyProfile(data);
      setState('ready');
    } catch {
      setState('error');
    }
  }, [applyProfile]);

  useEffect(() => {
    load();
  }, [load]);

  const setField = (name, value) => {
    setForm((f) => ({ ...f, [name]: value }));
    setErrors((e) => (e[name] ? { ...e, [name]: undefined } : e));
    setNotice(null);
  };

  const validate = () => {
    const found = {};
    REQUIRED.forEach((name) => {
      if (!String(form[name] ?? '').trim()) found[name] = k('errors.required');
    });
    if (form.phone.trim() && !PHONE_RE.test(cleanPhone(form.phone))) found.phone = k('errors.phone');
    if (form.whatsapp.trim() && !PHONE_RE.test(cleanPhone(form.whatsapp))) found.whatsapp = k('errors.phone');
    if (form.tax_id.trim().length > MAX_TAX_ID) found.tax_id = k('errors.tooLong');
    if (form.description.length > MAX_DESC) found.description = k('errors.tooLong');
    return found;
  };

  const focusFirst = (found) => {
    const first = FIELDS.find((f) => found[f]);
    if (first) document.getElementById(`mp-${first}`)?.focus();
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    const found = validate();
    if (Object.keys(found).length) {
      setErrors(found);
      setNotice({ type: 'error', text: k('errors.fixFields') });
      focusFirst(found);
      return;
    }

    // Requête JSON (pas de fichier à envoyer) : PUT direct.
    const payload = {};
    FIELDS.forEach((name) => {
      payload[name] = name === 'phone' || name === 'whatsapp' ? cleanPhone(form[name]) : form[name].trim();
    });

    setSaving(true);
    setNotice(null);
    try {
      await api.put('/merchant/profile', payload);
      // On relit le profil : l'état affiché vient toujours du serveur (is_complete, missing).
      const { data } = await api.get('/merchant/profile');
      applyProfile(data);
      refreshProfile?.(); // débloque le menu tout de suite
      setErrors({});
      setNotice({ type: 'success', text: k('saved') });
    } catch (err) {
      const res = err.response;
      if (res?.status === 422 && res.data?.errors) {
        const mapped = {};
        Object.entries(res.data.errors).forEach(([name, msgs]) => {
          mapped[name] = Array.isArray(msgs) ? msgs[0] : String(msgs);
        });
        setErrors(mapped);
        setNotice({ type: 'error', text: k('errors.fixFields') });
        focusFirst(mapped);
      } else {
        setNotice({ type: 'error', text: k('errors.generic') });
      }
    } finally {
      setSaving(false);
    }
  };

  if (state === 'loading') {
    return (
      <div className="mp mp--state" role="status">
        {k('loading')}
      </div>
    );
  }

  if (state === 'error') {
    return (
      <div className="mp mp--state">
        <p>{k('errors.load')}</p>
        <button type="button" className="mp__btn mp__btn--ghost" onClick={load}>
          {k('retry')}
        </button>
      </div>
    );
  }

  const total = REQUIRED.length;
  const done = meta.isComplete ? total : Math.max(0, total - meta.missing.length);

  return (
    <div className="mp">
      <header className="mp__head">
        <h1>{k('title')}</h1>
        <p>{k('intro')}</p>
      </header>

      <section className={`mp__status${meta.isComplete ? ' is-complete' : ''}`} role="status">
        <div className="mp__status-line">
          <strong>{meta.isComplete ? k('status.complete') : k('status.incomplete')}</strong>
          <span className="mp__status-count">
            {k('status.progress', {
              done,
              total,
              defaultValue: '{{done}} sur {{total}} champs obligatoires remplis',
            })}
          </span>
        </div>
        <div className="mp__bar" aria-hidden="true">
          <span style={{ width: `${(done / total) * 100}%` }} />
        </div>
        {!meta.isComplete && meta.missing.length > 0 && (
          <p className="mp__status-missing">
            {k('status.missingIntro')}{' '}
            {meta.missing.map((m) => t(`profile.merchant.missing.${m}`, { defaultValue: m })).join(', ')}.
          </p>
        )}
      </section>

      <form className="mp__form" onSubmit={onSubmit} noValidate>
        <section className="mp__section">
          <h2 className="mp__section-title">{k('sections.identity', { defaultValue: 'Votre activité' })}</h2>

          <fieldset className={`mp__types${errors.seller_type ? ' has-error' : ''}`}>
            <legend>{k('fields.seller_type.label')}</legend>
            <div className="mp__type-grid">
              {TYPES.map((type, i) => (
                <label key={type} className={`mp__type${form.seller_type === type ? ' is-selected' : ''}`}>
                  <input
                    id={i === 0 ? 'mp-seller_type' : undefined}
                    type="radio"
                    name="seller_type"
                    value={type}
                    checked={form.seller_type === type}
                    onChange={() => setField('seller_type', type)}
                  />
                  <span className="mp__type-name">{k(`fields.seller_type.options.${type}`)}</span>
                </label>
              ))}
            </div>
            {errors.seller_type && (
              <p className="mp__error" role="alert">
                {errors.seller_type}
              </p>
            )}
          </fieldset>

          <Field
            id="mp-tax_id"
            label={k('fields.tax_id.label')}
            hint={k('fields.tax_id.hint')}
            error={errors.tax_id}
          >
            <input
              id="mp-tax_id"
              type="text"
              value={form.tax_id}
              maxLength={MAX_TAX_ID}
              placeholder={k('fields.tax_id.placeholder')}
              aria-invalid={Boolean(errors.tax_id)}
              aria-describedby={describedBy('mp-tax_id', true, Boolean(errors.tax_id))}
              onChange={(e) => setField('tax_id', e.target.value)}
            />
          </Field>
        </section>

        <section className="mp__section">
          <h2 className="mp__section-title">{k('sections.contact', { defaultValue: 'Contact' })}</h2>
          <div className="mp__row">
            <Field
              id="mp-phone"
              label={k('fields.phone.label')}
              hint={k('fields.phone.hint')}
              error={errors.phone}
            >
              <PhoneInput
              fixedCountry="BR"
              id="mp-phone"
              value={form.phone}
              aria-invalid={Boolean(errors.phone)}
              aria-describedby={describedBy('mp-phone', true, Boolean(errors.phone))}
              onChange={(v) => setField('phone', v)}
            />
            </Field>

            <Field
              id="mp-whatsapp"
              label={k('fields.whatsapp.label')}
              hint={k('fields.whatsapp.hint')}
              error={errors.whatsapp}
            >
              <PhoneInput
              fixedCountry="BR"
              id="mp-whatsapp"
              value={form.whatsapp}
              aria-invalid={Boolean(errors.whatsapp)}
              aria-describedby={describedBy('mp-whatsapp', true, Boolean(errors.whatsapp))}
              onChange={(v) => setField('whatsapp', v)}
            />
            </Field>
          </div>

          <Field id="mp-city" label={k('fields.city.label')} error={errors.city}>
            <input
              id="mp-city"
              type="text"
              value={form.city}
              maxLength={100}
              autoComplete="address-level2"
              placeholder={k('fields.city.placeholder')}
              aria-invalid={Boolean(errors.city)}
              aria-describedby={describedBy('mp-city', false, Boolean(errors.city))}
              onChange={(e) => setField('city', e.target.value)}
            />
          </Field>
        </section>

        <section className="mp__section">
          <h2 className="mp__section-title">{k('sections.presentation', { defaultValue: 'Présentation' })}</h2>
          <Field
            id="mp-description"
            label={k('fields.description.label')}
            hint={k('fields.description.hint')}
            error={errors.description}
          >
            <textarea
              id="mp-description"
              rows={6}
              value={form.description}
              aria-invalid={Boolean(errors.description)}
              aria-describedby={describedBy('mp-description', true, Boolean(errors.description))}
              onChange={(e) => setField('description', e.target.value)}
            />
            <p className={`mp__count${form.description.length > MAX_DESC ? ' is-over' : ''}`}>
              {k('fields.description.counter', { current: form.description.length, max: MAX_DESC })}
            </p>
          </Field>
        </section>

        <div className="mp__actions">
          <button type="submit" className="mp__btn mp__btn--primary" disabled={saving}>
            {saving ? k('saving') : k('save')}
          </button>
          {notice && (
            <p className={`mp__notice mp__notice--${notice.type}`} role={notice.type === 'error' ? 'alert' : 'status'}>
              {notice.text}
            </p>
          )}
          {meta.isComplete && (
            <Link to="/merchant" className="mp__btn mp__btn--ghost">
              {k('backToDashboard')}
            </Link>
          )}
        </div>
      </form>
    </div>
  );
}
