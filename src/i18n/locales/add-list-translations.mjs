// À copier dans src/i18n/locales/ puis à lancer avec : node add-list-translations.mjs
// Ajoute les textes de la liste des événements sans écraser les textes existants.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const T = {
  // clé: [fr, en, pt]
  'status.draft': ['Brouillon', 'Draft', 'Rascunho'],
  'eventForm.continueDraft': ['Continuer', 'Continue', 'Continuar'],
  'eventForm.deleteDraft': ['Supprimer', 'Delete', 'Excluir'],
  'eventForm.deleteConfirm': [
    'Supprimer le brouillon « {{title}} » ? Cette action est définitive.',
    'Delete the draft “{{title}}”? This cannot be undone.',
    'Excluir o rascunho “{{title}}”? Esta ação é definitiva.',
  ],
  'eventForm.deleteError': ['La suppression a échoué. Réessayez.', 'Deletion failed. Try again.', 'Falha ao excluir. Tente novamente.'],
};

['fr', 'en', 'pt'].forEach((lang, i) => {
  const file = fileURLToPath(new URL(`./${lang}.json`, import.meta.url));
  if (!existsSync(file)) {
    console.log(`Introuvable : ${file}`);
    return;
  }
  const json = JSON.parse(readFileSync(file, 'utf8').replace(/^﻿/, ''));
  json.organizer ??= {};
  let added = 0;
  for (const [path, values] of Object.entries(T)) {
    const [group, key] = path.split('.');
    json.organizer[group] ??= {};
    if (!(key in json.organizer[group])) {
      json.organizer[group][key] = values[i];
      added += 1;
    }
  }
  writeFileSync(file, `${JSON.stringify(json, null, 2)}\n`, 'utf8');
  console.log(`${lang}.json : ${added} texte(s) ajouté(s)`);
});
