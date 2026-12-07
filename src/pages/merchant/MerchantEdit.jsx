import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../../api';
import { storageUrl } from '../../utils';
import '../../merchant.css';
import '../../merchant-edit.css';

// Page vers laquelle on revient après l'enregistrement : le tableau de bord commerçant.
// (La route /merchant/:id n'existe pas dans App.jsx, seulement /merchant, /merchant/new,
// /merchant/:id/edit, /merchant/gallery et /merchant/business.)
const BUSINESS_PAGE = () => '/merchant';

const DAYS = [1, 2, 3, 4, 5, 6, 7]; // 1 = lundi … 7 = dimanche (comme l'API)
const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_PHOTO = 4 * 1024 * 1024;

const hhmm = (v) => (v ? String(v).slice(0, 5) : '');
const emptyHours = () => Object.fromEntries(DAYS.map((d) => [d, []]));
const asList = (data) => (Array.isArray(data) ? data : data?.data || []);

function hoursFromList(list) {
  const out = emptyHours();
  (list || []).forEach((h) => {
    const n = Number(h.day_of_week);
    const d = n === 0 ? 7 : n;
    if (out[d]) out[d].push({ opens_at: hhmm(h.opens_at), closes_at: hhmm(h.closes_at) });
  });
  return out;
}

// Premier message d'erreur d'une réponse 422 de Laravel
function firstError(err) {
  const errors = err.response?.data?.errors;
  if (!errors) return null;
  const first = Object.values(errors)[0];
  return Array.isArray(first) ? first[0] : String(first);
}

// Message le plus précis d'une erreur d'API (422 détaillé, sinon message du serveur)
const apiError = (err) => firstError(err) || err.response?.data?.message || null;

// Badge d'état posé sur la photo principale quand elle n'est pas encore validée
const badgeStyle = { position: 'absolute', top: 8, left: 8 };

// Page « Modifier mon établissement ».
// La fiche et ses photos (tous statuts) viennent de GET /my-businesses.
// Une seule photo se gère ici : la photo principale (celle des cartes d'Explorer).
// Les photos de galerie se gèrent sur la page « Galerie photos » ; ici on ne voit que les validées.
export default function MerchantEdit() {
  const { t } = useTranslation();
  const params = useParams();
  // Accepte les noms de paramètre courants selon la route, sinon prend le premier paramètre
  const id = params.id ?? params.businessId ?? params.businessID ?? Object.values(params)[0];
  const location = useLocation();
  const navigate = useNavigate();
  const fileRef = useRef(null);
  const justCreated = Boolean(location.state?.created);

  const [business, setBusiness] = useState(null);
  const [error, setError] = useState('');
  const [countries, setCountries] = useState([]);
  const [categories, setCategories] = useState([]);
  const [languages, setLanguages] = useState([]);

  const [info, setInfo] = useState({
    name: '',
    category_id: '',
    country_id: '',
    city: '',
    address: '',
    description: '',
    pricing: '',
    phone: '',
  });
  const [languageIds, setLanguageIds] = useState([]);
  const [infoState, setInfoState] = useState({ busy: false, ok: '', err: '' });

  const [hours, setHours] = useState(emptyHours());
  const [hoursState, setHoursState] = useState({ busy: false, ok: '', err: '' });

  const [photoState, setPhotoState] = useState({ busy: false, ok: '', err: '' });

  useEffect(() => {
    let alive = true;
    Promise.all([
      api.get('/my-businesses', { params: { per_page: 100 } }),
      api.get('/countries'),
      api.get('/languages'),
      api.get('/categories'),
    ])
      .then(([mine, c, l, cat]) => {
        if (!alive) return;
        const list = mine.data?.data || [];
        const b = list.find((x) => String(x.id) === String(id));
        if (!b) {
          // Diagnostic : ouvre la Console du navigateur pour voir ce message
          console.warn('Fiche introuvable', { idUrl: id, params, idsApi: list.map((x) => x.id) });
          setError(t('merchant.edit.notFound'));
          return;
        }
        setBusiness(b);
        setCountries(asList(c.data));
        setLanguages(asList(l.data));
        setCategories(asList(cat.data));
        setInfo({
          name: b.name || '',
          category_id: b.category_id || '',
          country_id: b.country_id || '',
          city: b.city || '',
          address: b.address || '',
          description: b.description || '',
          pricing: b.pricing || '',
          phone: b.phone || '',
        });
        setLanguageIds((b.languages || []).map((x) => x.id));
        setHours(hoursFromList(b.opening_hours || b.openingHours));
      })
      .catch((e) => {
        if (alive) setError(e.response?.status === 403 ? t('merchant.edit.forbidden') : t('merchant.edit.loadError'));
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Recharge la fiche (photos et statuts) sans toucher au formulaire en cours de saisie
  const refreshBusiness = () =>
    api
      .get('/my-businesses', { params: { per_page: 100 } })
      .then((res) => {
        const b = (res.data?.data || []).find((x) => String(x.id) === String(id));
        if (b) setBusiness(b);
      })
      .catch(() => {});

  // ---------- Informations et langues (PUT /businesses/{id}) ----------
  const saveInfo = async (e) => {
    e.preventDefault();
    setInfoState({ busy: true, ok: '', err: '' });
    const payload = {
      name: info.name,
      city: info.city,
      address: info.address,
      description: info.description,
      pricing: info.pricing,
      phone: info.phone,
      language_ids: languageIds,
    };
    if (info.category_id) payload.category_id = Number(info.category_id);
    if (info.country_id) payload.country_id = Number(info.country_id);

    try {
      await api.put(`/businesses/${id}`, payload);
      // Retour à la page de détail de l'établissement
      navigate(BUSINESS_PAGE(id), { state: { updated: true } });
    } catch (err) {
      const msg = err.response?.status === 422 ? firstError(err) : null;
      setInfoState({ busy: false, ok: '', err: msg || t('merchant.edit.saveError') });
      // le message d'erreur est en bas du formulaire : on le montre
      requestAnimationFrame(() =>
        document.getElementById('me-info-msg')?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
      );
    }
  };

  const toggleLanguage = (langId) =>
    setLanguageIds((ids) => (ids.includes(langId) ? ids.filter((x) => x !== langId) : [...ids, langId]));

  const set = (field) => (e) => setInfo({ ...info, [field]: e.target.value });

  // ---------- Horaires (PUT /businesses/{id}/opening-hours) ----------
  const addSlot = (d) =>
    setHours((h) => ({ ...h, [d]: [...h[d], { opens_at: '09:00', closes_at: '18:00' }] }));
  const removeSlot = (d, k) => setHours((h) => ({ ...h, [d]: h[d].filter((_, i) => i !== k) }));
  const editSlot = (d, k, field, value) =>
    setHours((h) => ({ ...h, [d]: h[d].map((s, i) => (i === k ? { ...s, [field]: value } : s)) }));

  const hoursProblem = () => {
    for (const d of DAYS) {
      const slots = hours[d];
      for (const s of slots) {
        if (!s.opens_at || !s.closes_at) return t('merchant.edit.hoursIncomplete');
        if (s.opens_at >= s.closes_at) return t('merchant.edit.hoursOrder');
      }
      const sorted = [...slots].sort((a, b) => a.opens_at.localeCompare(b.opens_at));
      for (let k = 1; k < sorted.length; k++) {
        if (sorted[k].opens_at < sorted[k - 1].closes_at) return t('merchant.edit.hoursOverlap');
      }
    }
    return '';
  };

  const saveHours = async () => {
    const problem = hoursProblem();
    if (problem) {
      setHoursState({ busy: false, ok: '', err: problem });
      return;
    }
    setHoursState({ busy: true, ok: '', err: '' });

    const list = DAYS.flatMap((d) => hours[d].map((s) => ({ day_of_week: d, ...s })));
    try {
      const { data } = await api.put(`/businesses/${id}/opening-hours`, { hours: list });
      setHours(hoursFromList(data));
      setHoursState({ busy: false, ok: t('merchant.edit.hoursSaved'), err: '' });
    } catch (err) {
      const msg = err.response?.status === 422 ? firstError(err) : null;
      setHoursState({ busy: false, ok: '', err: msg || t('merchant.edit.saveError') });
    }
  };

  // ---------- Photo principale (POST /businesses/{id}/photos, type=cover, multipart) ----------
  const onPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // permet de renvoyer le même fichier
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type)) {
      setPhotoState({ busy: false, ok: '', err: t('merchant.edit.photoType') });
      return;
    }
    if (file.size > MAX_PHOTO) {
      setPhotoState({ busy: false, ok: '', err: t('merchant.edit.photoTooBig') });
      return;
    }

    setPhotoState({ busy: true, ok: '', err: '' });
    const body = new FormData();
    body.append('photo', file);
    body.append('type', 'cover');
    try {
      await api.post(`/businesses/${id}/photos`, body);
      setPhotoState({ busy: false, ok: t('merchant.edit.uploaded'), err: '' });
      refreshBusiness(); // la nouvelle photo apparaît avec son badge « En attente »
    } catch (err) {
      setPhotoState({ busy: false, ok: '', err: apiError(err) || t('merchant.edit.photoError') });
    }
  };

  if (error) {
    return (
      <div className="me-page">
        <p className="alert alert-error">{error}</p>
        <Link to="/merchant" className="me-btn me-btn-light">
          {t('merchant.edit.back')}
        </Link>
      </div>
    );
  }
  if (!business) {
    return (
      <div className="me-page">
        <p>{t('merchant.dashboard.loading')}</p>
      </div>
    );
  }

  // Seule une fiche refusée bloque l'envoi de photos
  const canAddPhoto = business.status !== 'rejected';
  const photos = business.photos || [];

  // Photo principale : celle qui est validée (affichée aux visiteurs). Si aucune n'est validée,
  // on montre la dernière envoyée. Une nouvelle photo en attente ne remplace l'ancienne qu'après validation.
  const covers = photos.filter((p) => p.is_cover).sort((a, b) => a.id - b.id);
  const latestCover = covers[covers.length - 1];
  const approvedCover = [...covers].reverse().find((p) => p.status === 'approved');
  const shownCover = approvedCover || latestCover;
  const cover = shownCover?.file_path ? storageUrl(shownCover.file_path) : null;
  // Nouvelle photo envoyée en remplacement (en attente ou refusée) pendant que l'ancienne reste affichée
  const replacement = approvedCover && latestCover && latestCover.id !== approvedCover.id ? latestCover : null;

  // Aperçu de la galerie : seulement les photos validées (la gestion se fait sur « Galerie photos »)
  const gallery = photos.filter((p) => !p.is_cover && p.status === 'approved');

  const badgeLabel = (status) =>
    status === 'rejected'
      ? t('merchant.edit.photoRejectedBadge', 'Refusée')
      : t('merchant.edit.photoPending', 'En attente');

  const Msg = ({ s, id: msgId }) => (
    <div id={msgId}>
      {s.ok && <p className="me-ok">{s.ok}</p>}
      {s.err && <p className="me-error">{s.err}</p>}
    </div>
  );

  return (
    <div className="me-page">
      <h1 className="me-title">{t('editPage.title')}</h1>

      {justCreated && <p className="me-ok">{t('merchant.edit.created')}</p>}

      <div className="me-layout">
      {/* Fiche : photo + champs principaux, comme sur la maquette */}
      <form className="me-card me-main" onSubmit={saveInfo}>
        <div className="me-top">
          <div className="me-photos">
            {/* Un seul champ photo sur cette page : la photo principale (couverture des cartes d'Explorer) */}
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={onPhoto}
              disabled={photoState.busy}
              hidden
            />

            {cover && (
              <div className="me-thumb" style={{ position: 'relative' }}>
                <img src={cover} alt={business.name} />
                {shownCover.status !== 'approved' && (
                  <span className={`me-badge me-badge--${shownCover.status}`} style={badgeStyle}>
                    {badgeLabel(shownCover.status)}
                  </span>
                )}
              </div>
            )}

            {!canAddPhoto ? (
              <button
                type="button"
                className="me-upload is-locked"
                aria-disabled="true"
                onClick={() => setPhotoState({ busy: false, ok: '', err: t('editPage.photoRejected') })}
              >
                <strong>{t('editPage.addPhoto')}</strong>
                <small>{t('editPage.photoRejected')}</small>
              </button>
            ) : cover ? (
              <button
                type="button"
                className="me-add"
                onClick={() => fileRef.current?.click()}
                disabled={photoState.busy}
              >
                {photoState.busy ? t('merchant.edit.uploading') : t('merchant.edit.changePhoto', 'Changer la photo')}
              </button>
            ) : (
              <button
                type="button"
                className={`me-upload ${photoState.busy ? 'is-disabled' : ''}`}
                onClick={() => fileRef.current?.click()}
                disabled={photoState.busy}
              >
                <span className="me-upload-icon" aria-hidden="true">
                  +
                </span>
                <strong>{photoState.busy ? t('merchant.edit.uploading') : t('editPage.addPhoto')}</strong>
                <small>{t('editPage.photoFormats')}</small>
              </button>
            )}

            {replacement && (
              <p className="me-muted">
                {replacement.status === 'pending'
                  ? t(
                      'merchant.edit.coverPending',
                      'Votre nouvelle photo est en attente de validation. L’ancienne reste affichée en attendant.',
                    )
                  : t('merchant.edit.coverRejected', 'Votre nouvelle photo a été refusée. L’ancienne reste affichée.')}
              </p>
            )}
          </div>

          <div className="me-fields">
            <div className="me-field">
              <label htmlFor="name">{t('editPage.name')}</label>
              <input id="name" required maxLength={150} value={info.name} onChange={set('name')} />
            </div>
            <div className="me-field">
              <label htmlFor="category_id">{t('editPage.category')}</label>
              <select id="category_id" required value={info.category_id} onChange={set('category_id')}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="me-field">
              <label htmlFor="country_id">{t('merchant.form.country')}</label>
              <select id="country_id" value={info.country_id} onChange={set('country_id')}>
                {countries.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="me-field">
              <label htmlFor="city">{t('editPage.city')}</label>
              <input id="city" required maxLength={100} value={info.city} onChange={set('city')} />
            </div>
            <div className="me-field me-span">
              <label htmlFor="address">{t('editPage.address')}</label>
              <input id="address" required maxLength={255} value={info.address} onChange={set('address')} />
            </div>
          </div>
        </div>

        <Msg s={photoState} />

        {/* Vue d'ensemble : photos validées de la galerie (lecture seule). L'ajout se fait sur « Galerie photos ». */}
        <div className="me-field">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <label>{t('merchant.edit.galleryTitle', 'Photos de la galerie')}</label>
            <Link to="/merchant/gallery" className="me-add">
              {t('merchant.edit.manageGallery', 'Gérer la galerie')}
            </Link>
          </div>
          {gallery.length > 0 ? (
            <ul className="me-gallery">
              {gallery.map((p) => (
                <li key={p.id} className="me-gallery-item">
                  <img src={storageUrl(p.file_path)} alt="" loading="lazy" />
                </li>
              ))}
            </ul>
          ) : (
            <p className="me-muted">
              {t('merchant.edit.galleryEmpty', 'Aucune photo validée dans la galerie pour l’instant.')}
            </p>
          )}
        </div>

        <div className="me-field">
          <label htmlFor="description">{t('merchant.form.description')}</label>
          <textarea id="description" rows={5} value={info.description} onChange={set('description')} />
        </div>

        <div className="me-cols">
          <div className="me-field">
            <label htmlFor="pricing">{t('merchant.form.pricing')}</label>
            <textarea
              id="pricing"
              rows={3}
              placeholder={t('merchant.form.pricingPlaceholder')}
              value={info.pricing}
              onChange={set('pricing')}
            />
          </div>
          <div className="me-field">
            <label htmlFor="phone">{t('merchant.form.phone')}</label>
            <input id="phone" maxLength={20} placeholder="+55 …" value={info.phone} onChange={set('phone')} />
          </div>
        </div>

        <fieldset className="me-langs">
          <legend>{t('merchant.edit.languagesTitle')}</legend>
          {languages.map((l) => (
            <label key={l.id} className="me-check">
              <input type="checkbox" checked={languageIds.includes(l.id)} onChange={() => toggleLanguage(l.id)} />
              {l.name}
            </label>
          ))}
        </fieldset>

        <Msg s={infoState} id="me-info-msg" />

        <div className="me-actions">
          <Link to={BUSINESS_PAGE(id)} className="me-btn me-btn-light">
            {t('editPage.cancel')}
          </Link>
          <button type="submit" className="me-btn me-btn-primary" disabled={infoState.busy}>
            {infoState.busy ? t('merchant.edit.saving') : t('merchant.edit.save')}
          </button>
        </div>
      </form>

      {/* Horaires : carte à droite de la fiche */}
      <aside className="me-card me-hours">
        <h2 className="me-h2">{t('merchant.edit.hoursTitle')}</h2>
        <p className="me-muted">{t('merchant.edit.hoursHint')}</p>

        <ul className="me-days">
          {DAYS.map((d, i) => (
            <li className={`me-day ${hours[d].length ? 'is-open' : 'is-closed'}`} key={d}>
              <div className="me-day-head">
                <span className="me-day-name">{t(`days.${DAY_KEYS[i]}`)}</span>
                {hours[d].length === 0 && <span className="me-pill">{t('merchant.edit.closed')}</span>}
                <button type="button" className="me-add" onClick={() => addSlot(d)}>
                  + {t('merchant.edit.addSlot')}
                </button>
              </div>
              {hours[d].map((s, k) => (
                <div className="me-slot" key={k}>
                  <input
                    type="time"
                    aria-label={t('merchant.edit.opens')}
                    value={s.opens_at}
                    onChange={(e) => editSlot(d, k, 'opens_at', e.target.value)}
                  />
                  <span>–</span>
                  <input
                    type="time"
                    aria-label={t('merchant.edit.closes')}
                    value={s.closes_at}
                    onChange={(e) => editSlot(d, k, 'closes_at', e.target.value)}
                  />
                  <button
                    type="button"
                    className="me-x"
                    aria-label={t('merchant.edit.removeSlot')}
                    title={t('merchant.edit.removeSlot')}
                    onClick={() => removeSlot(d, k)}
                  >
                    ×
                  </button>
                </div>
              ))}
            </li>
          ))}
        </ul>

        <Msg s={hoursState} />
        <button
          type="button"
          className="me-btn me-btn-primary me-btn-block"
          onClick={saveHours}
          disabled={hoursState.busy}
        >
          {hoursState.busy ? t('merchant.edit.saving') : t('merchant.edit.saveHours')}
        </button>
      </aside>
      </div>
    </div>
  );
}
