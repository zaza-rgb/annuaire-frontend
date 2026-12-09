import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Star } from 'lucide-react';
import api from '../../api';
import { storageUrl } from '../../utils';
import ReportReviewButton from '../../components/ReportReviewButton';
import '../../merchant.css';
import '../../merchant-edit.css';
import './MerchantReviews.css';

const MAX_REPLY = 2000;
const PER_PAGE = 10;
const FILTERS = ['all', 'unanswered', 'answered'];

function firstError(err) {
  const errors = err.response?.data?.errors;
  if (!errors) return null;
  const first = Object.values(errors)[0];
  return Array.isArray(first) ? first[0] : String(first);
}
const apiError = (err) => firstError(err) || err.response?.data?.message || null;

function Stars({ value, size = 16 }) {
  return (
    <span className="rev-stars" aria-label={`${value} / 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} className={n <= Math.round(value) ? 'is-on' : ''} fill="currentColor" strokeWidth={0} />
      ))}
    </span>
  );
}

// Page « Mes avis » : avis publiés de la fiche, avec réponse du commerçant et signalement.
// GET /my-reviews, PATCH /reviews/{id}/reply, DELETE /reviews/{id}/reply, POST /reviews/{id}/reports
export default function MerchantReviews() {
  const { t, i18n } = useTranslation();
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [state, setState] = useState('loading'); // loading | ready | error
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmId, setConfirmId] = useState(null); // suppression de réponse à confirmer
  const [notice, setNotice] = useState({ ok: '', err: '' });
  const [viewer, setViewer] = useState(null); // { photos: [], index }

  const load = useCallback(() => {
    return api
      .get('/my-reviews', { params: { filter, page, per_page: PER_PAGE } })
      .then((res) => {
        setData(res.data);
        setState('ready');
        // dernière page devenue vide (ex. après une réponse dans « Sans réponse »)
        if (res.data.reviews.data.length === 0 && page > 1) setPage(page - 1);
      })
      .catch(() => setState('error'));
  }, [filter, page]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!notice.ok) return undefined;
    const id = setTimeout(() => setNotice((n) => ({ ...n, ok: '' })), 4000);
    return () => clearTimeout(id);
  }, [notice.ok]);

  const changeFilter = (f) => {
    setFilter(f);
    setPage(1);
    setEditingId(null);
    setConfirmId(null);
  };

  const startReply = (review) => {
    setEditingId(review.id);
    setDraft(review.merchant_reply || '');
    setConfirmId(null);
    setNotice({ ok: '', err: '' });
  };

  const saveReply = async (review) => {
    const text = draft.trim();
    if (!text) return;
    setSaving(true);
    setNotice({ ok: '', err: '' });
    try {
      await api.patch(`/reviews/${review.id}/reply`, { reply: text });
      setEditingId(null);
      setNotice({ ok: t('merchant.reviews.replySaved', 'Réponse publiée.'), err: '' });
      await load();
    } catch (err) {
      setNotice({ ok: '', err: apiError(err) || t('merchant.reviews.replyError', 'Impossible d’enregistrer la réponse.') });
    } finally {
      setSaving(false);
    }
  };

  const removeReply = async (review) => {
    setSaving(true);
    setNotice({ ok: '', err: '' });
    try {
      await api.delete(`/reviews/${review.id}/reply`);
      setConfirmId(null);
      setNotice({ ok: t('merchant.reviews.replyDeleted', 'Réponse supprimée.'), err: '' });
      await load();
    } catch (err) {
      setNotice({ ok: '', err: apiError(err) || t('merchant.reviews.deleteError', 'Suppression impossible.') });
    } finally {
      setSaving(false);
    }
  };

  /* ── Agrandissement des photos d'un avis ── */
  const closeViewer = () => setViewer(null);
  const stepViewer = useCallback((dir) => {
    setViewer((v) => (v ? { ...v, index: (v.index + dir + v.photos.length) % v.photos.length } : v));
  }, []);

  useEffect(() => {
    if (!viewer) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') closeViewer();
      if (e.key === 'ArrowRight') stepViewer(1);
      if (e.key === 'ArrowLeft') stepViewer(-1);
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [viewer, stepViewer]);

  const fmtDate = (value) =>
    value
      ? new Date(value).toLocaleDateString(i18n.language, { day: 'numeric', month: 'long', year: 'numeric' })
      : '';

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
          <p>{t('merchant.reviews.noBusiness', 'Inscrivez d’abord votre établissement pour recevoir des avis.')}</p>
          <Link to="/merchant/new" className="me-btn me-btn-primary">
            {t('merchant.nav.register', 'Inscrire mon établissement')}
          </Link>
        </div>
      </div>
    );
  }

  const { summary } = data;
  const reviews = data.reviews.data;
  const lastPage = data.reviews.last_page || 1;
  const answered = summary.count - summary.unanswered;
  const rate = summary.count ? Math.round((answered / summary.count) * 100) : 0;
  const filterLabel = {
    all: `${t('merchant.reviews.filterAll', 'Tous')} (${summary.count})`,
    unanswered: `${t('merchant.reviews.filterUnanswered', 'Sans réponse')} (${summary.unanswered})`,
    answered: `${t('merchant.reviews.filterAnswered', 'Avec réponse')} (${answered})`,
  };
  const current = viewer ? viewer.photos[viewer.index] : null;

  return (
    <div className="rev">
      <p className="rev-intro">
        {t('merchant.reviews.intro', 'Voici les avis publiés sur votre fiche. Répondre à vos clients montre que vous êtes attentif et donne confiance aux futurs visiteurs. Un avis abusif peut être signalé.')}
      </p>

      {/* ── Résumé ── */}
      <section className="rev-summary">
        <div className="rev-score">
          <span className="rev-label">{t('merchant.reviews.average', 'Note moyenne')}</span>
          <strong>{summary.average !== null ? summary.average.toFixed(1) : '–'}</strong>
          <Stars value={summary.average || 0} size={20} />
          <span className="rev-score-count">{t('merchant.reviews.count', { defaultValue: '{{n}} avis', n: summary.count })}</span>
        </div>

        <div className="rev-box">
          <span className="rev-label">{t('merchant.reviews.distribution', 'Répartition des notes')}</span>
          <ul className="rev-dist">
            {[5, 4, 3, 2, 1].map((n) => {
              const total = summary.distribution[n] || 0;
              const pct = summary.count ? (total / summary.count) * 100 : 0;
              return (
                <li key={n}>
                  <span>{n} ★</span>
                  <div className="rev-dist-bar"><i style={{ width: `${pct}%` }} /></div>
                  <em>{total}</em>
                </li>
              );
            })}
          </ul>
        </div>

        <div className={`rev-box rev-todo ${summary.unanswered > 0 ? 'has-todo' : ''}`}>
          <span className="rev-label">{t('merchant.reviews.toAnswerLabel', 'À traiter')}</span>
          <strong>{summary.unanswered}</strong>
          <span>{t('merchant.reviews.toAnswer', 'avis à répondre')}</span>
          <div className="rev-rate">
            <div className="rev-rate-bar"><i style={{ width: `${rate}%` }} /></div>
            <small>
              {summary.count
                ? t('merchant.reviews.rate', { defaultValue: '{{n}} % de réponses', n: rate })
                : t('merchant.reviews.rateNone', 'Aucun avis à traiter')}
            </small>
          </div>
        </div>
      </section>

      {/* ── Filtres ── */}
      <div className="rev-tabs" role="tablist">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            role="tab"
            aria-selected={filter === f}
            className={`rev-tab ${filter === f ? 'is-active' : ''}`}
            onClick={() => changeFilter(f)}
          >
            {filterLabel[f]}
          </button>
        ))}
      </div>

      {notice.ok && <div className="rev-notice is-ok" role="status">{notice.ok}</div>}
      {notice.err && <div className="rev-notice is-error" role="alert">{notice.err}</div>}

      {/* ── Liste ── */}
      {reviews.length === 0 ? (
        <div className="rev-empty">
          <span className="rev-empty-icon" aria-hidden="true"><Star size={28} fill="currentColor" strokeWidth={0} /></span>
          <strong>
            {filter === 'all'
              ? t('merchant.reviews.emptyTitle', 'Aucun avis pour l’instant')
              : t('merchant.reviews.emptyFilter', 'Aucun avis dans cette catégorie')}
          </strong>
          {filter === 'all' && (
            <p>{t('merchant.reviews.emptyText', 'Les avis apparaîtront ici dès qu’un client en aura laissé un.')}</p>
          )}
        </div>
      ) : (
        <ul className="rev-list">
          {reviews.map((r) => {
            const author = r.user?.name || t('merchant.reviews.anonymous', 'Client');
            const photos = r.photos || [];
            const editing = editingId === r.id;
            return (
              <li key={r.id} className="rev-card">
                <div className="rev-head">
                  <span className="rev-avatar" aria-hidden="true">{author.charAt(0).toUpperCase()}</span>
                  <div className="rev-who">
                    <strong>{author}</strong>
                    <span>{fmtDate(r.created_at)}</span>
                  </div>
                  <Stars value={r.rating} />
                </div>

                {r.comment ? (
                  <p className="rev-comment">{r.comment}</p>
                ) : (
                  <p className="rev-comment is-none">{t('merchant.reviews.noComment', 'Note sans commentaire.')}</p>
                )}

                {photos.length > 0 && (
                  <ul className="rev-photos">
                    {photos.map((p, i) => (
                      <li key={p.id}>
                        <button
                          type="button"
                          onClick={() => setViewer({ photos, index: i })}
                          aria-label={t('merchant.gallery.enlarge', 'Agrandir la photo')}
                        >
                          <img src={storageUrl(p.file_path)} alt="" loading="lazy" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                {/* Signaler un avis abusif */}
                <div className="rev-actions">
                  <ReportReviewButton reviewId={r.id} className="rev-link" />
                </div>

                {/* Réponse du commerçant */}
                {editing ? (
                  <div className="rev-form">
                    <textarea
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      maxLength={MAX_REPLY}
                      rows={4}
                      autoFocus
                      placeholder={t('merchant.reviews.placeholder', 'Remerciez votre client ou apportez une précision…')}
                    />
                    <div className="rev-form-foot">
                      <small>{draft.length} / {MAX_REPLY}</small>
                      <div>
                        <button type="button" className="rev-btn" disabled={saving} onClick={() => setEditingId(null)}>
                          {t('merchant.gallery.cancel', 'Annuler')}
                        </button>
                        <button type="button" className="rev-btn is-primary" disabled={saving || !draft.trim()} onClick={() => saveReply(r)}>
                          {saving ? t('merchant.reviews.saving', 'Envoi…') : t('merchant.reviews.publish', 'Publier la réponse')}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : r.merchant_reply ? (
                  <div className="rev-reply">
                    <div className="rev-reply-head">
                      <strong>{t('merchant.reviews.yourReply', 'Votre réponse')}</strong>
                      <span>{fmtDate(r.replied_at)}</span>
                    </div>
                    <p>{r.merchant_reply}</p>
                    {confirmId === r.id ? (
                      <div className="rev-confirm">
                        <span>{t('merchant.reviews.confirmDelete', 'Supprimer cette réponse ?')}</span>
                        <button type="button" className="rev-link" disabled={saving} onClick={() => setConfirmId(null)}>
                          {t('merchant.gallery.cancel', 'Annuler')}
                        </button>
                        <button type="button" className="rev-link is-danger" disabled={saving} onClick={() => removeReply(r)}>
                          {t('merchant.gallery.delete', 'Supprimer')}
                        </button>
                      </div>
                    ) : (
                      <div className="rev-actions">
                        <button type="button" className="rev-link" onClick={() => startReply(r)}>
                          {t('merchant.reviews.edit', 'Modifier')}
                        </button>
                        <button type="button" className="rev-link is-danger" onClick={() => setConfirmId(r.id)}>
                          {t('merchant.gallery.delete', 'Supprimer')}
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <button type="button" className="rev-btn is-primary rev-answer" onClick={() => startReply(r)}>
                    {t('merchant.reviews.reply', 'Répondre')}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {/* ── Pagination ── */}
      {lastPage > 1 && (
        <nav className="rev-pager" aria-label="Pagination">
          <button type="button" className="rev-btn" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            ‹ {t('merchant.reviews.prev', 'Précédent')}
          </button>
          <span>{t('merchant.reviews.pageOf', { defaultValue: 'Page {{page}} sur {{last}}', page, last: lastPage })}</span>
          <button type="button" className="rev-btn" disabled={page >= lastPage} onClick={() => setPage(page + 1)}>
            {t('merchant.reviews.next', 'Suivant')} ›
          </button>
        </nav>
      )}

      {/* ── Agrandissement ── */}
      {current && (
        <div className="rev-lb" role="dialog" aria-modal="true" onClick={closeViewer}>
          <div className="rev-lb-top" onClick={(e) => e.stopPropagation()}>
            <span>{viewer.index + 1} / {viewer.photos.length}</span>
            <button type="button" onClick={closeViewer} aria-label={t('merchant.gallery.close', 'Fermer')}>✕</button>
          </div>
          {viewer.photos.length > 1 && (
            <button type="button" className="rev-lb-nav is-prev" onClick={(e) => { e.stopPropagation(); stepViewer(-1); }} aria-label={t('merchant.gallery.prev', 'Précédente')}>‹</button>
          )}
          <img src={storageUrl(current.file_path)} alt="" onClick={(e) => e.stopPropagation()} />
          {viewer.photos.length > 1 && (
            <button type="button" className="rev-lb-nav is-next" onClick={(e) => { e.stopPropagation(); stepViewer(1); }} aria-label={t('merchant.gallery.next', 'Suivante')}>›</button>
          )}
        </div>
      )}
    </div>
  );
}
