// À copier dans src/i18n/locales/ puis à lancer : node add-pending-translations.mjs
// Ajoute les textes de l'organisateur en attente (fr, en, pt) sans écraser les clés existantes.
import { readFileSync, writeFileSync } from 'node:fs';

const texts = {
  fr: {
    banner: 'Ton compte est en attente de validation par un administrateur.',
    title: 'Compte en attente de validation',
    text: 'Un administrateur doit valider ton compte avant que tu puisses créer des événements. Tu pourras tout utiliser dès que ce sera fait.',
    todo: 'En attendant, tu peux :',
    stepEmail: 'vérifier ton adresse e-mail (le lien t’a été envoyé) ;',
    stepSecurity: 'activer Google Authenticator dans l’onglet Sécurité (facultatif).',
    goSecurity: 'Ouvrir Sécurité',
    chip: 'En attente',
    stepCreated: 'Compte créé',
    stepReview: 'Validation par un administrateur',
    stepAccess: 'Accès complet',
    meanwhile: 'En attendant',
    done: 'Fait',
    todoBadge: 'À faire',
    optional: 'Facultatif',
    emailTitle: 'Vérifier ton adresse e-mail',
    emailDone: 'Adresse e-mail vérifiée',
    emailText: 'Un lien t’a été envoyé : clique dessus pour confirmer ton adresse. Tu peux le renvoyer depuis le bandeau en haut de la page.',
    securityTitle: 'Activer Google Authenticator',
    securityDone: 'Google Authenticator activé',
    securityText: 'Un code à usage unique protège ta connexion, en plus du code reçu par e-mail.',
    locked: 'Disponible après validation',
  },
  en: {
    banner: 'Your account is waiting for approval by an administrator.',
    title: 'Account pending approval',
    text: 'An administrator must approve your account before you can create events. You will be able to use everything as soon as it is done.',
    todo: 'In the meantime, you can:',
    stepEmail: 'verify your e-mail address (the link has been sent to you);',
    stepSecurity: 'turn on Google Authenticator in the Security tab (optional).',
    goSecurity: 'Open Security',
    chip: 'Pending',
    stepCreated: 'Account created',
    stepReview: 'Approval by an administrator',
    stepAccess: 'Full access',
    meanwhile: 'In the meantime',
    done: 'Done',
    todoBadge: 'To do',
    optional: 'Optional',
    emailTitle: 'Verify your e-mail address',
    emailDone: 'E-mail address verified',
    emailText: 'A link has been sent to you: click it to confirm your address. You can send it again from the banner at the top of the page.',
    securityTitle: 'Turn on Google Authenticator',
    securityDone: 'Google Authenticator is on',
    securityText: 'A one-time code protects your sign-in, on top of the code sent by e-mail.',
    locked: 'Available after approval',
  },
  pt: {
    banner: 'Sua conta está aguardando a aprovação de um administrador.',
    title: 'Conta aguardando aprovação',
    text: 'Um administrador precisa aprovar sua conta antes que você possa criar eventos. Você poderá usar tudo assim que isso for feito.',
    todo: 'Enquanto isso, você pode:',
    stepEmail: 'verificar seu e-mail (o link foi enviado para você);',
    stepSecurity: 'ativar o Google Authenticator na aba Segurança (opcional).',
    goSecurity: 'Abrir Segurança',
    chip: 'Pendente',
    stepCreated: 'Conta criada',
    stepReview: 'Aprovação por um administrador',
    stepAccess: 'Acesso completo',
    meanwhile: 'Enquanto isso',
    done: 'Feito',
    todoBadge: 'A fazer',
    optional: 'Opcional',
    emailTitle: 'Verificar seu e-mail',
    emailDone: 'E-mail verificado',
    emailText: 'Um link foi enviado para você: clique nele para confirmar seu e-mail. Você pode reenviá-lo pelo aviso no topo da página.',
    securityTitle: 'Ativar o Google Authenticator',
    securityDone: 'Google Authenticator ativado',
    securityText: 'Um código de uso único protege seu login, além do código recebido por e-mail.',
    locked: 'Disponível após a aprovação',
  },
};

for (const lang of ['fr', 'en', 'pt']) {
  const file = `./${lang}.json`;
  const json = JSON.parse(readFileSync(file, 'utf8'));
  json.organizer = json.organizer || {};
  json.organizer.pending = { ...texts[lang], ...(json.organizer.pending || {}) };
  writeFileSync(file, JSON.stringify(json, null, 2) + '\n', 'utf8');
  console.log(`${lang}.json : organizer.pending ajouté`);
}
