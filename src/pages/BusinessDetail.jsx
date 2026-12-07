import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../api';
import { formatRating, stars, storageUrl } from '../utils';
import ContactButton from '../components/ContactButton.jsx';
import FavoriteButton from '../components/FavoriteButton.jsx';
import ReviewForm from '../components/ReviewForm.jsx';
import ReviewReply from '../components/ReviewReply.jsx';
import ReportReviewButton from '../components/ReportReviewButton.jsx';

const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const DATE_LOCALES = { fr: 'fr-FR', en: 'en-US', pt: 'pt-BR' };

// Statistiques du commerçant : compte une visite (type « view »), un clic sur « Appeler » (« call »)
// ou sur « Envoyer un message » (« message ») via POST /businesses/{id}/views.
// Une visite n'est comptée qu'une fois par session et par fiche. Un échec n'a aucun effet pour le visiteur.
function track(businessId, type) {
  if (type === 'view') {
    const key = `viewed:${businessId}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch {
      /* stockage indisponible : on compte quand même */
    }
  }
  api.post(`/businesses/${businessId}/views`, { type }).catch(() => {});
}

// day_of_week : 1 = lundi … 7 = dimanche (ou 0 = dimanche si la base utilise 0 à 6)
function dayIndex(value, sundayIsZero) {
  const n = Number(value);
  if (sundayIsZero) return n === 0 ? 6 : n - 1;
  return n - 1;
}

const hhmm = (t) => (t ? String(t).slice(0, 5) : '');

export default function BusinessDetail() {
  const { t, i18n } = useTranslation();
  const { id } = useParams();
  const [business, setBusiness] = useState(null);
  const [error, setError] = useState('');
  // Identifiant de l'utilisateur connecté : sert à ne pas proposer « Signaler » sur son propre avis
  const [myId, setMyId] = useState(null);

  // Recharge la fiche sans repasser par l'écran « chargement »
  // (utilisé après l'envoi d'un avis ou d'une réponse)
  const reload = () =>
    api
      .get(`/businesses/${id}`)
      .then((res) => setBusiness(res.data))
      .catch(() => {});

  useEffect(() => {
    setBusiness(null);
    setError('');
    api
      .get(`/businesses/${id}`)
      .then((res) => setBusiness(res.data))
      .catch((e) =>
        setError(e.response?.status === 404 ? t('detail.notFound') : t('detail.loadError'))
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Compte la visite une fois la fiche chargée (statistiques du commerçant)
  useEffect(() => {
    if (business?.id) track(business.id, 'view');
  }, [business?.id]);

  // Qui est connecté ? (seulement s'il y a une session)
  useEffect(() => {
    if (!localStorage.getItem('token')) return;
    api
      .get('/me')
      .then((res) => setMyId((res.data?.user ?? res.data)?.id ?? null))
      .catch(() => {});
  }, []);

  if (error) {
    return (
      <div className="page">
        <p className="alert alert-error">{error}</p>
        <Link to="/businesses" className="btn btn-light">
          {t('detail.back')}
        </Link>
      </div>
    );
  }
  if (!business) {
    return (
      <div className="page">
        <p>{t('detail.loading')}</p>
      </div>
    );
  }

  const b = business;
  const hours = b.opening_hours || b.openingHours || [];
  const sundayIsZero = hours.some((h) => Number(h.day_of_week) === 0);
  const byDay = DAY_KEYS.map((key, i) => ({
    key,
    slots: hours
      .filter((h) => dayIndex(h.day_of_week, sundayIsZero) === i)
      .map((h) => `${hhmm(h.opens_at)}–${hhmm(h.closes_at)}`),
  }));
  const reviews = b.reviews || [];
  // L'API n'envoie que les photos validées. La photo principale va dans l'encadré du haut ;
  // la section « Photos » du bas montre les autres (galerie, puis photos jointes aux avis).
  const allPhotos = b.photos || [];
  const coverPhoto = allPhotos.find((p) => p.is_cover);
  const photos = allPhotos.filter((p) => !coverPhoto || p.id !== coverPhoto.id);
  const languages = (b.languages || []).map((l) => l.name).join(', ');
  const hasRating = b.average_rating !== null && b.average_rating !== undefined;
  const dateLocale = DATE_LOCALES[i18n.resolvedLanguage] || 'fr-FR';

  return (
    <div className="page">
      <Link to="/businesses" className="btn btn-light">
        {t('detail.back')}
      </Link>

      <section className="detail-hero">
        <div>
          <div className="eyebrow">
            {[b.category?.name, b.city].filter(Boolean).join(' · ')}
          </div>
          <h1 className="detail-title">{b.name}</h1>
          <div className="rating-line">
            {hasRating ? (
              <>
                ★ {formatRating(b.average_rating)}{' '}
                <span>({t('card.reviews', { count: b.reviews_count })})</span>
              </>
            ) : (
              <span>{t('card.noReviews')}</span>
            )}
          </div>
          {b.description && <p>{b.description}</p>}
          <div className="hero-actions">
            {b.phone && (
              <a
                href={`tel:${b.phone.replace(/\s/g, '')}`}
                className="btn btn-primary"
                onClick={() => track(b.id, 'call')}
              >
                {t('detail.call')}
              </a>
            )}
            {/* display: contents : l'enveloppe ne change pas la mise en page, elle sert seulement à compter le clic */}
            <span style={{ display: 'contents' }} onClickCapture={() => track(b.id, 'message')}>
              <ContactButton business={b} />
            </span>
            <FavoriteButton businessId={b.id} />
          </div>
        </div>

        {coverPhoto ? (
          // Photo principale dans le grand encadré, avec le pays en bas à gauche
          <div
            className="hero-photo"
            role="img"
            aria-label={t('detail.photoAlt', { name: b.name })}
            style={{
              position: 'relative',
              height: 300,
              borderRadius: 24,
              overflow: 'hidden',
              backgroundImage: `url("${storageUrl(coverPhoto.file_path)}")`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              backgroundRepeat: 'no-repeat',
              backgroundColor: 'var(--sand, #e9dccb)',
            }}
          >
            <div
              style={{
                position: 'absolute',
                left: 20,
                bottom: 20,
                padding: '10px 16px',
                borderRadius: 14,
                background: 'var(--cream, #fffdf8)',
                boxShadow: '0 6px 18px rgba(0, 0, 0, 0.18)',
                lineHeight: 1.3,
              }}
            >
              <strong style={{ display: 'block', fontSize: 18 }}>
                {b.country?.name || t('detail.fallbackCountry')}
              </strong>
              <span style={{ fontSize: 13 }}>{t('detail.artNote')}</span>
            </div>
          </div>
        ) : (
          // Pas de photo principale validée : on garde l'illustration
          <div className="hero-art short">
            <div className="art-sun" />
            <div className="art-note">
              <strong>{b.country?.name || t('detail.fallbackCountry')}</strong>
              {t('detail.artNote')}
            </div>
          </div>
        )}
      </section>

      <div className="form-grid">
        <section className="panel">
          <h3>{t('detail.contact')}</h3>
          <p>
            📍 {[b.address, b.city].filter(Boolean).join(', ')}
            {b.phone && (
              <>
                <br />☎ {b.phone}
              </>
            )}
            {b.country?.name && (
              <>
                <br />🌍 {t('detail.origin')} : {b.country.name}
              </>
            )}
            {languages && (
              <>
                <br />💬 {t('detail.languages')} : {languages}
              </>
            )}
          </p>
        </section>

        <section className="panel">
          <h3>{t('detail.hours')}</h3>
          {hours.length === 0 ? (
            <p>{t('detail.noHours')}</p>
          ) : (
            <table className="hours">
              <tbody>
                {byDay.map((d) => (
                  <tr key={d.key}>
                    <td>{t(`days.${d.key}`)}</td>
                    <td>{d.slots.length ? d.slots.join(', ') : t('detail.closed')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>

      {photos.length > 0 && (
        <section className="panel">
          <h3>{t('detail.photos')}</h3>
          <div className="photo-grid">
            {photos.map((p) => (
              <img
                key={p.id}
                src={storageUrl(p.file_path)}
                alt={t('detail.photoAlt', { name: b.name })}
              />
            ))}
          </div>
        </section>
      )}

      <section className="panel">
        <h3>{t('detail.community')}</h3>
        {reviews.length === 0 && <p>{t('detail.noReviews')}</p>}
        {reviews.map((r) => {
          // Son propre avis : pas de bouton « Signaler » (l'API répondrait 403)
          const isMine = myId !== null && String(r.user_id ?? r.user?.id) === String(myId);
          return (
            <div key={r.id} className="review">
              <div className="rating">{stars(r.rating)}</div>
              {r.comment && <p>« {r.comment} »</p>}
              <small>
                {r.user?.name || t('detail.member')}
                {r.created_at && ` · ${new Date(r.created_at).toLocaleDateString(dateLocale)}`}
              </small>

              {r.merchant_reply && (
                <div className="review-reply" style={{ marginTop: 8, paddingLeft: 12, borderLeft: '3px solid var(--gold)' }}>
                  <strong>{t('detail.ownerReply')}</strong>
                  <p>{r.merchant_reply}</p>
                </div>
              )}

              <ReviewReply review={r} ownerId={b.owner_id} onReplied={reload} />

              {/* Signaler un avis abusif (sans connexion : invite à se connecter) */}
              {!isMine && (
                <div className="review-report" style={{ marginTop: 8 }}>
                  <ReportReviewButton reviewId={r.id} className="btn btn-light" />
                </div>
              )}
            </div>
          );
        })}
      </section>

      <ReviewForm businessId={b.id} onSubmitted={reload} />
    </div>
  );
}
