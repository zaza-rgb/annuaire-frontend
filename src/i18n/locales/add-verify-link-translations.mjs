// Ajoute deux clés dans verification.* de fr.json, en.json et pt.json.
// À copier dans src/i18n/locales/ puis : node add-verify-link-translations.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = dirname(fileURLToPath(import.meta.url));

const texts = {
  fr: {
    expiredTextLoggedIn: 'Ce lien a expiré. Demande un nouveau lien depuis ton espace.',
    goSpace: 'Aller à mon espace',
  },
  en: {
    expiredTextLoggedIn: 'This link has expired. Request a new one from your account area.',
    goSpace: 'Go to my account area',
  },
  pt: {
    expiredTextLoggedIn: 'Este link expirou. Peça um novo link na sua área.',
    goSpace: 'Ir para a minha área',
  },
};

for (const [lang, keys] of Object.entries(texts)) {
  const file = join(dir, `${lang}.json`);
  const raw = readFileSync(file, 'utf8');
  const bom = raw.startsWith('﻿') ? '﻿' : '';
  const body = bom ? raw.slice(1) : raw;
  const indent = /\n\t/.test(body) ? '\t' : 2;
  const json = JSON.parse(body);

  json.verification = { ...(json.verification || {}), ...keys };

  const eol = body.endsWith('\n') ? '\n' : '';
  writeFileSync(file, bom + JSON.stringify(json, null, indent) + eol, 'utf8');
  console.log(`${lang}.json : verification.expiredTextLoggedIn et verification.goSpace ajoutés`);
}
