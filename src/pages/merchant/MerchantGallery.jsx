import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../../api';
import { storageUrl } from '../../utils';
import '../../merchant.css';
import '../../merchant-edit.css';
import './MerchantGallery.css';

const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_PHOTO = 4 * 1024 * 1024;
const MAX_GALLERY = 10; // même limite que le back (Api\PhotoController)

// Premier message d'erreur d'une réponse 422 de Laravel
function firstError(err) {
  const errors = err.response?.data?.errors;
  if (!errors) return null;
  const first = Object.values(errors)[0];
  return Array.isArray(first) ? first[0] : String(first);
}
const apiError = (err) => firstError(err) || err.response?.data?.message || null;

// Page « Galerie photos » : photos facultatives de la fiche.
// Chaque photo est validée par l'admin avant d'apparaître sur la page de détail de la fiche.
// Le commerçant peut supprimer une photo tant qu'elle est « en attente ».
// La photo principale (celle des cartes d'Explorer) se change sur « Mon établissement ».
export default function MerchantGallery() {
  const { t } = useTranslation();
  const fileRef = useRef(null);
  const [state, setState] = useState('loading'); // loading | ready | error
  const [business, setBusiness] = useState(null);
  const [photoState, setPhotoState] = useState({ busy: false, ok: '', err: '' });
  const [dragOver, setDragOver] = useState(false);
  const [openIndex, setOpenIndex] = useState(null); // agrandissement
  const [toDelete, setToDelete] = useState(null); // photo à confirmer
  const [deleting, setDeleting] = useState(false);

  // Même choix de fiche que la sidebar : la première fiche non refusée
  const load = () =>
    api
      .get('/my-businesses', { params: { per_page: 100 } })
      .then((res) => {
        const current = (res.data?.data || []).find((b) => b.status !== 'rejected');
        setBusiness(current || null);
        setState('ready');
      })
      .catch(() => setState('error'));

  useEffect(() => {
    load();
  }, []);

  // Les messages de succès disparaissent seuls
  useEffect(() => {
    if (!photoState.ok) return undefined;
    const id = setTimeout(() => setPhotoState((s) => ({ ...s, ok: '' })), 4000);
    return () => clearTimeout(id);
  }, [photoState.ok]);

  const gallery = (business?.photos || []).filter((p) => !p.is_cover);
  const full = gallery.length >= MAX_GALLERY;

  /* ── Ajout ── */
  const sendFile = async (file) => {
    if (!file || !business) return;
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
    body.append('type', 'gallery');
    try {
      await api.post(`/businesses/${business.id}/photos`, body);
      setPhotoState({ busy: false, ok: t('merchant.edit.uploaded'), err: '' });
      load();
    } catch (err) {
      setPhotoState({ busy: false, ok: '', err: apiError(err) || t('merchant.edit.photoError') });
    }
  };

  const onPhoto = (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // permet de renvoyer le même fichier
    sendFile(file);
  };

  /* ── Suppression (photo en attente uniquement) ── */
  const confirmDelete = async () => {
    if (!toDelete || !business) return;
    setDeleting(true);
    try {
      await api.delete(`/businesses/${business.id}/photos/${toDelete.id}`);
      setBusiness((b) => ({ ...b, photos: (b.photos || []).filter((p) => p.id !== toDelete.id) }));
      setPhotoState({ busy: false, ok: t('merchant.gallery.deleted', 'Photo supprimée.'), err: '' });
      setOpenIndex(null);
    } catch (err) {
      setPhotoState({
        busy: false,
        ok: '',
        err: apiError(err) || t('merchant.gallery.deleteError', 'Suppression impossible.'),
      });
    } finally {
      setToDelete(null);
      setDeleting(false);
    }
  };

  /* ── Agrandissement : clavier + blocage du scroll ── */
  const closeViewer = () => setOpenIndex(null);
  const step = useCallback(
    (dir) => setOpenIndex((i) => (i === null ? i : (i + dir + gallery.length) % gallery.length)),
    [gallery.length],
  );

  useEffect(() => {
    if (openIndex === null) return undefined;
    const onKey = (e) => {
      if (toDelete) return;
      if (e.key === 'Escape') closeViewer();
      if (e.key === 'ArrowRight') step(1);
      if (e.key === 'ArrowLeft') step(-1);
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [openIndex, step, toDelete]);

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
  if (!business) {
    return (
      <div className="me-page">
        <div className="me-card">
          <p>{t('merchant.gallery.noBusiness', 'Inscrivez d’abord votre établissement pour ajouter des photos.')}</p>
          <Link to="/merchant/new" className="me-btn me-btn-primary">
            {t('merchant.nav.register', 'Inscrire mon établissement')}
          </Link>
        </div>
      </div>
    );
  }

  const statusInfo = (status) => {
    if (status === 'rejected') return { label: t('merchant.edit.photoRejectedBadge', 'Refusée'), cls: 'is-rejected' };
    if (status === 'approved') return { label: t('merchant.gallery.approved', 'Validée'), cls: 'is-approved' };
    return { label: t('merchant.edit.photoPending', 'En attente'), cls: 'is-pending' };
  };

  const current = openIndex !== null ? gallery[openIndex] : null;
  const percent = Math.min(100, (gallery.length / MAX_GALLERY) * 100);
  const dropDisabled = full || photoState.busy;

  return (
    <div className="gal">
      <header className="gal-head">
        <div>
          <h1>{t('merchant.gallery.title', 'Galerie photos')}</h1>
          <p>
            {t(
              'merchant.gallery.intro',
              'Ajoutez des photos facultatives pour présenter votre établissement. Elles s’affichent sur votre fiche une fois validées par l’équipe.',
            )}
          </p>
          {business.status === 'pending' && (
            <p>
              {t('merchant.gallery.pendingNote', 'Votre fiche est en attente : ses photos seront validées en même temps qu’elle.')}
            </p>
          )}
        </div>
        <div className="gal-count">
          <strong>{gallery.length}</strong>
          <span>/ {MAX_GALLERY} {t('merchant.gallery.photos', 'photos')}</span>
          <div className="gal-bar"><i style={{ width: `${percent}%` }} /></div>
        </div>
      </header>

      {photoState.ok && <div className="gal-notice is-ok" role="status">{photoState.ok}</div>}
      {photoState.err && <div className="gal-notice is-error" role="alert">{photoState.err}</div>}

      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={onPhoto} disabled={dropDisabled} hidden />

      <button
        type="button"
        className={`gal-drop ${dragOver ? 'is-over' : ''} ${dropDisabled ? 'is-disabled' : ''}`}
        disabled={dropDisabled}
        onClick={() => fileRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          if (!dropDisabled) sendFile(e.dataTransfer.files?.[0]);
        }}
      >
        <span className="gal-drop-icon">{photoState.busy ? <span className="gal-spin" /> : '+'}</span>
        <strong>
          {photoState.busy
            ? t('merchant.edit.uploading')
            : full
              ? t('merchant.gallery.full', 'Vous avez atteint la limite de photos.')
              : t('editPage.addPhoto')}
        </strong>
        <small>{t('merchant.gallery.hint', 'Glissez une image ici ou cliquez')} · {t('editPage.photoFormats')}</small>
      </button>

      {gallery.length === 0 ? (
        <div className="gal-empty">
          <strong>{t('merchant.gallery.emptyTitle', 'Aucune photo pour l’instant')}</strong>
          <p>{t('merchant.gallery.emptyText', 'Montrez votre vitrine, vos plats ou vos produits : une fiche illustrée donne envie de venir.')}</p>
        </div>
      ) : (
        <ul className="gal-grid">
          {gallery.map((p, i) => {
            const st = statusInfo(p.status);
            return (
              <li key={p.id} className="gal-card">
                <button type="button" className="gal-thumb" onClick={() => setOpenIndex(i)} aria-label={t('merchant.gallery.enlarge', 'Agrandir la photo')}>
                  <img src={storageUrl(p.file_path)} alt="" loading="lazy" />
                </button>
                {p.status !== 'approved' && <span className={`gal-chip ${st.cls}`}>{st.label}</span>}
                {p.status === 'pending' && (
                  <button
                    type="button"
                    className="gal-trash"
                    onClick={() => setToDelete(p)}
                    aria-label={t('merchant.gallery.delete', 'Supprimer')}
                    title={t('merchant.gallery.delete', 'Supprimer')}
                  >
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v5M14 11v5" />
                    </svg>
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {/* ───── Agrandissement ───── */}
      {current && (
        <div className="gal-lb" role="dialog" aria-modal="true" onClick={closeViewer}>
          <div className="gal-lb-top" onClick={(e) => e.stopPropagation()}>
            {current.status !== 'approved' && (
              <span className={`gal-chip ${statusInfo(current.status).cls}`}>{statusInfo(current.status).label}</span>
            )}
            <span className="gal-lb-count">{openIndex + 1} / {gallery.length}</span>
            <div className="gal-lb-actions">
              {current.status === 'pending' && (
                <button type="button" className="gal-lb-btn is-danger" onClick={() => setToDelete(current)}>
                  {t('merchant.gallery.delete', 'Supprimer')}
                </button>
              )}
              <button type="button" className="gal-lb-btn" onClick={closeViewer} aria-label={t('merchant.gallery.close', 'Fermer')}>✕</button>
            </div>
          </div>

          {gallery.length > 1 && (
            <button type="button" className="gal-lb-nav is-prev" onClick={(e) => { e.stopPropagation(); step(-1); }} aria-label={t('merchant.gallery.prev', 'Précédente')}>‹</button>
          )}
          <img className="gal-lb-img" src={storageUrl(current.file_path)} alt="" onClick={(e) => e.stopPropagation()} />
          {gallery.length > 1 && (
            <button type="button" className="gal-lb-nav is-next" onClick={(e) => { e.stopPropagation(); step(1); }} aria-label={t('merchant.gallery.next', 'Suivante')}>›</button>
          )}
        </div>
      )}

      {/* ───── Confirmation de suppression ───── */}
      {toDelete && (
        <div className="gal-modal" role="alertdialog" aria-modal="true" onClick={() => !deleting && setToDelete(null)}>
          <div className="gal-modal-box" onClick={(e) => e.stopPropagation()}>
            <img src={storageUrl(toDelete.file_path)} alt="" />
            <h2>{t('merchant.gallery.confirmTitle', 'Supprimer cette photo ?')}</h2>
            <p>{t('merchant.gallery.confirmText', 'Elle n’a pas encore été validée. La suppression est définitive.')}</p>
            <div className="gal-modal-actions">
              <button type="button" className="gal-btn" disabled={deleting} onClick={() => setToDelete(null)}>
                {t('merchant.gallery.cancel', 'Annuler')}
              </button>
              <button type="button" className="gal-btn is-danger" disabled={deleting} onClick={confirmDelete}>
                {deleting ? t('merchant.gallery.deleting', 'Suppression…') : t('merchant.gallery.delete', 'Supprimer')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
