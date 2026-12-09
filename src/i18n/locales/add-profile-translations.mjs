// À copier dans src/i18n/locales/ puis à lancer : node add-profile-translations.mjs
// Ajoute (ou met à jour) profile.organizer.* et complète organizer.form.* dans fr.json, en.json et pt.json sans toucher au reste.
// Hypothèse : les fichiers s'appellent fr.json, en.json, pt.json dans ce dossier. Sinon, adapter FILES.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const FILES = { fr: 'fr.json', en: 'en.json', pt: 'pt.json' };

const T = {
  fr: {
    title: "Profil de l'organisation",
    intro: "Renseignez votre organisation pour pouvoir soumettre des événements.",
    loading: 'Chargement du profil…',
    retry: 'Réessayer',
    status: {
      complete: 'Profil complet.',
      incomplete: 'Profil à compléter.',
      missingIntro: 'Encore à remplir :',
      progress: '{{done}} sur {{total}} champs obligatoires remplis',
    },
    missing: {
      organization_name: "nom de l'organisation",
      organizer_type: "type d'organisateur",
      phone: 'téléphone',
      city: 'ville',
      description: 'description',
    },
    fields: {
      organization_name: {
        label: "Nom de l'organisation",
        hint: 'Différent du nom de votre compte.',
        placeholder: "Ex. : Association Racines d'Afrique",
      },
      organizer_type: {
        label: 'Vous organisez en tant que',
        options: {
          individual: 'Particulier',
          association: 'Association',
          business: 'Entreprise',
          church_or_community: 'Église ou communauté',
        },
      },
      phone: {
        label: 'Téléphone',
        hint: "Numéro brésilien : +55 puis 10 ou 11 chiffres. Il n'est pas vérifié par SMS.",
      },
      whatsapp: {
        label: 'WhatsApp (facultatif)',
        hint: 'Même format que le téléphone.',
      },
      city: { label: 'Ville', placeholder: 'São Paulo' },
      description: {
        label: 'Description',
        hint: 'Présentez votre organisation et les événements que vous organisez.',
        counter: '{{current}} / {{max}}',
      },
      logo: {
        label: 'Logo (facultatif)',
        hint: 'JPG, PNG ou WebP, 2 Mo au maximum.',
        choose: 'Choisir un logo',
        change: 'Changer le logo',
        remove: 'Retirer le logo',
      },
    },
    sections: { identity: 'Votre organisation', contact: 'Contact', presentation: 'Présentation' },
    save: 'Enregistrer le profil',
    saving: 'Enregistrement…',
    saved: 'Profil enregistré.',
    errors: {
      required: 'Ce champ est obligatoire.',
      phone: 'Entrez +55 suivi de 10 ou 11 chiffres.',
      tooLong: '1 000 caractères au maximum.',
      logoType: 'Choisissez une image JPG, PNG ou WebP.',
      logoSize: 'Le logo dépasse 2 Mo.',
      fixFields: 'Corrigez les champs signalés.',
      generic: "Impossible d'enregistrer le profil. Réessayez.",
      load: 'Impossible de charger le profil.',
    },
  },

  en: {
    title: 'Organization profile',
    intro: 'Fill in your organization details so you can submit events.',
    loading: 'Loading profile…',
    retry: 'Try again',
    status: {
      complete: 'Profile complete.',
      incomplete: 'Profile incomplete.',
      missingIntro: 'Still to fill in:',
      progress: '{{done}} of {{total}} required fields filled in',
    },
    missing: {
      organization_name: 'organization name',
      organizer_type: 'organizer type',
      phone: 'phone',
      city: 'city',
      description: 'description',
    },
    fields: {
      organization_name: {
        label: 'Organization name',
        hint: 'Separate from your account name.',
        placeholder: 'E.g. Roots of Africa Association',
      },
      organizer_type: {
        label: 'You organize as',
        options: {
          individual: 'Individual',
          association: 'Association',
          business: 'Business',
          church_or_community: 'Church or community',
        },
      },
      phone: {
        label: 'Phone',
        hint: 'Brazilian number: +55 followed by 10 or 11 digits. It is not verified by SMS.',
      },
      whatsapp: {
        label: 'WhatsApp (optional)',
        hint: 'Same format as the phone number.',
      },
      city: { label: 'City', placeholder: 'São Paulo' },
      description: {
        label: 'Description',
        hint: 'Introduce your organization and the events you run.',
        counter: '{{current}} / {{max}}',
      },
      logo: {
        label: 'Logo (optional)',
        hint: 'JPG, PNG or WebP, 2 MB maximum.',
        choose: 'Choose a logo',
        change: 'Change logo',
        remove: 'Remove logo',
      },
    },
    sections: { identity: 'Your organization', contact: 'Contact', presentation: 'About' },
    save: 'Save profile',
    saving: 'Saving…',
    saved: 'Profile saved.',
    errors: {
      required: 'This field is required.',
      phone: 'Enter +55 followed by 10 or 11 digits.',
      tooLong: '1,000 characters maximum.',
      logoType: 'Choose a JPG, PNG or WebP image.',
      logoSize: 'The logo is larger than 2 MB.',
      fixFields: 'Fix the highlighted fields.',
      generic: 'Could not save the profile. Try again.',
      load: 'Could not load the profile.',
    },
  },

  pt: {
    title: 'Perfil da organização',
    intro: 'Preencha os dados da sua organização para poder enviar eventos.',
    loading: 'Carregando o perfil…',
    retry: 'Tentar novamente',
    status: {
      complete: 'Perfil completo.',
      incomplete: 'Perfil incompleto.',
      missingIntro: 'Ainda falta preencher:',
      progress: '{{done}} de {{total}} campos obrigatórios preenchidos',
    },
    missing: {
      organization_name: 'nome da organização',
      organizer_type: 'tipo de organizador',
      phone: 'telefone',
      city: 'cidade',
      description: 'descrição',
    },
    fields: {
      organization_name: {
        label: 'Nome da organização',
        hint: 'Diferente do nome da sua conta.',
        placeholder: 'Ex.: Associação Raízes da África',
      },
      organizer_type: {
        label: 'Você organiza como',
        options: {
          individual: 'Pessoa física',
          association: 'Associação',
          business: 'Empresa',
          church_or_community: 'Igreja ou comunidade',
        },
      },
      phone: {
        label: 'Telefone',
        hint: 'Número brasileiro: +55 seguido de 10 ou 11 dígitos. Não é verificado por SMS.',
      },
      whatsapp: {
        label: 'WhatsApp (opcional)',
        hint: 'Mesmo formato do telefone.',
      },
      city: { label: 'Cidade', placeholder: 'São Paulo' },
      description: {
        label: 'Descrição',
        hint: 'Apresente a sua organização e os eventos que você realiza.',
        counter: '{{current}} / {{max}}',
      },
      logo: {
        label: 'Logo (opcional)',
        hint: 'JPG, PNG ou WebP, no máximo 2 MB.',
        choose: 'Escolher um logo',
        change: 'Trocar o logo',
        remove: 'Remover o logo',
      },
    },
    sections: { identity: 'Sua organização', contact: 'Contato', presentation: 'Apresentação' },
    save: 'Salvar perfil',
    saving: 'Salvando…',
    saved: 'Perfil salvo.',
    errors: {
      required: 'Este campo é obrigatório.',
      phone: 'Digite +55 seguido de 10 ou 11 dígitos.',
      tooLong: 'No máximo 1.000 caracteres.',
      logoType: 'Escolha uma imagem JPG, PNG ou WebP.',
      logoSize: 'O logo ultrapassa 2 MB.',
      fixFields: 'Corrija os campos indicados.',
      generic: 'Não foi possível salvar o perfil. Tente novamente.',
      load: 'Não foi possível carregar o perfil.',
    },
  },
};

// Textes ajoutés à EventForm.jsx (organizer.form.*) : étapes à terminer avant de soumettre un événement.
const FORM = {
  fr: {
    missingTitle: 'Avant de soumettre un événement, terminez ces étapes.',
    missingEmail: "Vérifiez votre adresse e-mail grâce au lien que nous vous avons envoyé.",
    resendLink: 'Renvoyer le lien',
    resentOk: 'Lien envoyé.',
    resentLimit: 'Trop de demandes. Réessayez dans une heure.',
    resentError: 'Envoi impossible pour le moment.',
    missingSecurity: 'Mettez en place votre double authentification',
    missingProfile: 'Complétez le profil de votre organisation',
    pending: 'Votre compte est en attente de validation par un administrateur.',
  },
  en: {
    missingTitle: 'Before submitting an event, complete these steps.',
    missingEmail: 'Verify your email address using the link we sent you.',
    resendLink: 'Resend the link',
    resentOk: 'Link sent.',
    resentLimit: 'Too many requests. Try again in an hour.',
    resentError: 'Could not send it right now.',
    missingSecurity: 'Set up your two-step verification',
    missingProfile: 'Complete your organization profile',
    pending: 'Your account is waiting for an administrator to approve it.',
  },
  pt: {
    missingTitle: 'Antes de enviar um evento, conclua estas etapas.',
    missingEmail: 'Confirme o seu e-mail pelo link que enviamos.',
    resendLink: 'Reenviar o link',
    resentOk: 'Link enviado.',
    resentLimit: 'Muitas solicitações. Tente novamente em uma hora.',
    resentError: 'Não foi possível enviar agora.',
    missingSecurity: 'Configure a sua verificação em duas etapas',
    missingProfile: 'Complete o perfil da sua organização',
    pending: 'Sua conta está aguardando a aprovação de um administrador.',
  },
};

// Menu et écran d'attente de l'espace organisateur : organizer.nav.profile et organizer.pending.profile*.
const NAV = {
  fr: {
    nav: { profile: 'Profil' },
    gate: {
      text: 'Ton compte est validé. Complète le profil de ton organisation pour accéder à ton espace.',
      locked: 'Disponible après avoir complété le profil',
    },
    pending: {
      profileTitle: "Compléter le profil de ton organisation",
      profileDone: "Profil de l'organisation complet",
      profileText: 'Nom, type, téléphone, ville et description : ils sont nécessaires pour soumettre un événement.',
      goProfile: 'Ouvrir le profil',
    },
  },
  en: {
    nav: { profile: 'Profile' },
    gate: {
      text: 'Your account is approved. Complete your organization profile to access your space.',
      locked: 'Available once your profile is complete',
    },
    pending: {
      profileTitle: 'Complete your organization profile',
      profileDone: 'Organization profile complete',
      profileText: 'Name, type, phone, city and description are required to submit an event.',
      goProfile: 'Open profile',
    },
  },
  pt: {
    nav: { profile: 'Perfil' },
    gate: {
      text: 'Sua conta foi aprovada. Complete o perfil da sua organização para acessar o seu espaço.',
      locked: 'Disponível após completar o perfil',
    },
    pending: {
      profileTitle: 'Complete o perfil da sua organização',
      profileDone: 'Perfil da organização completo',
      profileText: 'Nome, tipo, telefone, cidade e descrição são necessários para enviar um evento.',
      goProfile: 'Abrir o perfil',
    },
  },
};

for (const [lang, file] of Object.entries(FILES)) {
  const full = path.join(dir, file);
  if (!fs.existsSync(full)) {
    console.warn(`Fichier introuvable, ignoré : ${file}`);
    continue;
  }
  const json = JSON.parse(fs.readFileSync(full, 'utf8'));
  json.profile = json.profile ?? {};
  json.profile.organizer = T[lang];
  json.organizer = json.organizer ?? {};
  json.organizer.form = { ...(json.organizer.form ?? {}), ...FORM[lang] };
  json.organizer.nav = { ...(json.organizer.nav ?? {}), ...NAV[lang].nav };
  json.organizer.gate = { ...(json.organizer.gate ?? {}), ...NAV[lang].gate };
  json.organizer.pending = { ...(json.organizer.pending ?? {}), ...NAV[lang].pending };
  fs.writeFileSync(full, JSON.stringify(json, null, 2) + '\n', 'utf8');
  console.log(`OK : profile.organizer, organizer.form, organizer.nav et organizer.pending (compléments) à jour dans ${file}`);
}
