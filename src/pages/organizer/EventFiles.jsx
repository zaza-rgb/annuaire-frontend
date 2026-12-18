// src/pages/organizer/EventFiles.jsx
// Galerie (publique) et justificatifs (privés) d'un événement déjà enregistré.
// Chaque fichier est envoyé dès qu'il est choisi, sans attendre « Enregistrer ».
// Socle v4 : chaque justificatif a un type (choisi avant l'envoi) et un statut donné par l'administrateur
// (En attente, Vérifié, Rejeté avec motif). Sert aux espaces Organisateur et Entreprise (lot H).
import { confirmDialog, confirmDanger } from '../../components/dialog';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '../../api';
import { storageUrl } from '../../utils';
import { useHostSpace } from './hostSpace';

const PHOTO_LIMIT = 5;
const DOCUMENT_LIMIT = 10; // comme l'API (409 document_limit au-delà)
const PHOTO_MAX = 4 * 1024 * 1024;
const DOCUMENT_MAX = 5 * 1024 * 1024;
// Statuts où l'API accepte la suppression d'un justificatif (sinon 409 document_locked)
const DOCUMENT_DELETABLE = ['draft', 'rejected', 'complement_requested'];

// Types de justificatifs, dans l'ordre du cahier des charges v4 (section 6)
export const DOCUMENT_TYPES = ['poster', 'venue', 'identity', 'partners', 'pricing', 'services', 'other'];

export const DOCUMENT_TYPE_LABELS = {
  poster: 'Affiche ou programme officiel',
  venue: 'Preuve de réservation ou d’autorisation du lieu',
  identity: 'Document d’identification de l’organisateur',
  partners: 'Accords des partenaires ou intervenants',
  pricing: 'Grille tarifaire',
  services: 'Justificatifs des prestations ou prises en charge annoncées',
  other: 'Autre',
};

export const DOCUMENT_STATUS = {
  pending: { fallback: 'En attente', style: { background: '#fff4d6', color: '#8a5a00' } },
  verified: { fallback: 'Vérifié', style: { background: '#dff5e6', color: '#1d6b3a' } },
  rejected: { fallback: 'Rejeté', style: { background: '#fde2e1', color: '#a32222' } },
};

export default function EventFiles({ eventId, status, photos, onPhotos, onError, isFree = true }) {
  const { t } = useTranslation();
  const tr = (key, fallback) => t(`organizer.eventForm.${key}`, fallback);
  const { eventsPath } = useHostSpace();
  const [documents, setDocuments] = useState([]);
  const [docType, setDocType] = useState('');
  const [loadError, setLoadError] = useState(false);
  const [venueRequired, setVenueRequired] = useState(false); // premier événement payant : preuve du lieu exigée
  const [busy, setBusy] = useState(false);
  const base = `${eventsPath}/${eventId}`;
  const canRemoveDocument = DOCUMENT_DELETABLE.includes(status);

  const typeLabel = (type) => t(`organizer.documentTypes.${type}`, DOCUMENT_TYPE_LABELS[type] ?? type);

  useEffect(() => {
    let cancelled = false;
    api.get(`${base}/documents`)
      .then(({ data }) => { if (!cancelled) setDocuments(Array.isArray(data) ? data : data?.data ?? []); })
      .catch(() => { if (!cancelled) setLoadError(true); });
    return () => { cancelled = true; };
  }, [base]);

  // L'API dit si la preuve du lieu est exigée (premier événement payant avec un lieu physique)
  useEffect(() => {
    if (isFree) { setVenueRequired(false); return undefined; }
    let cancelled = false;
    api.get(base)
      .then(({ data }) => { if (!cancelled) setVenueRequired(Boolean(data?.venue_proof_required)); })
      .catch(() => { if (!cancelled) setVenueRequired(false); });
    return () => { cancelled = true; };
  }, [base, isFree]);

  const hasVenueProof = documents.some((d) => d.type === 'venue' && d.status !== 'rejected');

  const run = async (action) => {
    onError(null);
    setBusy(true);
    try {
      await action();
    } catch (error) {
      onError(error);
    } finally {
      setBusy(false);
    }
  };

  // Lit le fichier choisi et vide le champ, pour pouvoir choisir à nouveau le même
  const picked = (e, max) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return null;
    if (file.size > max) {
      onError({ response: { data: { message: tr('fileTooBig', 'Fichier trop lourd.') } } });
      return null;
    }
    return file;
  };

  const send = (url, fields) => {
    const body = new FormData();
    Object.entries(fields).forEach(([name, value]) => body.append(name, value));
    return api.post(url, body);
  };

  const addPhoto = async (e) => {
    const file = picked(e, PHOTO_MAX);
    if (!file) return;
    if (status === 'approved' && !(await confirmDialog(t(
      'organizer.edit.reviewConfirm',
      'Ce changement remet l’événement en attente de validation : il ne sera plus visible du public avant d’être revalidé. Continuer ?'
    )))) return;
    run(async () => {
      const { data } = await send(`${base}/photos`, { photo: file });
      onPhotos([...photos, { id: data.id, file_path: data.file_path }], data.event_status);
    });
  };

  const removePhoto = async (id) => {
    if (!(await confirmDanger(tr('confirmRemove', 'Supprimer ce fichier ?')))) return;
    run(async () => {
      await api.delete(`${base}/photos/${id}`);
      onPhotos(photos.filter((p) => p.id !== id));
    });
  };

  const addDocument = (e) => {
    const file = picked(e, DOCUMENT_MAX);
    if (!file) return;
    run(async () => {
      const { data } = await send(`${base}/documents`, { document: file, type: docType || 'other' });
      setDocuments((list) => [...list, data]);
      setDocType('');
    });
  };

  const removeDocument = async (id) => {
    if (!canRemoveDocument) return;
    if (!(await confirmDanger(tr('confirmRemove', 'Supprimer ce fichier ?')))) return;
    run(async () => {
      try {
        await api.delete(`${base}/documents/${id}`);
      } catch (error) {
        // Statut périmé côté écran : on affiche un message clair plutôt que celui de l'API
        if (error.response?.status === 409 && error.response?.data?.code === 'document_locked') {
          throw Object.assign(new Error('document_locked'), {
            response: {
              status: 409,
              data: {
                message: tr('documentLocked', 'Ce justificatif ne peut plus être supprimé : l’événement est en cours de validation ou déjà validé.'),
              },
            },
          });
        }
        throw error;
      }
      setDocuments((list) => list.filter((d) => d.id !== id));
    });
  };

  // Le jeton part dans l'en-tête : un simple lien ne marche pas, on passe par un blob
  const download = (doc) => run(async () => {
    const { data } = await api.get(`${base}/documents/${doc.id}`, { responseType: 'blob' });
    const url = URL.createObjectURL(data);
    const link = document.createElement('a');
    link.href = url;
    link.download = doc.original_name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  return (
    <>
      <h3>{tr('gallery', 'Galerie')} ({photos.length}/{PHOTO_LIMIT})</h3>
      <p className="org-hint">{tr('galleryHint', '5 photos au maximum (JPG, PNG ou WebP, 4 Mo).')}</p>
      <div className="evf-gallery">
        {photos.map((p) => (
          <figure key={p.id}>
            <img src={storageUrl(p.file_path)} alt="" />
            <button type="button" className="org-btn org-btn-danger" disabled={busy} onClick={() => removePhoto(p.id)}>
              {tr('remove', 'Supprimer')}
            </button>
          </figure>
        ))}
        {photos.length < PHOTO_LIMIT && (
          <label className="evf-add">
            <span aria-hidden="true">+</span>
            {tr('addPhoto', 'Ajouter une photo')}
            <input id="gallery-file" type="file" hidden disabled={busy} accept="image/jpeg,image/png,image/webp" onChange={addPhoto} />
          </label>
        )}
      </div>

      <h3>{tr('documents', 'Justificatifs')} ({documents.length}/{DOCUMENT_LIMIT})</h3>
      <p className="org-hint">{tr('documentsHint', 'Jamais publiés. 10 au maximum (PDF, JPG ou PNG, 5 Mo).')}</p>
      {venueRequired && (
        <p className={hasVenueProof ? 'org-hint' : 'org-field-error'} role={hasVenueProof ? undefined : 'alert'}>
          {hasVenueProof
            ? tr('venueProofDone', 'Preuve du lieu ajoutée : l’administrateur la vérifiera.')
            : tr('venueProofRequired', 'Premier événement payant : ajoutez une preuve de réservation ou d’autorisation du lieu (type « Preuve de réservation ou d’autorisation du lieu »). Elle est obligatoire pour l’envoyer en validation.')}
        </p>
      )}
      {loadError && <p className="org-error" role="alert">{tr('documentsError', 'Impossible de charger les justificatifs.')}</p>}
      <ul className="evf-documents">
        {documents.map((d) => {
          const st = DOCUMENT_STATUS[d.status] ?? DOCUMENT_STATUS.pending;
          return (
            <li key={d.id}>
              <span>
                <strong>{typeLabel(d.type ?? 'other')}</strong> · {d.original_name}{' '}
                <span className="org-badge" style={st.style}>
                  {t(`organizer.documentStatus.${d.status ?? 'pending'}`, st.fallback)}
                </span>
                {d.status === 'rejected' && d.status_reason && (
                  <span className="org-field-error"> {tr('documentReason', 'Motif')} : {d.status_reason}</span>
                )}
              </span>
              <button type="button" className="org-btn" disabled={busy} onClick={() => download(d)}>
                {tr('download', 'Télécharger')}
              </button>
              {canRemoveDocument && (
                <button type="button" className="org-btn org-btn-danger" disabled={busy} onClick={() => removeDocument(d.id)}>
                  {tr('remove', 'Supprimer')}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {!canRemoveDocument && documents.length > 0 && (
        <p className="org-hint">
          {tr('documentsLockedHint', 'Les justificatifs déjà envoyés ne peuvent plus être supprimés tant que l’événement est en attente, validé ou dépublié. Vous pouvez en ajouter.')}
        </p>
      )}
      {documents.some((d) => d.status === 'rejected') && (
        <p className="org-hint">
          {tr('documentRejectedHint', 'Un justificatif a été rejeté : ajoutez un nouveau fichier du même type.')}
        </p>
      )}
      {documents.length < DOCUMENT_LIMIT && (
        <div className="org-grid evf-upload">
          <div className="org-field">
            <label htmlFor="document-type">{tr('documentType', 'Type de justificatif')}</label>
            <select id="document-type" value={docType} onChange={(e) => setDocType(e.target.value)} disabled={busy}>
              <option value="">{t('organizer.form.choose', 'Choisir…')}</option>
              {DOCUMENT_TYPES.map((type) => <option key={type} value={type}>{typeLabel(type)}</option>)}
            </select>
          </div>
          <div className="org-field">
            {/* Le type est demandé avant le fichier : le bouton reste grisé tant qu'il n'est pas choisi */}
            <label
              className="org-btn"
              aria-disabled={!docType}
              style={docType ? undefined : { opacity: 0.5, cursor: 'not-allowed' }}
            >
              {tr('addDocument', 'Ajouter un justificatif')}
              <input id="document-file" type="file" hidden disabled={busy || !docType} accept="application/pdf,image/jpeg,image/png" onChange={addDocument} />
            </label>
          </div>
        </div>
      )}
    </>
  );
}
