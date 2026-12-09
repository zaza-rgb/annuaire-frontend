// À lancer avec : node src/i18n/locales/add-lot-d-translations.mjs
// Ajoute les clés organizer.eventForm.* du lot D (justificatifs verrouillés, brouillon périmé)
// sans écraser les textes existants.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const T = {
  // clé: [fr, en, pt]
  documentLocked: [
    'Ce justificatif ne peut plus être supprimé : l’événement est en cours de validation ou déjà validé.',
    'This document can no longer be deleted: the event is under review or already approved.',
    'Este comprovante não pode mais ser excluído: o evento está em análise ou já foi aprovado.',
  ],
  documentsLockedHint: [
    'Les justificatifs déjà envoyés ne peuvent plus être supprimés tant que l’événement est en attente, validé ou dépublié. Vous pouvez en ajouter.',
    'Documents already sent cannot be deleted while the event is pending, approved or unpublished. You can still add new ones.',
    'Os comprovantes já enviados não podem ser excluídos enquanto o evento estiver em análise, aprovado ou despublicado. Você ainda pode adicionar novos.',
  ],
  draftExpired: [
    'La date de fin de ce brouillon est passée. Choisissez de nouvelles dates, puis enregistrez à nouveau.',
    'This draft’s end date has passed. Choose new dates, then save again.',
    'A data de término deste rascunho já passou. Escolha novas datas e salve novamente.',
  ],
  draftExpiredHint: [
    'La date de fin de ce brouillon est passée. Choisissez de nouvelles dates à l’étape « Date et lieu » avant d’enregistrer ou d’envoyer à la validation.',
    'This draft’s end date has passed. Choose new dates in the “Date and place” step before saving or submitting for review.',
    'A data de término deste rascunho já passou. Escolha novas datas na etapa “Data e local” antes de salvar ou enviar para aprovação.',
  ],
};

['fr', 'en', 'pt'].forEach((lang, i) => {
  const file = fileURLToPath(new URL(`./${lang}.json`, import.meta.url));
  if (!existsSync(file)) {
    console.log(`Introuvable : ${file}`);
    return;
  }
  const json = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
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
