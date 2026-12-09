// Ajoute la clé detail.ownerReply (« Réponse du commerçant ») dans fr.json, en.json et pt.json.
// Utilisation : placer ce fichier dans src\i18n\locales, puis depuis annuaire-frontend :
//   node src\i18n\locales\add-owner-reply-translation.mjs
// Seule cette clé est ajoutée ; tout le reste des fichiers est conservé.

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

const OWNER_REPLY = {
  fr: 'Réponse du commerçant',
  en: 'Reply from the owner',
  pt: 'Resposta do comerciante',
};

let ok = true;
for (const lang of Object.keys(OWNER_REPLY)) {
  const file = join(here, `${lang}.json`);
  if (!existsSync(file)) {
    console.error(`✗ ${lang}.json introuvable dans ${here}`);
    ok = false;
    continue;
  }
  const json = JSON.parse(readFileSync(file, 'utf8'));
  json.detail = json.detail || {};
  json.detail.ownerReply = OWNER_REPLY[lang];
  writeFileSync(file, JSON.stringify(json, null, 2) + '\n', 'utf8');
  console.log(`✓ ${lang}.json : detail.ownerReply ajouté`);
}
if (!ok) process.exitCode = 1;
