// Ajoute les traductions de la page « Statistiques » (merchant.stats) dans fr.json, en.json et pt.json.
// Utilisation : placer ce fichier dans le même dossier que fr.json, en.json et pt.json, puis lancer :
//   node add-stats-translations.mjs
// Le script ne modifie que le bloc merchant.stats ; tout le reste des fichiers est conservé.
// On peut le relancer sans risque : il remplace simplement le bloc par la même version.

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

const STATS = {
  fr: {
    intro: "Suivez l'audience de votre fiche : visites, contacts et avis.",
    periodLabel: 'Période',
    period7d: '7 derniers jours',
    periodMonth: 'Ce mois-ci',
    period6m: '6 derniers mois',
    period12m: '12 derniers mois',
    visits: 'Visites',
    consultations: 'Consultations',
    rating: 'Note moyenne',
    messages: 'Messages',
    hintVisits: 'Nombre de fois où votre fiche a été ouverte (hors vos propres visites).',
    hintConsultations: 'Clics sur « Appeler » et « Envoyer un message » depuis votre fiche.',
    hintRating: 'Moyenne de tous vos avis validés.',
    hintMessages: 'Messages reçus de vos clients pendant la période.',
    vsPrevious: 'par rapport à la période précédente',
    actionsTitle: 'Actions des visiteurs',
    actionsTotal: 'actions',
    actionCalls: 'Appels',
    actionConversations: 'Conversations',
    actionFavorites: 'Favoris',
    actionReviews: 'Avis',
    activityTitle: 'Évolution de votre activité',
    noBusiness: "Inscrivez d'abord votre établissement pour voir vos statistiques.",
  },
  en: {
    intro: "Follow your listing's audience: visits, contacts and reviews.",
    periodLabel: 'Period',
    period7d: 'Last 7 days',
    periodMonth: 'This month',
    period6m: 'Last 6 months',
    period12m: 'Last 12 months',
    visits: 'Visits',
    consultations: 'Contacts',
    rating: 'Average rating',
    messages: 'Messages',
    hintVisits: 'Number of times your listing was opened (your own visits excluded).',
    hintConsultations: 'Clicks on “Call” and “Send a message” from your listing.',
    hintRating: 'Average of all your approved reviews.',
    hintMessages: 'Messages received from your customers during the period.',
    vsPrevious: 'compared with the previous period',
    actionsTitle: 'Visitor actions',
    actionsTotal: 'actions',
    actionCalls: 'Calls',
    actionConversations: 'Conversations',
    actionFavorites: 'Favorites',
    actionReviews: 'Reviews',
    activityTitle: 'Your activity over time',
    noBusiness: 'Register your business first to see your statistics.',
  },
  pt: {
    intro: 'Acompanhe o público da sua ficha: visitas, contatos e avaliações.',
    periodLabel: 'Período',
    period7d: 'Últimos 7 dias',
    periodMonth: 'Este mês',
    period6m: 'Últimos 6 meses',
    period12m: 'Últimos 12 meses',
    visits: 'Visitas',
    consultations: 'Contatos',
    rating: 'Nota média',
    messages: 'Mensagens',
    hintVisits: 'Número de vezes que sua ficha foi aberta (sem contar suas próprias visitas).',
    hintConsultations: 'Cliques em “Ligar” e “Enviar mensagem” a partir da sua ficha.',
    hintRating: 'Média de todas as suas avaliações validadas.',
    hintMessages: 'Mensagens recebidas dos seus clientes durante o período.',
    vsPrevious: 'em relação ao período anterior',
    actionsTitle: 'Ações dos visitantes',
    actionsTotal: 'ações',
    actionCalls: 'Ligações',
    actionConversations: 'Conversas',
    actionFavorites: 'Favoritos',
    actionReviews: 'Avaliações',
    activityTitle: 'Evolução da sua atividade',
    noBusiness: 'Cadastre primeiro seu estabelecimento para ver suas estatísticas.',
  },
};

let ok = true;
for (const lang of Object.keys(STATS)) {
  const file = join(here, `${lang}.json`);
  if (!existsSync(file)) {
    console.error(`✗ ${lang}.json introuvable dans ${here}`);
    ok = false;
    continue;
  }
  const json = JSON.parse(readFileSync(file, 'utf8'));
  json.merchant = json.merchant || {};
  json.merchant.stats = STATS[lang];
  writeFileSync(file, JSON.stringify(json, null, 2) + '\n', 'utf8');
  console.log(`✓ ${lang}.json : merchant.stats ajouté (${Object.keys(STATS[lang]).length} clés)`);
}
if (!ok) process.exitCode = 1;
