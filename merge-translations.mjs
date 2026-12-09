// Fusionne les nouvelles traductions (avis publiés, signalement d'avis, avis signalés)
// dans fr.json, en.json et pt.json SANS toucher aux autres clés.
//
// Utilisation (depuis le dossier du front, annuaire-frontend) :
//   node merge-translations.mjs
// ou, si vos fichiers sont ailleurs :
//   node merge-translations.mjs src\i18n\locales
//
// Une copie de sauvegarde est créée à côté de chaque fichier (fr.json.bak, en.json.bak, pt.json.bak).

import fs from 'node:fs';
import path from 'node:path';

const NEW = {
  fr: {
    review: {
      sent: 'Merci ! Votre avis est publié.',
      report: {
        button: 'Signaler',
        loginToReport: 'Se connecter pour signaler',
        reason: 'Motif',
        choose: 'Choisir…',
        chooseReason: 'Choisissez un motif.',
        comment: 'Commentaire (facultatif)',
        send: 'Envoyer le signalement',
        cancel: 'Annuler',
        sent: 'Merci, votre signalement a été envoyé.',
        already: 'Vous avez déjà signalé cet avis.',
        own: 'Vous ne pouvez pas signaler votre propre avis.',
        notFound: 'Cet avis n’est plus disponible.',
        tooMany: 'Trop de demandes, réessayez dans une minute.',
        error: 'Impossible d’envoyer le signalement.',
        reasons: {
          insult: 'Insultes ou propos injurieux',
          fake: 'Faux avis',
          spam: 'Publicité ou spam',
          off_topic: 'Hors sujet',
          other: 'Autre',
        },
      },
    },
    admin: {
      queue: {
        hide: 'Masquer',
        restore: 'Rétablir',
        hideReview: 'Masquer l’avis',
        dismissReport: 'Rejeter le signalement',
        reviewBy: 'Avis de',
        reportedBy: 'Signalé par',
        hidden: 'Avis masqué',
        title: { reviewReports: 'Avis signalés' },
      },
    },
    home: {
      card2Title: 'Avis de la communauté',
      card2Text: 'Un avis abusif se signale en un clic.',
    },
  },

  en: {
    review: {
      sent: 'Thank you! Your review is published.',
      report: {
        button: 'Report',
        loginToReport: 'Log in to report',
        reason: 'Reason',
        choose: 'Choose…',
        chooseReason: 'Please choose a reason.',
        comment: 'Comment (optional)',
        send: 'Send report',
        cancel: 'Cancel',
        sent: 'Thank you, your report has been sent.',
        already: 'You have already reported this review.',
        own: 'You cannot report your own review.',
        notFound: 'This review is no longer available.',
        tooMany: 'Too many requests, try again in a minute.',
        error: 'Could not send the report.',
        reasons: {
          insult: 'Insults or abusive language',
          fake: 'Fake review',
          spam: 'Advertising or spam',
          off_topic: 'Off topic',
          other: 'Other',
        },
      },
    },
    admin: {
      queue: {
        hide: 'Hide',
        restore: 'Restore',
        hideReview: 'Hide review',
        dismissReport: 'Dismiss report',
        reviewBy: 'Review by',
        reportedBy: 'Reported by',
        hidden: 'Review hidden',
        title: { reviewReports: 'Reported reviews' },
      },
    },
    home: {
      card2Title: 'Community reviews',
      card2Text: 'An abusive review can be reported in one click.',
    },
  },

  pt: {
    review: {
      sent: 'Obrigado! Sua avaliação foi publicada.',
      report: {
        button: 'Denunciar',
        loginToReport: 'Entrar para denunciar',
        reason: 'Motivo',
        choose: 'Escolher…',
        chooseReason: 'Escolha um motivo.',
        comment: 'Comentário (opcional)',
        send: 'Enviar denúncia',
        cancel: 'Cancelar',
        sent: 'Obrigado, sua denúncia foi enviada.',
        already: 'Você já denunciou esta avaliação.',
        own: 'Você não pode denunciar sua própria avaliação.',
        notFound: 'Esta avaliação não está mais disponível.',
        tooMany: 'Muitas solicitações, tente novamente em um minuto.',
        error: 'Não foi possível enviar a denúncia.',
        reasons: {
          insult: 'Insultos ou linguagem ofensiva',
          fake: 'Avaliação falsa',
          spam: 'Publicidade ou spam',
          off_topic: 'Fora do assunto',
          other: 'Outro',
        },
      },
    },
    admin: {
      queue: {
        hide: 'Ocultar',
        restore: 'Restaurar',
        hideReview: 'Ocultar avaliação',
        dismissReport: 'Rejeitar denúncia',
        reviewBy: 'Avaliação de',
        reportedBy: 'Denunciado por',
        hidden: 'Avaliação oculta',
        title: { reviewReports: 'Avaliações denunciadas' },
      },
    },
    home: {
      card2Title: 'Avaliações da comunidade',
      card2Text: 'Uma avaliação abusiva se denuncia com um clique.',
    },
  },
};

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// Ajoute ou remplace uniquement les clés de "add" ; toutes les autres clés de "target" restent intactes.
function merge(target, add, trail, log) {
  for (const [key, value] of Object.entries(add)) {
    const here = [...trail, key].join('.');
    if (isObj(value)) {
      if (target[key] !== undefined && !isObj(target[key])) {
        log.replaced.push(`${here} (c'était un texte, c'est maintenant un groupe)`);
        target[key] = {};
      } else if (target[key] === undefined) {
        target[key] = {};
      }
      merge(target[key], value, [...trail, key], log);
    } else if (target[key] === undefined) {
      target[key] = value;
      log.added += 1;
    } else if (target[key] !== value) {
      log.replaced.push(`${here} : « ${target[key]} » devient « ${value} »`);
      target[key] = value;
    }
  }
}

// Cherche le dossier qui contient fr.json, en.json et pt.json
function findDir(start) {
  const skip = new Set(['node_modules', '.git', 'dist', 'build']);
  const stack = [start];
  while (stack.length) {
    const dir = stack.pop();
    let entries = [];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { continue; }
    const names = entries.filter((e) => e.isFile()).map((e) => e.name);
    if (['fr.json', 'en.json', 'pt.json'].every((n) => names.includes(n))) return dir;
    entries.filter((e) => e.isDirectory() && !skip.has(e.name)).forEach((e) => stack.push(path.join(dir, e.name)));
  }
  return null;
}

const dir = process.argv[2] ? path.resolve(process.argv[2]) : findDir(path.resolve('src'));
if (!dir) {
  console.error('Impossible de trouver fr.json, en.json et pt.json dans le dossier src.');
  console.error('Relancez avec le dossier en argument, par exemple : node merge-translations.mjs src\\locales');
  process.exit(1);
}
console.log(`Dossier des traductions : ${dir}\n`);

for (const lang of ['fr', 'en', 'pt']) {
  const file = path.join(dir, `${lang}.json`);
  if (!fs.existsSync(file)) { console.error(`${lang}.json introuvable dans ${dir}`); process.exit(1); }

  const raw = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  let json;
  try { json = JSON.parse(raw); } catch (e) {
    console.error(`${lang}.json n'est pas un JSON valide (${e.message}). Rien n'a été modifié.`);
    process.exit(1);
  }

  const indent = (raw.match(/^\n?[{[]\r?\n([ \t]+)"/) || [])[1] || '  ';
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const log = { added: 0, replaced: [] };
  merge(json, NEW[lang], [], log);

  fs.copyFileSync(file, `${file}.bak`);
  let out = JSON.stringify(json, null, indent);
  if (eol === '\r\n') out = out.replace(/\n/g, '\r\n');
  fs.writeFileSync(file, out + eol, 'utf8');

  console.log(`${lang}.json : ${log.added} clé(s) ajoutée(s), ${log.replaced.length} remplacée(s). Sauvegarde : ${lang}.json.bak`);
  log.replaced.forEach((r) => console.log(`   remplacé : ${r}`));
}
console.log('\nTerminé. Vous pouvez supprimer merge-translations.mjs et les fichiers .bak quand tout fonctionne.');
