import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Eye, Mail, Phone, Star } from 'lucide-react';
import api from '../../api';
import '../../merchant.css';
import '../../merchant-edit.css';
import './MerchantStats.css';

const PERIODS = ['7d', 'month', '6m', '12m'];
const PERIOD_KEYS = { '7d': 'period7d', month: 'periodMonth', '6m': 'period6m', '12m': 'period12m' };
const SLICES = [
  { key: 'calls', color: '#f26a21' },
  { key: 'conversations', color: '#1d4a31' },
  { key: 'favorites', color: '#f5a623' },
  { key: 'reviews', color: '#8cc9a1' },
];

// Évolution en % par rapport à la période précédente (rien à comparer si elle était à zéro)
function percentTrend(value, previous) {
  if (!previous) return null;
  const pct = Math.round(((value - previous) / previous) * 100);
  return { dir: pct > 0 ? 'up' : pct < 0 ? 'down' : 'flat', text: `${Math.abs(pct)} %` };
}

// Évolution de la note en points
function ratingTrend(value, previous) {
  if (value === null || previous === null || previous === undefined) return null;
  const delta = Math.round((value - previous) * 10) / 10;
  return { dir: delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat', text: Math.abs(delta).toFixed(1) };
}

const bucketDate = (key, granularity) =>
  new Date(granularity === 'month' ? `${key}-01T00:00:00` : `${key}T00:00:00`);

// Courbe d'activité en SVG (aucune bibliothèque) : visites (aire verte) et consultations (ligne orange)
function ActivityChart({ series, granularity, lang, labels }) {
  const [hover, setHover] = useState(null);
  const W = 640;
  const H = 270;
  const L = 40;
  const R = 16;
  const T = 16;
  const B = 34;
  const n = series.length;
  const max = Math.max(0, ...series.flatMap((s) => [s.views, s.contacts]));
  const top = max <= 4 ? 4 : Math.ceil(max / 4) * 4;
  const x = (i) => (n === 1 ? (L + W - R) / 2 : L + (i * (W - L - R)) / (n - 1));
  const y = (v) => T + (H - T - B) * (1 - v / top);
  const path = (get) => series.map((s, i) => `${i ? 'L' : 'M'}${x(i)},${y(get(s))}`).join(' ');
  const viewsLine = path((s) => s.views);
  const area = `${viewsLine} L${x(n - 1)},${y(0)} L${x(0)},${y(0)} Z`;
  const ticks = [0, 1, 2, 3, 4].map((i) => (top * i) / 4);
  const every = n <= 12 ? 1 : Math.ceil(n / 6);

  const short = granularity === 'month' ? { month: 'short' } : { day: 'numeric', month: 'short' };
  const long = granularity === 'month' ? { month: 'long', year: 'numeric' } : { day: 'numeric', month: 'long', year: 'numeric' };
  const fmt = (key, opts) => bucketDate(key, granularity).toLocaleDateString(lang, opts).replace('.', '');

  const onMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const vx = ((e.clientX - rect.left) / rect.width) * W;
    let best = 0;
    let dist = Infinity;
    series.forEach((_, i) => {
      const d = Math.abs(x(i) - vx);
      if (d < dist) {
        dist = d;
        best = i;
      }
    });
    setHover(best);
  };

  const h = hover !== null ? series[hover] : null;
  const pct = hover !== null ? (x(hover) / W) * 100 : 0;
  const shift = pct < 20 ? '0%' : pct > 80 ? '-100%' : '-50%';

  return (
    <div className="st-chart-wrap" onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="st-chart" role="img" onMouseMove={onMove}>
        <defs>
          <linearGradient id="stArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1f9d55" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#1f9d55" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="st-gridline" />
            <text x={L - 8} y={y(v) + 4} textAnchor="end" className="st-axis">{v}</text>
          </g>
        ))}
        <path d={area} fill="url(#stArea)" />
        <path d={viewsLine} className="st-line-views" fill="none" />
        <path d={path((s) => s.contacts)} className="st-line-contacts" fill="none" />
        {series.map((s, i) =>
          i % every === 0 ? (
            <text key={s.key} x={x(i)} y={H - 10} textAnchor="middle" className="st-axis">
              {fmt(s.key, short)}
            </text>
          ) : null,
        )}
        {h && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} className="st-cursor" />
            <circle cx={x(hover)} cy={y(h.views)} r="5" className="st-dot-views" />
            <circle cx={x(hover)} cy={y(h.contacts)} r="5" className="st-dot-contacts" />
          </g>
        )}
      </svg>
      {h && (
        <div className="st-tip" style={{ left: `${pct}%`, transform: `translateX(${shift})` }}>
          <strong>{fmt(h.key, long)}</strong>
          <span><i className="st-key is-views" />{labels.views} : {h.views}</span>
          <span><i className="st-key is-contacts" />{labels.contacts} : {h.contacts}</span>
        </div>
      )}
      <div className="st-legend-line">
        <span><i className="st-key is-views" />{labels.views}</span>
        <span><i className="st-key is-contacts" />{labels.contacts}</span>
      </div>
    </div>
  );
}

// Anneau : ce que font les visiteurs
function Donut({ actions, labels, totalLabel }) {
  const total = SLICES.reduce((sum, sl) => sum + (actions[sl.key] || 0), 0);
  const r = 70;
  const C = 2 * Math.PI * r;
  let acc = 0;

  return (
    <div className="st-donut-wrap">
      <svg viewBox="0 0 200 200" className="st-donut" role="img">
        <circle cx="100" cy="100" r={r} fill="none" className="st-donut-bg" strokeWidth="22" />
        {total > 0 &&
          SLICES.map((sl) => {
            const v = actions[sl.key] || 0;
            if (!v) return null;
            const len = (v / total) * C;
            const el = (
              <circle
                key={sl.key}
                cx="100"
                cy="100"
                r={r}
                fill="none"
                stroke={sl.color}
                strokeWidth="22"
                strokeDasharray={`${len} ${C - len}`}
                strokeDashoffset={-acc}
                transform="rotate(-90 100 100)"
              />
            );
            acc += len;
            return el;
          })}
        <text x="100" y="98" textAnchor="middle" className="st-donut-total">{total}</text>
        <text x="100" y="120" textAnchor="middle" className="st-donut-sub">{totalLabel}</text>
      </svg>
      <ul className="st-donut-legend">
        {SLICES.map((sl) => {
          const v = actions[sl.key] || 0;
          return (
            <li key={sl.key}>
              <i style={{ background: sl.color }} />
              <span>{labels[sl.key]}</span>
              <strong>{v}</strong>
              <em>{total ? Math.round((v / total) * 100) : 0} %</em>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// Page « Statistiques » du commerçant : GET /my-stats?period=…
export default function MerchantStats() {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage || i18n.language || 'fr';
  const [period, setPeriod] = useState('month');
  const [data, setData] = useState(null);
  const [state, setState] = useState('loading'); // loading | ready | error
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    let alive = true;
    setRefreshing(true);
    api
      .get('/my-stats', { params: { period } })
      .then((res) => {
        if (!alive) return;
        setData(res.data);
        setState('ready');
      })
      .catch(() => alive && setState('error'))
      .finally(() => alive && setRefreshing(false));
    return () => {
      alive = false;
    };
  }, [period]);

  const nf = useMemo(() => new Intl.NumberFormat(lang, { notation: 'compact', maximumFractionDigits: 1 }), [lang]);
  const s = (key, fallback) => t(`merchant.stats.${key}`, fallback);

  if (state === 'loading') {
    return (
      <div className="me-page">
        <p>{t('merchant.dashboard.loading')}</p>
      </div>
    );
  }
  if (state === 'error') {
    return (
      <div className="me-page">
        <p className="alert alert-error">{t('merchant.dashboard.loadError')}</p>
      </div>
    );
  }
  if (!data.business_id) {
    return (
      <div className="me-page">
        <div className="me-card">
          <p>{s('noBusiness', 'Inscrivez d’abord votre établissement pour voir vos statistiques.')}</p>
          <Link to="/merchant/new" className="me-btn me-btn-primary">
            {t('merchant.nav.register', 'Inscrire mon établissement')}
          </Link>
        </div>
      </div>
    );
  }

  const k = data.kpis;
  const cards = [
    {
      key: 'visits',
      tone: 'green',
      icon: <Eye size={22} />,
      value: nf.format(k.visits.value),
      trend: percentTrend(k.visits.value, k.visits.previous),
      label: s('visits', 'Visites'),
      hint: s('hintVisits', 'Nombre de fois où votre fiche a été ouverte (hors vos propres visites).'),
    },
    {
      key: 'consultations',
      tone: 'orange',
      icon: <Phone size={22} />,
      value: nf.format(k.consultations.value),
      trend: percentTrend(k.consultations.value, k.consultations.previous),
      label: s('consultations', 'Consultations'),
      hint: s('hintConsultations', 'Clics sur « Appeler » et « Envoyer un message » depuis votre fiche.'),
    },
    {
      key: 'rating',
      tone: 'gold',
      icon: <Star size={22} fill="currentColor" />,
      value: k.rating.value !== null ? k.rating.value.toFixed(1) : '—',
      trend: ratingTrend(k.rating.value, k.rating.previous),
      label: s('rating', 'Note moyenne'),
      hint: s('hintRating', 'Moyenne de tous vos avis validés.'),
    },
    {
      key: 'messages',
      tone: 'blue',
      icon: <Mail size={22} />,
      value: nf.format(k.messages.value),
      trend: percentTrend(k.messages.value, k.messages.previous),
      label: s('messages', 'Messages'),
      hint: s('hintMessages', 'Messages reçus de vos clients pendant la période.'),
    },
  ];

  const actionLabels = {
    calls: s('actionCalls', 'Appels'),
    conversations: s('actionConversations', 'Conversations'),
    favorites: s('actionFavorites', 'Favoris'),
    reviews: s('actionReviews', 'Avis'),
  };

  return (
    <div className={`st ${refreshing ? 'is-loading' : ''}`}>
      <header className="st-head">
        <p>{s('intro', 'Suivez l’audience de votre fiche : visites, contacts et avis.')}</p>
        <label className="st-period">
          <span>{s('periodLabel', 'Période')}</span>
          <select value={period} onChange={(e) => setPeriod(e.target.value)}>
            {PERIODS.map((p) => (
              <option key={p} value={p}>
                {s(PERIOD_KEYS[p], p)}
              </option>
            ))}
          </select>
        </label>
      </header>

      <section className="st-kpis">
        {cards.map((c) => (
          <div className="st-kpi" key={c.key} title={c.hint}>
            <span className={`st-kpi-icon is-${c.tone}`}>{c.icon}</span>
            <div className="st-kpi-value">{c.value}</div>
            <div className="st-kpi-label">{c.label}</div>
            {c.trend ? (
              <span className={`st-trend is-${c.trend.dir}`} title={s('vsPrevious', 'par rapport à la période précédente')}>
                {c.trend.dir === 'up' ? '↑' : c.trend.dir === 'down' ? '↓' : '→'} {c.trend.text}
              </span>
            ) : (
              <span className="st-trend is-none">—</span>
            )}
          </div>
        ))}
      </section>

      <div className="st-grid">
        <section className="st-card">
          <h3>{s('actionsTitle', 'Actions des visiteurs')}</h3>
          <Donut actions={data.actions} labels={actionLabels} totalLabel={s('actionsTotal', 'actions')} />
        </section>

        <section className="st-card">
          <h3>{s('activityTitle', 'Évolution de votre activité')}</h3>
          <ActivityChart
            series={data.series}
            granularity={data.granularity}
            lang={lang}
            labels={{ views: s('visits', 'Visites'), contacts: s('consultations', 'Consultations') }}
          />
        </section>
      </div>
    </div>
  );
}
