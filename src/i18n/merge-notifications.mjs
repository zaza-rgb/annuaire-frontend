// Ajoute (ou remplace) le bloc merchant.notifications dans fr.json, en.json et pt.json.
// À lancer depuis le dossier src\i18n\locales :  node merge-notifications.mjs
// Les autres clés ne sont pas touchées. On peut le relancer sans risque.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2] || process.cwd();

const TRANSLATIONS = {
  fr: {
    intro:
      "Suivez ce qui se passe sur votre fiche : nouveaux avis, décisions de l'équipe sur votre fiche et vos photos, réponses à vos demandes.",
    filterLabel: 'Filtrer les notifications',
    filter: { all: 'Toutes', unread: 'Non lues' },
    markAll: 'Tout marquer comme lu',
    loading: 'Chargement…',
    loadError: 'Impossible de charger vos notifications.',
    actionError: "L'action a échoué. Réessayez.",
    empty: "Aucune notification pour l'instant. Elles apparaîtront ici dès qu'il se passera quelque chose sur votre fiche.",
    emptyUnread: 'Tout est lu. Aucune nouvelle notification.',
    unreadLabel: 'Non lue',
    today: "Aujourd'hui",
    yesterday: 'Hier',
    links: { reviews: 'Voir mes avis', gallery: 'Voir la galerie', business: 'Voir ma fiche' },
    prev: 'Précédent',
    next: 'Suivant',
    pageOf: 'Page {{page}} sur {{last}}',
    kinds: {
      review_created: 'Nouvel avis sur « {{business_name}} » : {{rating}} sur 5.',
      business_approved: "Votre fiche « {{business_name}} » a été validée. Elle est maintenant visible dans l'annuaire.",
      business_rejected: 'Votre fiche « {{business_name}} » a été refusée. Modifiez-la puis contactez-nous si besoin.',
      photo_approved: 'Une photo de « {{business_name}} » a été validée.',
      photo_rejected: 'Une photo de « {{business_name}} » a été refusée.',
      claim_approved:
        'Votre demande de revendication de « {{business_name}} » a été acceptée. Vous en êtes maintenant le propriétaire.',
      claim_rejected: 'Votre demande de revendication de « {{business_name}} » a été refusée.',
      unknown: 'Nouvelle notification.',
    },
  },
  en: {
    intro:
      "Keep track of what happens on your listing: new reviews, the team's decisions on your listing and photos, and answers to your requests.",
    filterLabel: 'Filter notifications',
    filter: { all: 'All', unread: 'Unread' },
    markAll: 'Mark all as read',
    loading: 'Loading…',
    loadError: 'Unable to load your notifications.',
    actionError: 'The action failed. Try again.',
    empty: 'No notifications yet. They will appear here as soon as something happens on your listing.',
    emptyUnread: 'All caught up. No new notifications.',
    unreadLabel: 'Unread',
    today: 'Today',
    yesterday: 'Yesterday',
    links: { reviews: 'View my reviews', gallery: 'View the gallery', business: 'View my listing' },
    prev: 'Previous',
    next: 'Next',
    pageOf: 'Page {{page}} of {{last}}',
    kinds: {
      review_created: 'New review on “{{business_name}}”: {{rating}} out of 5.',
      business_approved: 'Your listing “{{business_name}}” has been approved. It is now visible in the directory.',
      business_rejected: 'Your listing “{{business_name}}” was rejected. Edit it, then contact us if needed.',
      photo_approved: 'A photo of “{{business_name}}” has been approved.',
      photo_rejected: 'A photo of “{{business_name}}” was rejected.',
      claim_approved: 'Your claim for “{{business_name}}” has been accepted. You are now its owner.',
      claim_rejected: 'Your claim for “{{business_name}}” was rejected.',
      unknown: 'New notification.',
    },
  },
  pt: {
    intro:
      'Acompanhe o que acontece na sua ficha: novas avaliações, decisões da equipe sobre sua ficha e suas fotos, respostas às suas solicitações.',
    filterLabel: 'Filtrar notificações',
    filter: { all: 'Todas', unread: 'Não lidas' },
    markAll: 'Marcar tudo como lido',
    loading: 'Carregando…',
    loadError: 'Não foi possível carregar suas notificações.',
    actionError: 'A ação falhou. Tente novamente.',
    empty: 'Nenhuma notificação por enquanto. Elas aparecerão aqui assim que algo acontecer na sua ficha.',
    emptyUnread: 'Tudo lido. Nenhuma notificação nova.',
    unreadLabel: 'Não lida',
    today: 'Hoje',
    yesterday: 'Ontem',
    links: { reviews: 'Ver minhas avaliações', gallery: 'Ver a galeria', business: 'Ver minha ficha' },
    prev: 'Anterior',
    next: 'Próximo',
    pageOf: 'Página {{page}} de {{last}}',
    kinds: {
      review_created: 'Nova avaliação em “{{business_name}}”: {{rating}} de 5.',
      business_approved: 'Sua ficha “{{business_name}}” foi validada. Ela já está visível no guia.',
      business_rejected: 'Sua ficha “{{business_name}}” foi recusada. Edite-a e fale conosco se precisar.',
      photo_approved: 'Uma foto de “{{business_name}}” foi validada.',
      photo_rejected: 'Uma foto de “{{business_name}}” foi recusada.',
      claim_approved: 'Sua solicitação de reivindicação de “{{business_name}}” foi aceita. Você agora é o proprietário.',
      claim_rejected: 'Sua solicitação de reivindicação de “{{business_name}}” foi recusada.',
      unknown: 'Nova notificação.',
    },
  },
};

for (const [lang, block] of Object.entries(TRANSLATIONS)) {
  const file = join(dir, `${lang}.json`);
  if (!existsSync(file)) {
    console.error(`Fichier introuvable : ${file}`);
    process.exitCode = 1;
    continue;
  }
  // On retire un éventuel BOM (octet invisible ajouté par certains éditeurs / PowerShell)
  const raw = readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  const json = JSON.parse(raw);
  json.merchant = json.merchant || {};
  json.merchant.notifications = block;
  writeFileSync(file, JSON.stringify(json, null, 2) + '\n', 'utf8');
  console.log(`${lang}.json : merchant.notifications ajouté.`);
}
