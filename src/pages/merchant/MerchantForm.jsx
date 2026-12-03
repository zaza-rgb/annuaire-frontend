import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Camera } from 'lucide-react';
import api from '../../api';
import LocationPicker from '../../components/LocationPicker.jsx';
import '../../merchant-pages.css';

const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_PHOTO = 4 * 1024 * 1024;

// Premier message d'erreur d'une réponse 422 de Laravel
const firstError = (err) => {
  const errors = err.response?.data?.errors;
  if (!errors) return null;
  const first = Object.values(errors)[0];
  return Array.isArray(first) ? first[0] : String(first);
};

// Page « Inscrire votre commerce » : POST /businesses.
// Le serveur fixe status = pending et owner_id. Les langues et les horaires se règlent ensuite
// sur la page de modification, car POST /businesses ne les accepte pas.
// La photo est envoyée juste après la création (POST /businesses/{id}/photos) :
// elle reste « pending » et sera validée en même temps que la fiche.
export default function MerchantForm() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const fileRef = useRef(null);

  const [categories, setCategories] = useState([]);
  const [countries, setCountries] = useState([]);
  const [form, setForm] = useState({
    name: '',
    category_id: '',
    country_id: '',
    city: '',
    address: '',
    phone: '',
    description: '',
    pricing: '',
    latitude: '',
    longitude: '',
  });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);

  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState('');
  const [photoError, setPhotoError] = useState('');

  // Rempli quand la fiche est créée mais que la photo a échoué
  const [createdId, setCreatedId] = useState(null);

  // Un commerçant n'a qu'une activité : s'il en a déjà une (en attente ou validée),
  // on l'envoie sur sa page « Mon établissement ». Une fiche refusée ne compte pas.
  useEffect(() => {
    let alive = true;
    api
      .get('/my-businesses', { params: { per_page: 100 } })
      .then((res) => {
        if (!alive) return;
        const hasActive = (res.data.data || []).some((b) => b.status !== 'rejected');
        if (hasActive) navigate('/merchant/business', { replace: true });
        else setChecking(false);
      })
      .catch(() => alive && setChecking(false));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    Promise.all([api.get('/categories'), api.get('/countries')])
      .then(([c, p]) => {
        setCategories(c.data);
        setCountries(p.data);
      })
      .catch(() => setMessage(t('merchant.form.loadError')));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Libère l'aperçu de la photo quand il change ou quand la page se ferme
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview]
  );

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onPhoto = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type)) {
      setPhotoError(t('merchant.edit.photoType'));
      return;
    }
    if (file.size > MAX_PHOTO) {
      setPhotoError(t('merchant.edit.photoTooBig'));
      return;
    }
    setPhotoError('');
    setPhoto(file);
    setPreview(URL.createObjectURL(file));
  };

  const goToBusiness = () =>
    navigate('/merchant/business', { replace: true, state: { created: true } });

  const handleSubmit = async (e) => {
    e.preventDefault();
    // La fiche existe déjà (la photo a échoué) : on ne la recrée pas
    if (createdId) return;

    setErrors({});
    setMessage('');
    setLoading(true);

    // On n'envoie que ce qui est rempli ; latitude et longitude vont ensemble
    const payload = {};
    Object.entries(form).forEach(([k, v]) => {
      if (v !== '' && v !== null) payload[k] = typeof v === 'string' ? v.trim() : v;
    });
    if (payload.latitude === undefined || payload.longitude === undefined) {
      delete payload.latitude;
      delete payload.longitude;
    }

    try {
      const { data } = await api.post('/businesses', payload);

      // La fiche est créée : on envoie la photo et on affiche la vraie erreur si elle échoue
      let photoProblem = '';
      if (photo) {
        try {
          const body = new FormData();
          body.append('photo', photo);
          await api.post(`/businesses/${data.id}/photos`, body);
        } catch (err) {
          photoProblem =
            firstError(err) || err.response?.data?.message || t('merchant.form.photoSendError');
        }
      }

      if (photoProblem) {
        // On reste ici pour montrer l'erreur ; le commerçant pourra ajouter la photo ensuite
        setCreatedId(data.id);
        setMessage(`${t('merchant.form.createdPhotoFailed')} ${photoProblem}`);
        return;
      }

      goToBusiness();
    } catch (error) {
      if (error.response?.status === 422) {
        setErrors(error.response.data.errors || {});
        setMessage(t('merchant.form.error'));
      } else if (error.response?.status === 409) {
        setMessage(t('merchant.form.alreadyHasOne'));
      } else if (error.response?.status === 403) {
        setMessage(t('merchant.form.forbidden'));
      } else {
        setMessage(t('merchant.form.error'));
      }
    } finally {
      setLoading(false);
    }
  };

  const err = (field) => (errors[field] ? <p className="mf-err">{errors[field][0]}</p> : null);
  const star = <span aria-hidden="true"> *</span>;

  if (checking) {
    return (
      <div className="mf">
        <p>{t('merchant.dashboard.loading')}</p>
      </div>
    );
  }

  return (
    <div className="mf">
      <p className="mf-eyebrow">{t('merchant.form.eyebrow')}</p>
      <h1 className="mf-title">{t('merchant.form.heading', 'Inscrire votre commerce')}</h1>
      <p className="mf-intro">{t('merchant.form.intro')}</p>

      <form className="mf-card" onSubmit={handleSubmit} noValidate>
        {message && <p className="mf-alert">{message}</p>}

        <div className="mf-top">
          {/* Photo */}
          <div>
            <button type="button" className="mf-photo" onClick={() => fileRef.current?.click()}>
              {preview ? (
                <>
                  <img src={preview} alt="" />
                  <span className="mf-photo-change">{t('merchant.form.photoChange', 'Changer')}</span>
                </>
              ) : (
                <>
                  <Camera size={34} aria-hidden="true" />
                  <strong>{t('merchant.form.photoAdd', 'Ajouter une photo')}</strong>
                  <small>JPG, PNG, WEBP · 4 Mo</small>
                </>
              )}
            </button>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={onPhoto} hidden />
            {photoError && <p className="mf-err">{photoError}</p>}
            <p className="mf-hint" style={{ marginTop: 8 }}>
              {t('merchant.form.photoHint', 'Facultative. Elle sera validée par l’équipe avec votre fiche.')}
            </p>
          </div>

          {/* Informations principales */}
          <div className="mf-fields">
            <div className="mf-field mf-span2">
              <label htmlFor="name">
                {t('merchant.form.name')}
                {star}
              </label>
              <input id="name" name="name" maxLength={150} value={form.name} onChange={handleChange} />
              {err('name')}
            </div>

            <div className="mf-field">
              <label htmlFor="category_id">
                {t('merchant.form.category')}
                {star}
              </label>
              <select id="category_id" name="category_id" value={form.category_id} onChange={handleChange}>
                <option value="">{t('merchant.form.choose')}</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {err('category_id')}
            </div>

            <div className="mf-field">
              <label htmlFor="country_id">
                {t('merchant.form.country')}
                {star}
              </label>
              <select id="country_id" name="country_id" value={form.country_id} onChange={handleChange}>
                <option value="">{t('merchant.form.choose')}</option>
                {countries.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {err('country_id')}
            </div>

            <div className="mf-field">
              <label htmlFor="city">
                {t('merchant.form.city')}
                {star}
              </label>
              <input id="city" name="city" maxLength={100} value={form.city} onChange={handleChange} />
              {err('city')}
            </div>

            <div className="mf-field">
              <label htmlFor="phone">{t('merchant.form.phone')}</label>
              <input id="phone" name="phone" maxLength={20} placeholder="+55 …" value={form.phone} onChange={handleChange} />
              {err('phone')}
            </div>

            <div className="mf-field mf-span2">
              <label htmlFor="address">
                {t('merchant.form.address')}
                {star}
              </label>
              <input id="address" name="address" maxLength={255} value={form.address} onChange={handleChange} />
              {err('address')}
            </div>
          </div>
        </div>

        <div className="mf-field" style={{ marginTop: 22 }}>
          <label htmlFor="description">{t('merchant.form.description')}</label>
          <textarea id="description" name="description" rows={4} value={form.description} onChange={handleChange} />
          {err('description')}
        </div>

        <div className="mf-field">
          <label htmlFor="pricing">{t('merchant.form.pricing')}</label>
          <textarea
            id="pricing"
            name="pricing"
            rows={2}
            placeholder={t('merchant.form.pricingPlaceholder')}
            value={form.pricing}
            onChange={handleChange}
          />
          {err('pricing')}
        </div>

        <div className="mf-field">
          <span className="mf-label">{t('merchant.form.mapTitle')}</span>
          <p className="mf-hint">{t('merchant.form.mapHint')}</p>
          <LocationPicker
            latitude={form.latitude}
            longitude={form.longitude}
            onChange={(la, ln) => setForm((f) => ({ ...f, latitude: la, longitude: ln }))}
          />
          {err('latitude')}
          {err('longitude')}
        </div>

        <div className="mf-actions">
          {createdId ? (
            <button type="button" className="mf-btn mf-btn--primary" onClick={goToBusiness}>
              {t('merchant.form.continue', 'Continuer')}
            </button>
          ) : (
            <>
              <Link to="/" className="mf-btn mf-btn--light">
                {t('merchant.form.cancel', 'Annuler')}
              </Link>
              <button className="mf-btn mf-btn--primary" type="submit" disabled={loading}>
                {loading ? t('merchant.form.submitting') : t('merchant.form.submit')}
              </button>
            </>
          )}
        </div>
      </form>
    </div>
  );
}
