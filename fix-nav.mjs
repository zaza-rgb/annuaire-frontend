import fs from 'node:fs';

const dir = 'src/i18n/locales';
const labels = {
  fr: 'Avis signalés',
  en: 'Reported reviews',
  pt: 'Avaliações denunciadas',
};

for (const [lang, label] of Object.entries(labels)) {
  const file = `${dir}/${lang}.json`;
  const json = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  json.admin.nav.reviewReports = label;
  fs.writeFileSync(file, JSON.stringify(json, null, 2) + '\n', 'utf8');
  console.log(`${lang}.json : admin.nav.reviewReports = ${label}`);
}