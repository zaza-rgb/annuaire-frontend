import { useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, CircleCheck, CircleX, Clock, Mail, Star, Store } from 'lucide-react';
import api from '../../api';
import { formatRating, storageUrl } from '../../utils';
import '../../merchant-home.css';
import './merchant-profile.css'; // style du bandeau « profil incomplet »

// Pages réellement disponibles : passe à true quand la page existe (lien « Voir tout », etc.)
const READY = { reviews: false };

// ---------- Petits outils ----------
const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');

// Nombre d'avis par mois sur les 6 derniers mois (à partir des avis validés renvoyés par GET /businesses/{id})
function monthlyCounts(reviews, lang) {
  const now = new Date();
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({
      key: `${d.getFullYear()}-${d.getMonth()}`,
      label: d.toLocaleDateString(lang, { month: 'short' }).replace('.', ''),
      count: 0,
    });
  }
  (reviews || []).forEach((r) => {
    const d = new Date(r.created_at);
    const m = months.find((x) => x.key === `${d.getFullYear()}-${d.getMonth()}`);
    if (m) m.count += 1;
  });
  return months;
}

// « il y a 2 h », « hier », etc.
function ago(iso, lang) {
  const diff = (new Date(iso).getTime() - Date.now()) / 1000;
  const abs = Math.abs(diff);
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour');
  if (abs < 2592000) return rtf.format(Math.round(diff / 86400), 'day');
  return new Date(iso).toLocaleDateString(lang);
}

function Stars({ value }) {
  const n = Math.round(Number(value) || 0);
  return (
    <span className="mh-stars" aria-label={`${n}/5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={i <= n ? 'on' : ''}>
          ★
        </span>
      ))}
    </span>
  );
}

// Courbe en SVG (aucune bibliothèque) : nombre d'avis par mois
function LineChart({ data }) {
  const W = 560;
  const H = 230;
  const L = 36;
  const R = 18;
  const T = 18;
  const B = 34;
  const max = Math.max(1, ...data.map((d) => d.count));
  const top = max <= 4 ? 4 : Math.ceil(max / 4) * 4;
  const x = (i) => L + (i * (W - L - R)) / (data.length - 1);
  const y = (v) => T + (H - T - B) * (1 - v / top);
  const pts = data.map((d, i) => [x(i), y(d.count)]);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]},${p[1]}`).join(' ');
  const area = `${line} L${x(data.length - 1)},${y(0)} L${x(0)},${y(0)} Z`;
  const ticks = [0, top / 2, top];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mh-chart" role="img">
      <defs>
        <linearGradient id="mhArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1f9d55" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#1f9d55" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {ticks.map((v) => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="mh-grid" />
          <text x={L - 8} y={y(v) + 4} textAnchor="end" className="mh-axis">
            {v}
          </text>
        </g>
      ))}
      <path d={area} fill="url(#mhArea)" />
      <path d={line} className="mh-line" fill="none" />
      {pts.map((p, i) => (
        <circle key={data[i].key} cx={p[0]} cy={p[1]} r="4.5" className="mh-dot" />
      ))}
      {data.map((d, i) => (
        <text key={d.key} x={x(i)} y={H - 10} textAnchor="middle" className="mh-axis">
          {capitalize(d.label)}
        </text>
      ))}
    </svg>
  );
}

// Tableau de bord du commerçant : un seul établissement par commerçant.
// Données : GET /me, GET /my-businesses, GET /conversations/unread-count et,
// si la fiche est validée, GET /businesses/{id} (photos et avis).
export default function MerchantDashboard() {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage || i18n.language || 'fr';
  const { unread = 0, profileComplete } = useOutletContext() || {}; // messages non lus, fournis par MerchantLayout
  const [me, setMe] = useState(null);
  const [items, setItems] = useState(null);
  const [details, setDetails] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/my-businesses', { params: { per_page: 100 } })
      .then((res) => setItems(res.data.data || []))
      .catch(() => setError(t('merchant.home.loadError')));
    api
      .get('/me')
      .then((res) => setMe(res.data.user || res.data))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Une seule activité : la fiche en attente ou validée (sinon la plus récente)
  const business = useMemo(
    () => (items || []).find((b) => b.status !== 'rejected') || (items || [])[0] || null,
    [items]
  );
  const active = business && business.status !== 'rejected';
  const approved = business?.status === 'approved';

  useEffect(() => {
    if (!approved) {
      setDetails(null);
      return;
    }
    api
      .get(`/businesses/${business.id}`)
      .then((res) => setDetails(res.data))
      .catch(() => {});
  }, [approved, business?.id]);

  // Nom : réponse de /me, sinon utilisateur mémorisé par la connexion (évite un instant sans nom)
  const storedName = (() => {
    try {
      return JSON.parse(localStorage.getItem('user') || 'null')?.name || '';
    } catch {
      return '';
    }
  })();
  const name = capitalize(me?.name || storedName);
  const reviews = details?.reviews || [];
  const months = useMemo(() => monthlyCounts(reviews, lang), [reviews, lang]);
  const cover = (details?.photos || []).find((p) => !p.review_id) || (details?.photos || [])[0];
  const hasRating = business && business.average_rating !== null && business.average_rating !== undefined;

  // Bandeau : seulement quand /me répond que le profil n'est pas complet (profile_complete === false)
  const profileIncomplete = profileComplete === false;

  if (error) {
    return (
      <div className="mh-page">
        <p className="mh-alert">{error}</p>
      </div>
    );
  }
  if (!items) {
    return (
      <div className="mh-page">
        <p>{t('merchant.dashboard.loading')}</p>
      </div>
    );
  }

  // Bouton principal de la bannière
  let cta;
  if (!active) {
    cta = { to: '/merchant/new', label: t('merchant.home.ctaRegister') };
  } else if (approved) {
    cta = { to: `/businesses/${business.id}`, label: t('merchant.home.ctaView') };
  } else {
    cta = { to: `/merchant/${business.id}/edit`, label: t('merchant.home.ctaComplete') };
  }

  const statusIcon =
    business?.status === 'approved' ? (
      <CircleCheck size={22} />
    ) : business?.status === 'rejected' ? (
      <CircleX size={22} />
    ) : (
      <Clock size={22} />
    );

  const kpis = [
    {
      tone: business?.status === 'approved' ? 'green' : business?.status === 'rejected' ? 'red' : 'orange',
      icon: statusIcon,
      value: business ? t(`merchant.status.${business.status}`) : '—',
      label: t('merchant.home.kpiStatus'),
      small: true,
    },
    { tone: 'green', icon: <Star size={22} />, value: business ? business.reviews_count ?? 0 : 0, label: t('merchant.home.kpiReviews') },
    {
      tone: 'orange',
      icon: <Star size={22} fill="currentColor" />,
      value: hasRating ? formatRating(business.average_rating) : '—',
      label: t('merchant.home.kpiRating'),
    },
    { tone: 'blue', icon: <Mail size={22} />, value: unread, label: t('merchant.home.kpiMessages') },
  ];

  const lastReviews = reviews.slice(0, 3); // GET /businesses/{id} les renvoie du plus récent au plus ancien

  return (
    <div className="mh-page">
      {/* Profil commerçant à compléter : obligatoire pour créer une fiche */}
      {profileIncomplete && (
        <aside className="mp-gate" role="status">
          <p className="mp-gate__text">
            <strong>{t('profile.merchant.banner.title', { defaultValue: 'Votre profil est incomplet' })}</strong>
            <span>
              {t('profile.merchant.banner.text', {
                defaultValue: 'Ajoutez votre type de vendeur, votre téléphone et votre ville : ils sont nécessaires pour créer votre fiche.',
              })}
            </span>
          </p>
          <Link to="/merchant/profile" className="mp-gate__cta">
            {t('profile.merchant.banner.cta', { defaultValue: 'Compléter mon profil' })}
          </Link>
        </aside>
      )}

      {/* Bannière (la barre du haut est dans MerchantLayout) */}
      <section className="mh-hero">
        {cover && (
          <div
            className="mh-hero-photo"
            style={{ backgroundImage: `url(${storageUrl(cover.file_path)})` }}
            aria-hidden="true"
          />
        )}
        <div className="mh-hero-body">
          <h2>
            {t('merchant.home.hello')} <em>{name}</em> !
          </h2>
          <p>{t('merchant.home.subtitle')}</p>
          <div className="mh-hero-actions">
            {profileIncomplete ? (
              <span className="mh-cta" style={{ opacity: 0.5, filter: 'grayscale(1)', cursor: 'not-allowed' }} aria-disabled="true">
                {!active ? <Store size={20} /> : null}
                {cta.label}
                <ArrowRight size={20} />
              </span>
            ) : (
              <Link to={cta.to} className="mh-cta">
                {!active ? <Store size={20} /> : null}
                {cta.label}
                <ArrowRight size={20} />
              </Link>
            )}
            {approved && !profileIncomplete && (
              <Link to={`/merchant/${business.id}/edit`} className="mh-cta-light">
                {t('merchant.home.ctaEdit')}
              </Link>
            )}
          </div>
        </div>
      </section>

      {business?.status === 'pending' && <p className="mh-note">{t('merchant.home.pendingNote')}</p>}
      {business?.status === 'rejected' && <p className="mh-note mh-note-bad">{t('merchant.home.rejectedNote')}</p>}

      {/* Cartes de chiffres */}
      <section className="mh-kpis">
        {kpis.map((k) => (
          <div className="mh-kpi" key={k.label}>
            <span className={`mh-kpi-icon mh-${k.tone}`}>{k.icon}</span>
            <div className={`mh-kpi-value ${k.small ? 'small' : ''}`}>{k.value}</div>
            <div className="mh-kpi-label">{k.label}</div>
          </div>
        ))}
      </section>

      <div className="mh-grid2">
        {/* Évolution des avis */}
        <section className="mh-card">
          <div className="mh-card-head">
            <h3>{t('merchant.home.chartTitle')}</h3>
            <span className="mh-pill">{t('merchant.home.chartRange')}</span>
          </div>
          {approved ? (
            <LineChart data={months} />
          ) : (
            <p className="mh-empty">{active ? t('merchant.home.lockedText') : t('merchant.home.noBusinessText')}</p>
          )}
        </section>

        {/* Derniers avis */}
        <section className="mh-card">
          <div className="mh-card-head">
            <h3>{t('merchant.home.latestTitle')}</h3>
            {READY.reviews && approved && (
              <Link to={`/merchant/${business.id}/reviews`} className="mh-link">
                {t('merchant.home.seeAll')} <ArrowRight size={16} />
              </Link>
            )}
          </div>
          {!approved && <p className="mh-empty">{active ? t('merchant.home.lockedText') : t('merchant.home.noBusinessText')}</p>}
          {approved && lastReviews.length === 0 && <p className="mh-empty">{t('merchant.home.noReviews')}</p>}
          {approved &&
            lastReviews.map((r) => (
              <article className="mh-review" key={r.id}>
                <span className="mh-avatar big">{(r.user?.name || '?').charAt(0).toUpperCase()}</span>
                <div className="mh-review-body">
                  <div className="mh-review-top">
                    <strong>{r.user?.name || t('merchant.home.anonymous')}</strong>
                    <span className="mh-muted">{ago(r.created_at, lang)}</span>
                  </div>
                  <Stars value={r.rating} />
                  {r.comment && <p>{r.comment}</p>}
                </div>
              </article>
            ))}
        </section>
      </div>
    </div>
  );
}
