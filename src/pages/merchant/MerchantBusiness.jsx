import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CircleCheck, CircleX, Clock, MapPin, Star, Store } from 'lucide-react';
import api from '../../api';
import { formatRating, storageUrl } from '../../utils';
import '../../merchant-pages.css';

const dayOf = (h) => {
  const n = Number(h.day_of_week);
  return n === 0 ? 7 : n; // 1 = lundi … 7 = dimanche
};
const hhmm = (v) => String(v || '').slice(0, 5);

// Horaires du jour : « Ouvert · 11:00 – 23:00 ». Renvoie null si l'API n'a pas envoyé les horaires.
function todayInfo(list) {
  if (!Array.isArray(list)) return null;
  if (list.length === 0) return { kind: 'none' };
  const js = new Date().getDay();
  const today = js === 0 ? 7 : js;
  const slots = list
    .filter((h) => dayOf(h) === today)
    .map((h) => ({ o: hhmm(h.opens_at), c: hhmm(h.closes_at) }))
    .sort((a, b) => a.o.localeCompare(b.o));
  if (slots.length === 0) return { kind: 'closedToday' };
  const now = new Date();
  const cur = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const open = slots.some((s) => cur >= s.o && cur < s.c);
  return { kind: open ? 'open' : 'closed', text: slots.map((s) => `${s.o} – ${s.c}`).join(', ') };
}

// Page « Mon établissement » : la fiche du commerçant, quel que soit son statut.
// Données : GET /my-businesses (toujours), puis GET /businesses/{id} si la fiche est validée
// (photos, langues, horaires, note). Catégorie et pays viennent de GET /categories et GET /countries.
export default function MerchantBusiness() {
  const { t } = useTranslation();
  const location = useLocation();
  const created = Boolean(location.state?.created);
  const photoFailed = Boolean(location.state?.photoFailed);

  const [mine, setMine] = useState(undefined); // undefined = chargement, null = aucune fiche
  const [details, setDetails] = useState(null);
  const [categories, setCategories] = useState([]);
  const [countries, setCountries] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    Promise.all([api.get('/my-businesses', { params: { per_page: 100 } }), api.get('/categories'), api.get('/countries')])
      .then(([m, c, p]) => {
        if (!alive) return;
        const list = m.data.data || [];
        setMine(list.find((b) => b.status !== 'rejected') || list[0] || null);
        setCategories(c.data);
        setCountries(p.data);
      })
      .catch(() => alive && setError(t('merchant.home.loadError')));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const approved = mine?.status === 'approved';
  useEffect(() => {
    if (!approved) return;
    api
      .get(`/businesses/${mine.id}`)
      .then((res) => setDetails(res.data))
      .catch(() => {});
  }, [approved, mine?.id]);

  if (error) {
    return (
      <div className="mf">
        <p className="mf-alert">{error}</p>
      </div>
    );
  }
  if (mine === undefined) {
    return (
      <div className="mf">
        <p>{t('merchant.dashboard.loading')}</p>
      </div>
    );
  }
  // Pas encore de commerce : on l'envoie sur le formulaire d'inscription
  if (mine === null) return <Navigate to="/merchant/new" replace />;

  const b = { ...mine, ...(details || {}) };
  const categoryName = categories.find((c) => c.id === b.category_id)?.name;
  const countryName = countries.find((c) => c.id === b.country_id)?.name;
  const languages = Array.isArray(b.languages) ? b.languages : [];
  const photos = Array.isArray(details?.photos) ? details.photos : [];
  const cover = photos.find((p) => !p.review_id) || photos[0];
  const hours = todayInfo(b.opening_hours || b.openingHours);
  const hasRating = b.average_rating !== null && b.average_rating !== undefined;
  const tags = [categoryName, countryName, ...languages.map((l) => l.name)].filter(Boolean);

  const statusIcon =
    b.status === 'approved' ? <CircleCheck size={34} /> : b.status === 'rejected' ? <CircleX size={34} /> : <Clock size={34} />;

  return (
    <div className="mf">
      <h1 className="mf-title">{t('merchant.business.title', 'Mon établissement')}</h1>
      <p className="mf-intro">{t('merchant.business.intro', 'Retrouvez ici votre fiche et son état de validation.')}</p>

      {created && (
        <p className="mf-ok">
          {t('merchant.business.created', 'Votre commerce est enregistré. Il sera visible après validation par l’équipe.')}
        </p>
      )}
      {created && photoFailed && (
        <p className="mf-note">
          {t('merchant.business.photoFailed', 'Votre photo n’a pas pu être envoyée. Vous pourrez l’ajouter une fois la fiche validée.')}
        </p>
      )}
      {created && (
        <p className="mf-note">
          {t('merchant.business.completeHint', 'Pensez à compléter votre fiche : langues parlées et horaires d’ouverture.')}{' '}
          <Link to={`/merchant/${b.id}/edit`}>{t('merchant.business.completeLink', 'Compléter ma fiche')}</Link>
        </p>
      )}

      <div className="mb-layout">
        <div>
          <section className="mf-card mb-hero">
            <div className="mb-cover">
              {cover ? <img src={storageUrl(cover.file_path)} alt={b.name} /> : <Store size={48} aria-hidden="true" />}
            </div>

            <div>
              <div className="mb-name">
                <h2>{b.name}</h2>
                <span className={`mb-badge mb-badge--${b.status}`}>{t(`merchant.status.${b.status}`)}</span>
              </div>

              {approved && (
                <p className="mb-rating">
                  <Star size={18} fill="currentColor" color="#d46a3c" aria-hidden="true" />
                  <strong>{hasRating ? formatRating(b.average_rating) : '—'}</strong>
                  <span>({b.reviews_count ?? 0})</span>
                </p>
              )}

              <p className="mb-meta">
                <MapPin size={18} aria-hidden="true" />
                <span>{[b.address, b.city].filter(Boolean).join(', ')}</span>
              </p>

              {hours && (
                <p className="mb-meta">
                  <Clock size={18} aria-hidden="true" />
                  {hours.kind === 'none' && (
                    <span>{t('merchant.business.noHours', 'Horaires non renseignés')}</span>
                  )}
                  {hours.kind === 'closedToday' && (
                    <span className="mb-closed">{t('merchant.business.closedToday', 'Fermé aujourd’hui')}</span>
                  )}
                  {(hours.kind === 'open' || hours.kind === 'closed') && (
                    <span>
                      <span className={hours.kind === 'open' ? 'mb-open' : 'mb-closed'}>
                        {hours.kind === 'open' ? t('merchant.business.open', 'Ouvert') : t('merchant.business.closed', 'Fermé')}
                      </span>{' '}
                      · {hours.text}
                    </span>
                  )}
                </p>
              )}

              {tags.length > 0 && (
                <div className="mb-tags">
                  {tags.map((tag) => (
                    <span className="mb-tag" key={tag}>
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              <Link to={`/merchant/${b.id}/edit`} className="mf-btn mf-btn--orange">
                {t('merchant.business.edit', 'Modifier ma fiche')}
              </Link>
            </div>
          </section>

          <section className="mf-card mb-desc">
            <h3>{t('merchant.business.description', 'Description')}</h3>
            <p>{b.description || t('merchant.business.noDescription', 'Aucune description pour le moment.')}</p>
          </section>
        </div>

        {/* Statut de la fiche */}
        <aside className={`mf-card mb-status mb-status--${b.status}`}>
          <h3>{t('merchant.business.statusTitle', 'Statut de votre fiche')}</h3>
          <span className="mb-status-icon">{statusIcon}</span>
          {b.status === 'approved' && (
            <>
              <p>{t('merchant.business.statusApproved', 'Votre établissement est en ligne sur la plateforme.')}</p>
              <Link to={`/businesses/${b.id}`} className="mf-btn mf-btn--primary">
                {t('merchant.business.viewPublic', 'Voir ma fiche')}
              </Link>
            </>
          )}
          {b.status === 'pending' && (
            <p>{t('merchant.business.statusPending', 'Votre fiche est en cours de validation. Elle sera visible dès son approbation.')}</p>
          )}
          {b.status === 'rejected' && (
            <>
              <p>{t('merchant.business.statusRejected', 'Votre fiche a été refusée. Vous pouvez enregistrer un nouveau commerce.')}</p>
              <Link to="/merchant/new" className="mf-btn mf-btn--primary">
                {t('merchant.business.registerAgain', 'Inscrire un commerce')}
              </Link>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
