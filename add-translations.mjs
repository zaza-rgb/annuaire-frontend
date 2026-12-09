// Ajoute les clés de traduction des pages « Galerie photos » et « Mes avis »
// dans fr.json, en.json et pt.json (sans toucher au reste ni écraser une clé existante).
//
// Utilisation (depuis la racine du projet React) :
//   node add-translations.mjs src/locales
// où « src/locales » est le dossier qui contient fr.json, en.json et pt.json.
// Une copie de sécurité (fr.json.bak, etc.) est créée avant l'écriture.

import fs from 'node:fs';
import path from 'node:path';

const dir = process.argv[2] || '.';

const T = {
  fr: {
    edit: {
      photoPending: "En attente",
      photoRejectedBadge: "Refusée",
    },
    gallery: {
      title: "Galerie photos",
      intro: "Ajoutez des photos facultatives pour présenter votre établissement. Elles s'affichent sur votre fiche une fois validées par l'équipe.",
      pendingNote: "Votre fiche est en attente : ses photos seront validées en même temps qu'elle.",
      noBusiness: "Inscrivez d'abord votre établissement pour ajouter des photos.",
      photos: "photos",
      hint: "Glissez une image ici ou cliquez",
      full: "Vous avez atteint la limite de photos.",
      approved: "Validée",
      enlarge: "Agrandir la photo",
      close: "Fermer",
      prev: "Précédente",
      next: "Suivante",
      cancel: "Annuler",
      delete: "Supprimer",
      deleting: "Suppression…",
      deleted: "Photo supprimée.",
      deleteError: "Suppression impossible.",
      confirmTitle: "Supprimer cette photo ?",
      confirmText: "Elle n'a pas encore été validée. La suppression est définitive.",
      emptyTitle: "Aucune photo pour l'instant",
      emptyText: "Montrez votre vitrine, vos plats ou vos produits : une fiche illustrée donne envie de venir.",
    },
    reviews: {
      intro: "Voici les avis validés sur votre fiche. Répondre à vos clients montre que vous êtes attentif et donne confiance aux futurs visiteurs.",
      noBusiness: "Inscrivez d'abord votre établissement pour recevoir des avis.",
      average: "Note moyenne",
      count: "{{n}} avis",
      distribution: "Répartition des notes",
      toAnswerLabel: "À traiter",
      toAnswer: "avis à répondre",
      rate: "{{n}} % de réponses",
      rateNone: "Aucun avis à traiter",
      filterAll: "Tous",
      filterUnanswered: "Sans réponse",
      filterAnswered: "Avec réponse",
      emptyTitle: "Aucun avis pour l'instant",
      emptyFilter: "Aucun avis dans cette catégorie",
      emptyText: "Les avis validés par l'équipe apparaîtront ici dès qu'un client en aura laissé un.",
      anonymous: "Client",
      noComment: "Note sans commentaire.",
      placeholder: "Remerciez votre client ou apportez une précision…",
      saving: "Envoi…",
      publish: "Publier la réponse",
      yourReply: "Votre réponse",
      confirmDelete: "Supprimer cette réponse ?",
      edit: "Modifier",
      reply: "Répondre",
      prev: "Précédent",
      next: "Suivant",
      pageOf: "Page {{page}} sur {{last}}",
      replySaved: "Réponse publiée.",
      replyError: "Impossible d'enregistrer la réponse.",
      replyDeleted: "Réponse supprimée.",
      deleteError: "Suppression impossible.",
    },
  },

  en: {
    edit: {
      photoPending: "Pending",
      photoRejectedBadge: "Rejected",
    },
    gallery: {
      title: "Photo gallery",
      intro: "Add optional photos to showcase your business. They appear on your listing once approved by the team.",
      pendingNote: "Your listing is pending: its photos will be approved at the same time.",
      noBusiness: "Register your business first to add photos.",
      photos: "photos",
      hint: "Drag an image here or click",
      full: "You have reached the photo limit.",
      approved: "Approved",
      enlarge: "Enlarge photo",
      close: "Close",
      prev: "Previous",
      next: "Next",
      cancel: "Cancel",
      delete: "Delete",
      deleting: "Deleting…",
      deleted: "Photo deleted.",
      deleteError: "Unable to delete.",
      confirmTitle: "Delete this photo?",
      confirmText: "It has not been approved yet. Deletion is permanent.",
      emptyTitle: "No photos yet",
      emptyText: "Show your storefront, your dishes or your products: an illustrated listing makes people want to visit.",
    },
    reviews: {
      intro: "Here are the approved reviews on your listing. Replying to your customers shows you care and builds trust with future visitors.",
      noBusiness: "Register your business first to receive reviews.",
      average: "Average rating",
      count: "{{n}} reviews",
      distribution: "Rating breakdown",
      toAnswerLabel: "To do",
      toAnswer: "reviews to answer",
      rate: "{{n}}% answered",
      rateNone: "No reviews to handle",
      filterAll: "All",
      filterUnanswered: "Unanswered",
      filterAnswered: "Answered",
      emptyTitle: "No reviews yet",
      emptyFilter: "No reviews in this category",
      emptyText: "Reviews approved by the team will appear here as soon as a customer leaves one.",
      anonymous: "Customer",
      noComment: "Rating without a comment.",
      placeholder: "Thank your customer or add a clarification…",
      saving: "Sending…",
      publish: "Publish reply",
      yourReply: "Your reply",
      confirmDelete: "Delete this reply?",
      edit: "Edit",
      reply: "Reply",
      prev: "Previous",
      next: "Next",
      pageOf: "Page {{page}} of {{last}}",
      replySaved: "Reply published.",
      replyError: "Unable to save the reply.",
      replyDeleted: "Reply deleted.",
      deleteError: "Unable to delete.",
    },
  },

  pt: {
    edit: {
      photoPending: "Pendente",
      photoRejectedBadge: "Recusada",
    },
    gallery: {
      title: "Galeria de fotos",
      intro: "Adicione fotos opcionais para apresentar seu estabelecimento. Elas aparecem na sua ficha depois de validadas pela equipe.",
      pendingNote: "Sua ficha está pendente: as fotos serão validadas junto com ela.",
      noBusiness: "Cadastre primeiro seu estabelecimento para adicionar fotos.",
      photos: "fotos",
      hint: "Arraste uma imagem aqui ou clique",
      full: "Você atingiu o limite de fotos.",
      approved: "Validada",
      enlarge: "Ampliar a foto",
      close: "Fechar",
      prev: "Anterior",
      next: "Próxima",
      cancel: "Cancelar",
      delete: "Excluir",
      deleting: "Excluindo…",
      deleted: "Foto excluída.",
      deleteError: "Não foi possível excluir.",
      confirmTitle: "Excluir esta foto?",
      confirmText: "Ela ainda não foi validada. A exclusão é definitiva.",
      emptyTitle: "Nenhuma foto por enquanto",
      emptyText: "Mostre sua fachada, seus pratos ou seus produtos: uma ficha ilustrada dá vontade de visitar.",
    },
    reviews: {
      intro: "Aqui estão as avaliações validadas da sua ficha. Responder aos clientes mostra atenção e dá confiança aos futuros visitantes.",
      noBusiness: "Cadastre primeiro seu estabelecimento para receber avaliações.",
      average: "Nota média",
      count: "{{n}} avaliações",
      distribution: "Distribuição das notas",
      toAnswerLabel: "A tratar",
      toAnswer: "avaliações a responder",
      rate: "{{n}}% respondidas",
      rateNone: "Nenhuma avaliação a tratar",
      filterAll: "Todas",
      filterUnanswered: "Sem resposta",
      filterAnswered: "Com resposta",
      emptyTitle: "Nenhuma avaliação por enquanto",
      emptyFilter: "Nenhuma avaliação nesta categoria",
      emptyText: "As avaliações validadas pela equipe aparecerão aqui assim que um cliente deixar uma.",
      anonymous: "Cliente",
      noComment: "Nota sem comentário.",
      placeholder: "Agradeça ao cliente ou acrescente um esclarecimento…",
      saving: "Enviando…",
      publish: "Publicar a resposta",
      yourReply: "Sua resposta",
      confirmDelete: "Excluir esta resposta?",
      edit: "Editar",
      reply: "Responder",
      prev: "Anterior",
      next: "Próximo",
      pageOf: "Página {{page}} de {{last}}",
      replySaved: "Resposta publicada.",
      replyError: "Não foi possível salvar a resposta.",
      replyDeleted: "Resposta excluída.",
      deleteError: "Não foi possível excluir.",
    },
  },
};

// Fusion : une clé déjà présente n'est jamais écrasée
function merge(target, source) {
  for (const [key, value] of Object.entries(source)) {
    if (value && typeof value === 'object') {
      if (!target[key] || typeof target[key] !== 'object') target[key] = {};
      merge(target[key], value);
    } else if (!(key in target)) {
      target[key] = value;
    }
  }
}

for (const lang of ['fr', 'en', 'pt']) {
  const file = path.join(dir, `${lang}.json`);
  if (!fs.existsSync(file)) {
    console.error(`✗ ${file} introuvable (donne le bon dossier en argument)`);
    process.exitCode = 1;
    continue;
  }
  const raw = fs.readFileSync(file, 'utf8');
  const data = JSON.parse(raw);
  if (!data.merchant) data.merchant = {};

  fs.writeFileSync(`${file}.bak`, raw);
  merge(data.merchant, {
    edit: T[lang].edit,
    gallery: T[lang].gallery,
    reviews: T[lang].reviews,
  });
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
  console.log(`✓ ${file} mis à jour (copie : ${lang}.json.bak)`);
}
