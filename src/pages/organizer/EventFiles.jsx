// src/pages/organizer/EventFiles.jsx
// Galerie (publique) et justificatifs (privés) d'un événement déjà enregistré.
// Chaque fichier est envoyé dès qu'il est choisi, sans attendre « Enregistrer ».
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '../../api';
import { storageUrl } from '../../utils';

const MAX = 5;
const PHOTO_MAX = 4 * 1024 * 1024;
const DOCUMENT_MAX = 5 * 1024 * 1024;
// Statuts où l'API accepte la suppression d'un justificatif (sinon 409 document_locked)
const DOCUMENT_DELETABLE = ['draft', 'rejected', 'complement_requested'];

export default function EventFiles({ eventId, status, photos, onPhotos, onError }) {
  const { t } = useTranslation();
  const tr = (key, fallback) => t(`organizer.eventForm.${key}`, fallback);
  const [documents, setDocuments] = useState([]);
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState(false);
  const base = `/organizer/events/${eventId}`;
  const canRemoveDocument = DOCUMENT_DELETABLE.includes(status);

  useEffect(() => {
    let cancelled = false;
    api.get(`${base}/documents`)
      .then(({ data }) => { if (!cancelled) setDocuments(Array.isArray(data) ? data : data?.data ?? []); })
      .catch(() => { if (!cancelled) setLoadError(true); });
    return () => { cancelled = true; };
  }, [base]);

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

  const send = (url, name, file) => {
    const body = new FormData();
    body.append(name, file);
    return api.post(url, body);
  };

  const addPhoto = (e) => {
    const file = picked(e, PHOTO_MAX);
    if (!file) return;
    if (status === 'approved' && !window.confirm(t(
      'organizer.edit.reviewConfirm',
      'Ce changement remet l’événement en attente de validation : il ne sera plus visible du public avant d’être revalidé. Continuer ?'
    ))) return;
    run(async () => {
      const { data } = await send(`${base}/photos`, 'photo', file);
      onPhotos([...photos, { id: data.id, file_path: data.file_path }], data.event_status);
    });
  };

  const removePhoto = (id) => {
    if (!window.confirm(tr('confirmRemove', 'Supprimer ce fichier ?'))) return;
    run(async () => {
      await api.delete(`${base}/photos/${id}`);
      onPhotos(photos.filter((p) => p.id !== id));
    });
  };

  const addDocument = (e) => {
    const file = picked(e, DOCUMENT_MAX);
    if (!file) return;
    run(async () => {
      const { data } = await send(`${base}/documents`, 'document', file);
      setDocuments((list) => [...list, data]);
    });
  };

  const removeDocument = (id) => {
    if (!canRemoveDocument) return;
    if (!window.confirm(tr('confirmRemove', 'Supprimer ce fichier ?'))) return;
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
      <h3>{tr('gallery', 'Galerie')} ({photos.length}/{MAX})</h3>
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
      </div>
      {photos.length < MAX && (
        <label className="org-btn">
          {tr('addPhoto', 'Ajouter une photo')}
          <input id="gallery-file" type="file" hidden disabled={busy} accept="image/jpeg,image/png,image/webp" onChange={addPhoto} />
        </label>
      )}

      <h3>{tr('documents', 'Justificatifs')} ({documents.length}/{MAX})</h3>
      <p className="org-hint">{tr('documentsHint', 'Jamais publiés. 5 au maximum (PDF, JPG ou PNG, 5 Mo).')}</p>
      {loadError && <p className="org-error" role="alert">{tr('documentsError', 'Impossible de charger les justificatifs.')}</p>}
      <ul className="evf-documents">
        {documents.map((d) => (
          <li key={d.id}>
            <span>{d.original_name}</span>
            <button type="button" className="org-btn" disabled={busy} onClick={() => download(d)}>
              {tr('download', 'Télécharger')}
            </button>
            {canRemoveDocument && (
              <button type="button" className="org-btn org-btn-danger" disabled={busy} onClick={() => removeDocument(d.id)}>
                {tr('remove', 'Supprimer')}
              </button>
            )}
          </li>
        ))}
      </ul>
      {!canRemoveDocument && documents.length > 0 && (
        <p className="org-hint">
          {tr('documentsLockedHint', 'Les justificatifs déjà envoyés ne peuvent plus être supprimés tant que l’événement est en attente, validé ou dépublié. Vous pouvez en ajouter.')}
        </p>
      )}
      {documents.length < MAX && (
        <label className="org-btn">
          {tr('addDocument', 'Ajouter un justificatif')}
          <input id="document-file" type="file" hidden disabled={busy} accept="application/pdf,image/jpeg,image/png" onChange={addDocument} />
        </label>
      )}
    </>
  );
}
