// À copier dans src/i18n/locales/ puis à lancer avec : node add-event-form-translations.mjs
// Ajoute les clés organizer.eventForm.* sans écraser les textes existants.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const T = {
  // clé: [fr, en, pt]
  stepAbout: ['Présentation', 'About', 'Apresentação'],
  stepWhen: ['Date et lieu', 'Date and place', 'Data e local'],
  stepRegistration: ['Inscription', 'Registration', 'Inscrição'],
  stepPhoto: ['Affiche', 'Poster', 'Cartaz'],
  stepPreview: ['Aperçu', 'Preview', 'Pré-visualização'],
  needTitle: ['Le titre est obligatoire.', 'The title is required.', 'O título é obrigatório.'],
  hasRegistrations: [
    'Il y a déjà des inscrits : impossible de passer en entrée libre.',
    'People have already registered: you cannot switch to free entry.',
    'Já há inscritos: não é possível mudar para entrada livre.',
  ],
  draftSaved: ['Brouillon enregistré.', 'Draft saved.', 'Rascunho salvo.'],
  place: ['Lieu', 'Place', 'Local'],
  online: ['En ligne', 'Online', 'On-line'],
  isOnline: ['Événement en ligne', 'Online event', 'Evento on-line'],
  onlineUrl: ['Lien de l’événement', 'Event link', 'Link do evento'],
  registrationRequired: ['Inscription obligatoire', 'Registration required', 'Inscrição obrigatória'],
  freeEntry: ['Entrée libre', 'Free entry', 'Entrada livre'],
  freeEntryHint: [
    'Entrée libre : pas d’inscription ni de pointage.',
    'Free entry: no registration and no check-in.',
    'Entrada livre: sem inscrição nem check-in.',
  ],
  unlimited: ['Places illimitées', 'Unlimited places', 'Vagas ilimitadas'],
  places: ['places', 'places', 'vagas'],
  previous: ['Précédent', 'Previous', 'Anterior'],
  next: ['Suivant', 'Next', 'Próximo'],
  saveDraft: ['Enregistrer le brouillon', 'Save draft', 'Salvar rascunho'],
  submit: ['Envoyer à la validation', 'Submit for review', 'Enviar para aprovação'],
  reviewHint: [
    'Si vous changez le titre, la description, le lieu, le lien, l’inscription ou l’affiche, l’événement repassera en attente de validation.',
    'If you change the title, description, place, link, registration or poster, the event will go back to pending review.',
    'Se você alterar o título, a descrição, o local, o link, a inscrição ou o cartaz, o evento voltará a aguardar aprovação.',
  ],
  stepFiles: ['Photos et documents', 'Photos and documents', 'Fotos e documentos'],
  backToReview: ['L’événement est reparti en attente de validation.', 'The event is pending review again.', 'O evento voltou a aguardar aprovação.'],
  needDraft: ['Donnez un titre puis enregistrez le brouillon pour ajouter des photos et des justificatifs.', 'Add a title and save the draft to add photos and documents.', 'Adicione um título e salve o rascunho para enviar fotos e documentos.'],
  poster: ['Affiche', 'Poster', 'Cartaz'],
  contact: ['Contact (facultatif)', 'Contact (optional)', 'Contato (opcional)'],
  contactTitle: ['Contact', 'Contact', 'Contato'],
  contactEmail: ['E-mail de contact', 'Contact email', 'E-mail de contato'],
  contactPhone: ['Téléphone', 'Phone', 'Telefone'],
  gallery: ['Galerie', 'Gallery', 'Galeria'],
  galleryHint: ['5 photos au maximum (JPG, PNG ou WebP, 4 Mo).', 'Up to 5 photos (JPG, PNG or WebP, 4 MB).', 'Até 5 fotos (JPG, PNG ou WebP, 4 MB).'],
  addPhoto: ['Ajouter une photo', 'Add a photo', 'Adicionar foto'],
  documents: ['Justificatifs', 'Supporting documents', 'Comprovantes'],
  documentsHint: ['Jamais publiés. 5 au maximum (PDF, JPG ou PNG, 5 Mo).', 'Never published. Up to 5 (PDF, JPG or PNG, 5 MB).', 'Nunca publicados. Até 5 (PDF, JPG ou PNG, 5 MB).'],
  addDocument: ['Ajouter un justificatif', 'Add a document', 'Adicionar comprovante'],
  download: ['Télécharger', 'Download', 'Baixar'],
  remove: ['Supprimer', 'Delete', 'Excluir'],
  confirmRemove: ['Supprimer ce fichier ?', 'Delete this file?', 'Excluir este arquivo?'],
  fileTooBig: ['Fichier trop lourd.', 'File too large.', 'Arquivo muito grande.'],
  documentsError: ['Impossible de charger les justificatifs.', 'Could not load the documents.', 'Não foi possível carregar os comprovantes.'],
};

['fr', 'en', 'pt'].forEach((lang, i) => {
  const file = fileURLToPath(new URL(`./${lang}.json`, import.meta.url));
  if (!existsSync(file)) {
    console.log(`Introuvable : ${file}`);
    return;
  }
  const json = JSON.parse(readFileSync(file, 'utf8').replace(/^﻿/, ''));
  json.organizer ??= {};
  json.organizer.eventForm ??= {};
  let added = 0;
  for (const [key, values] of Object.entries(T)) {
    if (!(key in json.organizer.eventForm)) {
      json.organizer.eventForm[key] = values[i];
      added += 1;
    }
  }
  writeFileSync(file, `${JSON.stringify(json, null, 2)}\n`, 'utf8');
  console.log(`${lang}.json : ${added} texte(s) ajouté(s)`);
});
