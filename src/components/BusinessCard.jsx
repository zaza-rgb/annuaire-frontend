import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { formatRating, storageUrl } from '../utils';
import FavoriteButton from './FavoriteButton.jsx';

const PHOTO_STYLES = ['photo-food', 'photo-style', 'photo-market', 'photo-craft', 'photo-cafe'];

export default function BusinessCard({ business: b, categoryName }) {
  const { t } = useTranslation();
  const photoClass = PHOTO_STYLES[b.id % PHOTO_STYLES.length];
  const hasRating = b.average_rating !== null && b.average_rating !== undefined;

  // Couverture : photo principale validée de la fiche (champ cover_path envoyé par l'API).
  // Sans photo, on garde le dégradé de couleur.
  const cover = b.cover_path ? storageUrl(b.cover_path) : null;
  const coverStyle = cover
    ? {
        // un léger voile sombre en bas garde le nom de la catégorie lisible sur la photo
        backgroundImage: `linear-gradient(to top, rgba(0, 0, 0, 0.5), rgba(0, 0, 0, 0) 55%), url("${cover}")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
      }
    : undefined;

  return (
    <article className="business-card">
      <div className={`photo ${photoClass}`} style={coverStyle}>
        <span>{(categoryName || t('card.business')).toUpperCase()}</span>
        <FavoriteButton businessId={b.id} className="fav-card-heart" />
      </div>
      <div className="card-body">
        <div className="card-top">
          <h3>{b.name}</h3>
          {hasRating && <span className="rating">★ {formatRating(b.average_rating)}</span>}
        </div>
        <div className="meta">
          {[categoryName, b.city].filter(Boolean).join(' · ')}
          {b.distance_km !== undefined && b.distance_km !== null && (
            <> · {t('card.distance', { km: formatRating(b.distance_km) })}</>
          )}
        </div>
        <div className="card-foot">
          <span>
            {b.reviews_count > 0
              ? t('card.reviews', { count: b.reviews_count })
              : t('card.noReviews')}
          </span>
          <Link to={`/businesses/${b.id}`} className="btn btn-light card-link">
            {t('card.discover')} ↗
          </Link>
        </div>
      </div>
    </article>
  );
}
