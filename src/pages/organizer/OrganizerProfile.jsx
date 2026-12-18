import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useOutletContext } from 'react-router-dom';
import api from '../../api';
import PhoneInput from '../../components/PhoneInput';
import './organizer-profile.css';

const FIELDS = ['organization_name', 'organizer_type', 'phone', 'whatsapp', 'city', 'description'];
const REQUIRED = ['organization_name', 'organizer_type', 'phone', 'city', 'description'];
// Socle v4 : « institution » remplace « church_or_community » (les anciens profils ont été convertis par migration)
const TYPES = ['individual', 'association', 'business', 'institution'];

const PHONE_RE = /^\+[1-9]\d{6,14}$/; // tous les pays (format international)
const MAX_DESC = 1000;
const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const LOGO_MIME = ['image/jpeg', 'image/png', 'image/webp'];

const EMPTY = {
  organization_name: '',
  organizer_type: '',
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
    <div className={`op__field${error ? ' has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && (
        <p className="op__hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      {error && (
        <p className="op__error" id={`${id}-error`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export default function OrganizerProfile() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const outlet = useOutletContext(); // { refreshUser } fourni par OrganizerLayout
  const k = (key, opts) => t(`profile.organizer.${key}`, opts);

  const [state, setState] = useState('loading'); // loading | ready | error
  const [form, setForm] = useState(EMPTY);
  const [meta, setMeta] = useState({ isComplete: false, missing: [], logoUrl: null });
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null); // { type: 'success' | 'error', text }
  const fileRef = useRef(null);

  const applyProfile = useCallback((raw) => {
    const p = raw?.data ?? raw ?? {};
    const values = Object.fromEntries(FIELDS.map((f) => [f, p[f] ?? '']));
    // Profil pas encore migré : l'ancien type est montré comme « institution »
    if (values.organizer_type === 'church_or_community') values.organizer_type = 'institution';
    setForm(values);
    setMeta({
      isComplete: Boolean(p.is_complete),
      missing: Array.isArray(p.missing) ? p.missing : [],
      logoUrl: p.logo_url ?? null,
    });
  }, []);

  const load = useCallback(async () => {
    setState('loading');
    try {
      const { data } = await api.get('/organizer/profile');
      applyProfile(data);
      setState('ready');
    } catch {
      setState('error');
    }
  }, [applyProfile]);

  useEffect(() => {
    load();
  }, [load]);

  // Libère l'aperçu local du logo quand il change ou quand la page se ferme.
  useEffect(
    () => () => {
      if (logoPreview) URL.revokeObjectURL(logoPreview);
    },
    [logoPreview]
  );

  const setField = (name, value) => {
    setForm((f) => ({ ...f, [name]: value }));
    setErrors((e) => (e[name] ? { ...e, [name]: undefined } : e));
    setNotice(null);
  };

  const onLogo = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!LOGO_MIME.includes(file.type)) {
      setErrors((x) => ({ ...x, logo: k('errors.logoType') }));
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setErrors((x) => ({ ...x, logo: k('errors.logoSize') }));
      return;
    }
    setErrors((x) => ({ ...x, logo: undefined }));
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
    setRemoveLogo(false);
    setNotice(null);
  };

  const onRemoveLogo = () => {
    setLogoFile(null);
    setLogoPreview(null);
    setRemoveLogo(true);
    setErrors((x) => ({ ...x, logo: undefined }));
    setNotice(null);
  };

  const validate = () => {
    const found = {};
    REQUIRED.forEach((name) => {
      if (!String(form[name] ?? '').trim()) found[name] = k('errors.required');
    });
    if (form.phone.trim() && !PHONE_RE.test(cleanPhone(form.phone))) found.phone = k('errors.phone');
    if (form.whatsapp.trim() && !PHONE_RE.test(cleanPhone(form.whatsapp))) found.whatsapp = k('errors.phone');
    if (form.description.length > MAX_DESC) found.description = k('errors.tooLong');
    return found;
  };

  const focusFirst = (found) => {
    const first = FIELDS.find((f) => found[f]);
    if (first) document.getElementById(`op-${first}`)?.focus();
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    const found = validate();
    if (Object.keys(found).length) {
      setErrors((prev) => ({ ...found, logo: prev.logo }));
      setNotice({ type: 'error', text: k('errors.fixFields') });
      focusFirst(found);
      return;
    }

    // multipart/form-data : le front envoie un POST avec _method=PUT (section 61 de l'API).
    const fd = new FormData();
    fd.append('_method', 'PUT');
    FIELDS.forEach((name) => {
      const value = name === 'phone' || name === 'whatsapp' ? cleanPhone(form[name]) : form[name].trim();
      fd.append(name, value);
    });
    if (logoFile) fd.append('logo', logoFile);
    else if (removeLogo) fd.append('remove_logo', '1');

    const wasComplete = meta.isComplete;
    setSaving(true);
    setNotice(null);
    try {
      await api.post('/organizer/profile', fd);
      // On relit le profil : l'état affiché vient toujours du serveur (is_complete, missing, logo_url).
      const { data } = await api.get('/organizer/profile');
      applyProfile(data);
      setLogoFile(null);
      setLogoPreview(null);
      setRemoveLogo(false);
      setErrors({});
      setNotice({ type: 'success', text: k('saved') });

      // Le layout relit /me : le menu se débloque. Un compte validé dont le profil vient d'être complété
      // va ensuite au tableau de bord (un profil déjà complet reste sur la page).
      const me = await outlet?.refreshUser?.();
      if (!wasComplete && me?.status === 'active' && me?.profile_complete) {
        navigate('/organizer', { replace: true });
      }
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
      <div className="op op--state" role="status">
        {k('loading')}
      </div>
    );
  }

  if (state === 'error') {
    return (
      <div className="op op--state">
        <p>{k('errors.load')}</p>
        <button type="button" className="op__btn op__btn--ghost" onClick={load}>
          {k('retry')}
        </button>
      </div>
    );
  }

  const total = REQUIRED.length;
  const done = Math.max(0, total - meta.missing.length);
  const shownLogo = logoPreview ?? (removeLogo ? null : meta.logoUrl);
  const initial = (form.organization_name || '?').trim().charAt(0).toUpperCase();

  return (
    <div className="op">
      <header className="op__head">
        <h1>{k('title')}</h1>
        <p>{k('intro')}</p>
      </header>

      <section className={`op__status${meta.isComplete ? ' is-complete' : ''}`} role="status">
        <div className="op__status-line">
          <strong>{meta.isComplete ? k('status.complete') : k('status.incomplete')}</strong>
          <span className="op__status-count">
            {k('status.progress', {
              done: meta.isComplete ? total : done,
              total,
              defaultValue: '{{done}} sur {{total}} champs obligatoires remplis',
            })}
          </span>
        </div>
        <div className="op__bar" aria-hidden="true">
          <span style={{ width: `${((meta.isComplete ? total : done) / total) * 100}%` }} />
        </div>
        {!meta.isComplete && meta.missing.length > 0 && (
          <p className="op__status-missing">
            {k('status.missingIntro')}{' '}
            {meta.missing.map((m) => t(`profile.organizer.missing.${m}`, { defaultValue: m })).join(', ')}.
          </p>
        )}
      </section>

      <form className="op__form" onSubmit={onSubmit} noValidate>
        <section className="op__section">
          <h2 className="op__section-title">{k('sections.identity', { defaultValue: 'Votre organisation' })}</h2>
        <Field
          id="op-organization_name"
          label={k('fields.organization_name.label')}
          hint={k('fields.organization_name.hint')}
          error={errors.organization_name}
        >
          <input
            id="op-organization_name"
            type="text"
            value={form.organization_name}
            maxLength={150}
            autoComplete="organization"
            placeholder={k('fields.organization_name.placeholder')}
            aria-invalid={Boolean(errors.organization_name)}
            aria-describedby={describedBy(
              'op-organization_name',
              true,
              Boolean(errors.organization_name)
            )}
            onChange={(e) => setField('organization_name', e.target.value)}
          />
        </Field>

        <fieldset className={`op__types${errors.organizer_type ? ' has-error' : ''}`}>
          <legend>{k('fields.organizer_type.label')}</legend>
          <div className="op__type-grid">
            {TYPES.map((type, i) => (
              <label key={type} className={`op__type${form.organizer_type === type ? ' is-selected' : ''}`}>
                <input
                  id={i === 0 ? 'op-organizer_type' : undefined}
                  type="radio"
                  name="organizer_type"
                  value={type}
                  checked={form.organizer_type === type}
                  onChange={() => setField('organizer_type', type)}
                />
                <span className="op__type-name">{k(`fields.organizer_type.options.${type}`)}</span>
              </label>
            ))}
          </div>
          {errors.organizer_type && (
            <p className="op__error" role="alert">
              {errors.organizer_type}
            </p>
          )}
        </fieldset>

        </section>

        <section className="op__section">
          <h2 className="op__section-title">{k('sections.contact', { defaultValue: 'Contact' })}</h2>
        <div className="op__row">
          <Field
            id="op-phone"
            label={k('fields.phone.label')}
            hint={k('fields.phone.hint')}
            error={errors.phone}
          >
            <PhoneInput
              id="op-phone"
              value={form.phone}
              aria-invalid={Boolean(errors.phone)}
              aria-describedby={describedBy('op-phone', true, Boolean(errors.phone))}
              onChange={(v) => setField('phone', v)}
            />
          </Field>

          <Field
            id="op-whatsapp"
            label={k('fields.whatsapp.label')}
            hint={k('fields.whatsapp.hint')}
            error={errors.whatsapp}
          >
            <PhoneInput
              id="op-whatsapp"
              value={form.whatsapp}
              aria-invalid={Boolean(errors.whatsapp)}
              aria-describedby={describedBy('op-whatsapp', true, Boolean(errors.whatsapp))}
              onChange={(v) => setField('whatsapp', v)}
            />
          </Field>
        </div>

        <Field id="op-city" label={k('fields.city.label')} error={errors.city}>
          <input
            id="op-city"
            type="text"
            value={form.city}
            maxLength={100}
            autoComplete="address-level2"
            placeholder={k('fields.city.placeholder')}
            aria-invalid={Boolean(errors.city)}
            aria-describedby={describedBy('op-city', false, Boolean(errors.city))}
            onChange={(e) => setField('city', e.target.value)}
          />
        </Field>

        </section>

        <section className="op__section">
          <h2 className="op__section-title">{k('sections.presentation', { defaultValue: 'Présentation' })}</h2>
        <Field
          id="op-description"
          label={k('fields.description.label')}
          hint={k('fields.description.hint')}
          error={errors.description}
        >
          <textarea
            id="op-description"
            rows={6}
            value={form.description}
            aria-invalid={Boolean(errors.description)}
            aria-describedby={describedBy('op-description', true, Boolean(errors.description))}
            onChange={(e) => setField('description', e.target.value)}
          />
          <p className={`op__count${form.description.length > MAX_DESC ? ' is-over' : ''}`}>
            {k('fields.description.counter', { current: form.description.length, max: MAX_DESC })}
          </p>
        </Field>

        <div className={`op__logo${errors.logo ? ' has-error' : ''}`}>
          <div className="op__logo-preview" aria-hidden="true">
            {shownLogo ? <img src={shownLogo} alt="" /> : <span>{initial}</span>}
          </div>
          <div className="op__logo-body">
            <p className="op__logo-title">{k('fields.logo.label')}</p>
            <p className="op__hint">{k('fields.logo.hint')}</p>
            <div className="op__logo-actions">
              <input
                ref={fileRef}
                id="op-logo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="op__file"
                onChange={onLogo}
              />
              <button type="button" className="op__btn op__btn--ghost" onClick={() => fileRef.current?.click()}>
                {shownLogo ? k('fields.logo.change') : k('fields.logo.choose')}
              </button>
              {shownLogo && (
                <button type="button" className="op__btn op__btn--link" onClick={onRemoveLogo}>
                  {k('fields.logo.remove')}
                </button>
              )}
            </div>
            {errors.logo && (
              <p className="op__error" role="alert">
                {errors.logo}
              </p>
            )}
          </div>
        </div>

        </section>

        <div className="op__actions">
          <button type="submit" className="op__btn op__btn--primary" disabled={saving}>
            {saving ? k('saving') : k('save')}
          </button>
          {notice && (
            <p className={`op__notice op__notice--${notice.type}`} role={notice.type === 'error' ? 'alert' : 'status'}>
              {notice.text}
            </p>
          )}
        </div>
      </form>
    </div>
  );
}
