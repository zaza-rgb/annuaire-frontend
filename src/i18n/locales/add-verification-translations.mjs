// Ajoute les textes de la vérification de l'e-mail et de Google Authenticator
// dans fr.json, en.json et pt.json. Les clés déjà présentes ne sont jamais écrasées.
// À lancer depuis le dossier qui contient fr.json, en.json et pt.json :
//   node add-verification-translations.mjs
import fs from 'node:fs';

const add = {
  fr: {
    verification: {
      bannerEmail: "Vérifie ton adresse e-mail : un lien de vérification t'a été envoyé.",
      resend: 'Renvoyer le lien',
      resent: 'Lien envoyé. Regarde ta boîte de réception.',
      resendError: "Impossible d'envoyer le lien pour le moment.",
      tooMany: 'Trop de demandes. Réessaie plus tard.',
      bannerTwoFactor: 'Active Google Authenticator pour sécuriser ton compte.',
      activate: 'Activer',
      successTitle: 'E-mail vérifié',
      successText: 'Ton adresse e-mail est confirmée. Merci !',
      invalidTitle: 'Lien invalide',
      invalidText: "Ce lien n'est pas valide. Demande un nouveau lien depuis ton espace.",
      expiredTitle: 'Lien expiré',
      expiredText: 'Ce lien a expiré. Connecte-toi pour en recevoir un nouveau.',
      goLogin: 'Aller à la connexion',
      goHome: "Aller à l'accueil",
    },
    twoFactor: {
      title: 'Sécurité du compte',
      lead: "À la connexion, un code de vérification est demandé : envoyé par e-mail, ou donné par Google Authenticator si tu l’actives.",
      notAvailable: 'Cette protection est réservée aux commerçants et aux organisateurs.',
      enabledTitle: 'Google Authenticator est activé',
      disabledTitle: "Google Authenticator n'est pas activé",
      start: 'Activer Google Authenticator',
      step1: "1. Scanne ce QR code avec l'application Google Authenticator (ou une application équivalente).",
      manual: 'Ou saisis cette clé à la main :',
      step2: "2. Saisis le code à 6 chiffres affiché par l'application.",
      codeLabel: 'Code à 6 chiffres',
      confirm: 'Confirmer',
      confirming: 'Vérification…',
      recoveryTitle: 'Tes codes de secours',
      recoveryText: "Garde-les en lieu sûr. Chacun ne sert qu'une fois si tu perds ton téléphone. Ils ne seront plus affichés.",
      copy: 'Copier',
      copied: 'Copié',
      download: 'Télécharger',
      saved: "J'ai enregistré mes codes",
      done: 'Terminer',
      password: 'Mot de passe',
      codeOrRecovery: "Code de l'application ou code de secours",
      regenerate: 'Refaire les codes de secours',
      disable: 'Désactiver Google Authenticator',
      disabledOk: 'Google Authenticator est désactivé.',
      loadError: 'Impossible de charger la page.',
      setupError: "Impossible de démarrer l'activation.",
      cancel: 'Annuler',
      loading: 'Chargement…',
      backToSpace: 'Retour à mon espace',
      emailActive: 'Code par e-mail activé',
      emailText: "À chaque connexion, un code à 6 chiffres est envoyé à ton adresse e-mail. Pour plus de sécurité, tu peux utiliser Google Authenticator à la place.",
      switch: 'Utiliser Google Authenticator',
    },
    auth: {
      login: {
        twoFactorTitle: 'Vérification en deux étapes',
        twoFactorLead: 'Saisis le code à 6 chiffres de Google Authenticator.',
        recoveryLead: "Saisis l'un de tes codes de secours.",
        codeLabel: 'Code',
        recoveryLabel: 'Code de secours',
        useRecovery: 'Utiliser un code de secours',
        useApp: "Utiliser l'application",
        verify: 'Valider',
        verifying: 'Vérification…',
        backToLogin: 'Retour',
        emailLead: 'Nous avons envoyé un code à 6 chiffres à {{email}}.',
        resend: 'Renvoyer le code',
        resendIn: 'Renvoyer dans {{s}} s',
        resent: 'Nouveau code envoyé.',
      },
      register: {
        emailSentNote: 'Un lien de vérification a été envoyé à ton e-mail.',
      },
    },
    merchant: { nav: { security: 'Sécurité' } },
    organizer: { nav: { security: 'Sécurité' } },
  },

  en: {
    verification: {
      bannerEmail: 'Verify your e-mail address: a verification link was sent to you.',
      resend: 'Resend the link',
      resent: 'Link sent. Check your inbox.',
      resendError: 'Unable to send the link right now.',
      tooMany: 'Too many requests. Try again later.',
      bannerTwoFactor: 'Turn on Google Authenticator to secure your account.',
      activate: 'Turn on',
      successTitle: 'E-mail verified',
      successText: 'Your e-mail address is confirmed. Thank you!',
      invalidTitle: 'Invalid link',
      invalidText: 'This link is not valid. Ask for a new link from your account.',
      expiredTitle: 'Link expired',
      expiredText: 'This link has expired. Log in to receive a new one.',
      goLogin: 'Go to login',
      goHome: 'Go to the home page',
    },
    twoFactor: {
      title: 'Account security',
      lead: "When you log in, a verification code is asked for: sent by e-mail, or given by Google Authenticator if you turn it on.",
      notAvailable: 'This protection is only for merchants and organizers.',
      enabledTitle: 'Google Authenticator is on',
      disabledTitle: 'Google Authenticator is off',
      start: 'Turn on Google Authenticator',
      step1: '1. Scan this QR code with the Google Authenticator app (or a similar app).',
      manual: 'Or type this key by hand:',
      step2: '2. Enter the 6-digit code shown in the app.',
      codeLabel: '6-digit code',
      confirm: 'Confirm',
      confirming: 'Checking…',
      recoveryTitle: 'Your recovery codes',
      recoveryText: "Keep them somewhere safe. Each one works once if you lose your phone. They won't be shown again.",
      copy: 'Copy',
      copied: 'Copied',
      download: 'Download',
      saved: "I've saved my codes",
      done: 'Finish',
      password: 'Password',
      codeOrRecovery: 'App code or recovery code',
      regenerate: 'Make new recovery codes',
      disable: 'Turn off Google Authenticator',
      disabledOk: 'Google Authenticator is turned off.',
      loadError: 'Unable to load the page.',
      setupError: 'Unable to start the setup.',
      cancel: 'Cancel',
      loading: 'Loading…',
      backToSpace: 'Back to my space',
      emailActive: 'E-mail code is on',
      emailText: 'Each time you log in, a 6-digit code is sent to your e-mail address. For more security, you can use Google Authenticator instead.',
      switch: 'Use Google Authenticator',
    },
    auth: {
      login: {
        twoFactorTitle: 'Two-step verification',
        twoFactorLead: 'Enter the 6-digit code from Google Authenticator.',
        recoveryLead: 'Enter one of your recovery codes.',
        codeLabel: 'Code',
        recoveryLabel: 'Recovery code',
        useRecovery: 'Use a recovery code',
        useApp: 'Use the app',
        verify: 'Confirm',
        verifying: 'Checking…',
        backToLogin: 'Back',
        emailLead: 'We sent a 6-digit code to {{email}}.',
        resend: 'Resend the code',
        resendIn: 'Resend in {{s}} s',
        resent: 'New code sent.',
      },
      register: {
        emailSentNote: 'A verification link was sent to your e-mail.',
      },
    },
    merchant: { nav: { security: 'Security' } },
    organizer: { nav: { security: 'Security' } },
  },

  pt: {
    verification: {
      bannerEmail: 'Confirme seu e-mail: enviamos um link de verificação para você.',
      resend: 'Reenviar o link',
      resent: 'Link enviado. Confira sua caixa de entrada.',
      resendError: 'Não foi possível enviar o link agora.',
      tooMany: 'Muitas solicitações. Tente novamente mais tarde.',
      bannerTwoFactor: 'Ative o Google Authenticator para proteger sua conta.',
      activate: 'Ativar',
      successTitle: 'E-mail confirmado',
      successText: 'Seu endereço de e-mail foi confirmado. Obrigado!',
      invalidTitle: 'Link inválido',
      invalidText: 'Este link não é válido. Peça um novo link no seu espaço.',
      expiredTitle: 'Link expirado',
      expiredText: 'Este link expirou. Entre na sua conta para receber um novo.',
      goLogin: 'Ir para o login',
      goHome: 'Ir para o início',
    },
    twoFactor: {
      title: 'Segurança da conta',
      lead: "Ao entrar, é pedido um código de verificação: enviado por e-mail ou fornecido pelo Google Authenticator, se você o ativar.",
      notAvailable: 'Esta proteção é exclusiva para lojistas e organizadores.',
      enabledTitle: 'O Google Authenticator está ativado',
      disabledTitle: 'O Google Authenticator não está ativado',
      start: 'Ativar o Google Authenticator',
      step1: '1. Escaneie este QR code com o aplicativo Google Authenticator (ou outro equivalente).',
      manual: 'Ou digite esta chave manualmente:',
      step2: '2. Digite o código de 6 dígitos mostrado no aplicativo.',
      codeLabel: 'Código de 6 dígitos',
      confirm: 'Confirmar',
      confirming: 'Verificando…',
      recoveryTitle: 'Seus códigos de recuperação',
      recoveryText: 'Guarde-os em um lugar seguro. Cada um funciona uma única vez se você perder o celular. Eles não serão mostrados novamente.',
      copy: 'Copiar',
      copied: 'Copiado',
      download: 'Baixar',
      saved: 'Já guardei meus códigos',
      done: 'Concluir',
      password: 'Senha',
      codeOrRecovery: 'Código do aplicativo ou código de recuperação',
      regenerate: 'Gerar novos códigos de recuperação',
      disable: 'Desativar o Google Authenticator',
      disabledOk: 'O Google Authenticator foi desativado.',
      loadError: 'Não foi possível carregar a página.',
      setupError: 'Não foi possível iniciar a ativação.',
      cancel: 'Cancelar',
      loading: 'Carregando…',
      backToSpace: 'Voltar ao meu espaço',
      emailActive: 'Código por e-mail ativado',
      emailText: 'A cada login, um código de 6 dígitos é enviado para o seu e-mail. Para mais segurança, você pode usar o Google Authenticator no lugar.',
      switch: 'Usar o Google Authenticator',
    },
    auth: {
      login: {
        twoFactorTitle: 'Verificação em duas etapas',
        twoFactorLead: 'Digite o código de 6 dígitos do Google Authenticator.',
        recoveryLead: 'Digite um dos seus códigos de recuperação.',
        codeLabel: 'Código',
        recoveryLabel: 'Código de recuperação',
        useRecovery: 'Usar um código de recuperação',
        useApp: 'Usar o aplicativo',
        verify: 'Validar',
        verifying: 'Verificando…',
        backToLogin: 'Voltar',
        emailLead: 'Enviamos um código de 6 dígitos para {{email}}.',
        resend: 'Reenviar o código',
        resendIn: 'Reenviar em {{s}} s',
        resent: 'Novo código enviado.',
      },
      register: {
        emailSentNote: 'Enviamos um link de verificação para o seu e-mail.',
      },
    },
    merchant: { nav: { security: 'Segurança' } },
    organizer: { nav: { security: 'Segurança' } },
  },
};

// Fusionne sans écraser ce qui existe déjà
function merge(target, source) {
  for (const [key, value] of Object.entries(source)) {
    if (value && typeof value === 'object') {
      if (typeof target[key] !== 'object' || target[key] === null) target[key] = {};
      merge(target[key], value);
    } else if (!(key in target)) {
      target[key] = value;
    }
  }
}

for (const lang of ['fr', 'en', 'pt']) {
  const file = `${lang}.json`;
  if (!fs.existsSync(file)) {
    console.log(`${file} introuvable : lance le script depuis le dossier des traductions.`);
    continue;
  }
  const data = JSON.parse(fs.readFileSync(file, 'utf-8'));
  fs.copyFileSync(file, `${file}.bak`);
  merge(data, add[lang]);
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n', 'utf-8');
  console.log(`${file} mis à jour (copie : ${file}.bak)`);
}
