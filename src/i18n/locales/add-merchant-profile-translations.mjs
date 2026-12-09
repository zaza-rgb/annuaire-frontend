// Ajoute les traductions du profil commerçant (lot C) dans fr.json, en.json et pt.json.
// À placer dans src/i18n/locales/ puis à lancer depuis ce dossier :
//   node add-merchant-profile-translations.mjs
// Les clés existantes sont conservées ; seules les clés ci-dessous sont ajoutées ou mises à jour,
// donc le script peut être relancé sans risque.

import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = dirname(fileURLToPath(import.meta.url));

const T = {
  fr: {
    merchant: {
      nav: { profile: 'Profil' },
    },
    profile: {
      merchant: {
        title: 'Profil commerçant',
        intro:
          'Ces informations sont demandées une seule fois. Elles sont nécessaires pour créer votre fiche.',
        loading: 'Chargement du profil…',
        retry: 'Réessayer',
        save: 'Enregistrer',
        saving: 'Enregistrement…',
        saved: 'Profil enregistré.',
        backToDashboard: 'Retour au tableau de bord',
        status: {
          complete: 'Profil complet',
          incomplete: 'Profil incomplet',
          progress: '{{done}} sur {{total}} champs obligatoires remplis',
          missingIntro: 'Il reste à remplir :',
        },
        sections: {
          identity: 'Votre activité',
          contact: 'Contact',
          presentation: 'Présentation',
        },
        fields: {
          seller_type: {
            label: 'Vous vendez en tant que',
            options: { individual: 'Particulier', company: 'Entreprise' },
          },
          tax_id: {
            label: 'CPF ou CNPJ',
            hint: 'Facultatif.',
            placeholder: 'CPF ou CNPJ',
          },
          phone: {
            label: 'Téléphone',
            hint: 'Numéro brésilien commençant par +55, avec l’indicatif régional.',
          },
          whatsapp: {
            label: 'WhatsApp',
            hint: 'Facultatif. Même format que le téléphone.',
          },
          city: { label: 'Ville', placeholder: 'São Paulo' },
          description: {
            label: 'Présentez-vous',
            hint: 'Facultatif. Quelques phrases sur vous et votre activité.',
            counter: '{{current}} / {{max}} caractères',
          },
        },
        missing: {
          seller_type: 'type de vendeur',
          phone: 'téléphone',
          city: 'ville',
        },
        errors: {
          required: 'Ce champ est obligatoire.',
          phone: 'Entrez un numéro brésilien : +55, puis 10 ou 11 chiffres.',
          tooLong: 'Ce texte est trop long.',
          fixFields: 'Corrigez les champs signalés.',
          generic: 'Le profil n’a pas pu être enregistré. Réessayez.',
          load: 'Impossible de charger le profil.',
        },
        banner: {
          title: 'Votre profil est incomplet',
          text: 'Ajoutez votre type de vendeur, votre téléphone et votre ville : ils sont nécessaires pour créer votre fiche.',
          cta: 'Compléter mon profil',
        },
      },
    },
  },

  en: {
    merchant: {
      nav: { profile: 'Profile' },
    },
    profile: {
      merchant: {
        title: 'Seller profile',
        intro: 'We ask for this information only once. You need it to create your listing.',
        loading: 'Loading your profile…',
        retry: 'Try again',
        save: 'Save',
        saving: 'Saving…',
        saved: 'Profile saved.',
        backToDashboard: 'Back to the dashboard',
        status: {
          complete: 'Profile complete',
          incomplete: 'Profile incomplete',
          progress: '{{done}} of {{total}} required fields filled in',
          missingIntro: 'Still to fill in:',
        },
        sections: {
          identity: 'Your business',
          contact: 'Contact',
          presentation: 'About you',
        },
        fields: {
          seller_type: {
            label: 'You sell as',
            options: { individual: 'Individual', company: 'Company' },
          },
          tax_id: {
            label: 'CPF or CNPJ',
            hint: 'Optional.',
            placeholder: 'CPF or CNPJ',
          },
          phone: {
            label: 'Phone',
            hint: 'Brazilian number starting with +55, including the area code.',
          },
          whatsapp: {
            label: 'WhatsApp',
            hint: 'Optional. Same format as the phone number.',
          },
          city: { label: 'City', placeholder: 'São Paulo' },
          description: {
            label: 'Tell us about yourself',
            hint: 'Optional. A few sentences about you and your business.',
            counter: '{{current}} / {{max}} characters',
          },
        },
        missing: {
          seller_type: 'seller type',
          phone: 'phone',
          city: 'city',
        },
        errors: {
          required: 'This field is required.',
          phone: 'Enter a Brazilian number: +55, then 10 or 11 digits.',
          tooLong: 'This text is too long.',
          fixFields: 'Please fix the highlighted fields.',
          generic: 'Your profile could not be saved. Please try again.',
          load: 'Could not load your profile.',
        },
        banner: {
          title: 'Your profile is incomplete',
          text: 'Add your seller type, phone number and city: you need them to create your listing.',
          cta: 'Complete my profile',
        },
      },
    },
  },

  pt: {
    merchant: {
      nav: { profile: 'Perfil' },
    },
    profile: {
      merchant: {
        title: 'Perfil do comerciante',
        intro:
          'Pedimos essas informações uma única vez. Elas são necessárias para criar a sua ficha.',
        loading: 'Carregando o perfil…',
        retry: 'Tentar de novo',
        save: 'Salvar',
        saving: 'Salvando…',
        saved: 'Perfil salvo.',
        backToDashboard: 'Voltar ao painel',
        status: {
          complete: 'Perfil completo',
          incomplete: 'Perfil incompleto',
          progress: '{{done}} de {{total}} campos obrigatórios preenchidos',
          missingIntro: 'Falta preencher:',
        },
        sections: {
          identity: 'Sua atividade',
          contact: 'Contato',
          presentation: 'Apresentação',
        },
        fields: {
          seller_type: {
            label: 'Você vende como',
            options: { individual: 'Pessoa física', company: 'Empresa' },
          },
          tax_id: {
            label: 'CPF ou CNPJ',
            hint: 'Facultativo.',
            placeholder: 'CPF ou CNPJ',
          },
          phone: {
            label: 'Telefone',
            hint: 'Número brasileiro começando com +55, com o DDD.',
          },
          whatsapp: {
            label: 'WhatsApp',
            hint: 'Facultativo. Mesmo formato do telefone.',
          },
          city: { label: 'Cidade', placeholder: 'São Paulo' },
          description: {
            label: 'Apresente-se',
            hint: 'Facultativo. Algumas frases sobre você e a sua atividade.',
            counter: '{{current}} / {{max}} caracteres',
          },
        },
        missing: {
          seller_type: 'tipo de vendedor',
          phone: 'telefone',
          city: 'cidade',
        },
        errors: {
          required: 'Este campo é obrigatório.',
          phone: 'Informe um número brasileiro: +55 e depois 10 ou 11 dígitos.',
          tooLong: 'Este texto é longo demais.',
          fixFields: 'Corrija os campos indicados.',
          generic: 'Não foi possível salvar o perfil. Tente de novo.',
          load: 'Não foi possível carregar o perfil.',
        },
        banner: {
          title: 'Seu perfil está incompleto',
          text: 'Adicione o tipo de vendedor, o telefone e a cidade: eles são necessários para criar a sua ficha.',
          cta: 'Completar meu perfil',
        },
      },
    },
  },
};

// Fusion récursive : les objets sont fusionnés, le reste est remplacé.
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
function merge(target, source) {
  for (const [key, value] of Object.entries(source)) {
    if (isObj(value)) {
      if (!isObj(target[key])) target[key] = {};
      merge(target[key], value);
    } else {
      target[key] = value;
    }
  }
  return target;
}

let failed = false;
for (const lang of Object.keys(T)) {
  const file = join(dir, `${lang}.json`);
  if (!existsSync(file)) {
    console.error(`✗ ${lang}.json introuvable dans ${dir}`);
    failed = true;
    continue;
  }
  const raw = readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  let json;
  try {
    json = JSON.parse(raw);
  } catch (e) {
    console.error(`✗ ${lang}.json n'est pas un JSON valide : ${e.message}`);
    failed = true;
    continue;
  }
  merge(json, T[lang]);
  writeFileSync(file, JSON.stringify(json, null, 2) + '\n', 'utf8');
  console.log(`✓ ${lang}.json mis à jour`);
}

if (failed) {
  const found = readdirSync(dir).filter((f) => f.endsWith('.json'));
  console.error(`Fichiers .json trouvés dans ce dossier : ${found.join(', ') || 'aucun'}`);
  process.exit(1);
}
