import { UiIconName, formatMru } from 'ui';
import { monthOnly } from '../cash/dates';
import { ContentKind, TodoItem } from './dashboard.models';

/** Destination d'un élément « À faire » : l'écran où il se traite (SC-002, research R-03). */
export interface TodoTarget {
  route: string[];
  query?: Record<string, string>;
}

/** Présentation d'un élément : textes français, icône, ton et destination. */
export interface TodoView {
  title: string;
  detail: string;
  /** Verbe du bouton desktop (« Lire », « Traduire »…). */
  verb: string;
  icon: UiIconName;
  tone: 'blue' | 'warning' | 'neutral' | 'error';
  target: TodoTarget;
}

const KIND_LABEL: Record<ContentKind, string> = {
  ACTION: 'Actions',
  NEWS: 'Actualités',
  ABOUT: 'Qui sommes-nous',
  HERO: 'Page d’accueil',
  FINDINGS: 'Constat et résultats',
};

function plural(count: number, one: string, many: string): string {
  return `${count} ${count > 1 ? many : one}`;
}

/** Titres en détail : les trois premiers, puis « … » s'il y en a d'autres. */
function titles(item: TodoItem): string {
  const shown = item.titles.join(' · ');
  return item.count > item.titles.length ? `${shown} · …` : shown;
}

/** Écran d'un contenu : l'éditeur s'il est seul, sinon la liste ; les contenus uniques ont leur écran. */
function contentTarget(item: TodoItem): TodoTarget {
  switch (item.kind) {
    case 'ACTION':
      return { route: item.itemId ? ['/actions', item.itemId, 'edit'] : ['/actions'] };
    case 'NEWS':
      return { route: item.itemId ? ['/news', item.itemId] : ['/news'] };
    case 'ABOUT':
      return { route: ['/about'] };
    case 'HERO':
      return { route: ['/home-page'] };
    default:
      return { route: ['/findings'] };
  }
}

function contentDetail(item: TodoItem): string {
  const kind = KIND_LABEL[item.kind ?? 'FINDINGS'];
  return item.kind === 'ACTION' || item.kind === 'NEWS' ? `${kind} · ${titles(item)}` : kind;
}

/** Textes et lien d'un élément (FR-007). */
export function todoView(item: TodoItem): TodoView {
  const n = item.count;
  switch (item.type) {
    case 'NEW_MESSAGES':
      return {
        title: plural(n, 'nouveau message', 'nouveaux messages'),
        detail: 'Formulaire de contact',
        verb: 'Lire',
        icon: 'mail',
        tone: 'blue',
        target: { route: ['/messages'] },
      };
    case 'MISSING_ARABIC':
      return {
        title: plural(n, 'traduction arabe manquante', 'traductions arabes manquantes'),
        detail: contentDetail(item),
        verb: 'Traduire',
        icon: 'chat',
        tone: 'warning',
        target: contentTarget(item),
      };
    case 'DRAFTS':
      return {
        title:
          item.kind === 'HERO' || item.kind === 'FINDINGS'
            ? 'Modifications non publiées'
            : plural(n, 'brouillon à publier', 'brouillons à publier'),
        detail: contentDetail(item),
        verb: 'Relire',
        icon: 'list',
        tone: 'neutral',
        target: contentTarget(item),
      };
    case 'SETTINGS_TO_COMPLETE':
      return {
        title: plural(n, 'paramètre à renseigner', 'paramètres à renseigner'),
        detail: item.titles.length ? `Paramètres › ${titles(item)}` : 'Paramètres du site',
        verb: 'Renseigner',
        icon: 'settings',
        tone: 'error',
        target: { route: ['/settings'] },
      };
    case 'FIGURES_TO_CONFIRM':
      return {
        title: plural(n, 'chiffre à confirmer', 'chiffres à confirmer'),
        detail: 'Constat et résultats',
        verb: 'Confirmer',
        icon: 'chart',
        tone: 'warning',
        target: { route: ['/findings'] },
      };
    case 'EXPENSES_TO_VALIDATE':
      return {
        title: plural(n, 'opération à valider', 'opérations à valider'),
        detail: `Caisse · ${formatMru(item.amount ?? 0)} MRU en attente`,
        verb: 'Valider',
        icon: 'cash',
        tone: 'warning',
        target: { route: ['/cash'], query: { status: 'PENDING' } },
      };
    case 'REJECTED_EXPENSES':
      return {
        title: plural(n, 'dépense rejetée à corriger', 'dépenses rejetées à corriger'),
        detail: 'Caisse · à corriger ou à annuler',
        verb: 'Corriger',
        icon: 'warning',
        tone: 'error',
        target: { route: ['/cash'], query: { status: 'REJECTED' } },
      };
    case 'LATE_DUES':
      return {
        title: plural(n, 'cotisation en retard', 'cotisations en retard'),
        detail: `Cotisations · exercice ${item.period ?? ''}`.trim(),
        verb: 'Voir',
        icon: 'member-check',
        tone: 'warning',
        target: { route: ['/dues'], query: { status: 'LATE' } },
      };
    case 'DUES_TO_REMIND':
      return {
        title: `Relancer ${plural(n, 'cotisation', 'cotisations')}`,
        detail: `${formatMru(item.amount ?? 0)} MRU en retard ou partiels`,
        verb: 'Relancer',
        icon: 'cash',
        tone: 'warning',
        target: { route: ['/dues/remind'] },
      };
    case 'MONTH_TO_CLOSE':
      return {
        title: `Clôturer ${monthOnly(item.period!)}`,
        detail: `${plural(n, 'opération', 'opérations')}, ${
          item.amount === null || item.amount === undefined
            ? 'caisse pas encore comptée'
            : `écart de caisse ${formatMru(item.amount)} MRU`
        }`,
        verb: 'Contrôler',
        icon: 'list',
        tone: 'blue',
        target: { route: ['/cash/closing'] },
      };
    case 'CARDS_TO_GENERATE':
      return {
        title: `Générer ${plural(n, 'carte de membre', 'cartes de membre')}`,
        detail: 'Pour les membres à jour ou exemptés',
        verb: 'Générer',
        icon: 'id-card',
        tone: 'blue',
        target: { route: ['/cards'] },
      };
    case 'DONATION_NUMBERS':
      return {
        title:
          n > 1
            ? `Ajouter les numéros ${item.titles.join(' et ')}`
            : `Ajouter le numéro ${item.titles[0]}`,
        detail: 'Le bloc « Faire un don » affiche encore des repères',
        verb: 'Compléter',
        icon: 'settings',
        tone: 'error',
        target: { route: ['/settings'] },
      };
  }
}

/** Natures propres à l'ordinateur : la liste du téléphone ne change pas (SPEC 030, hors lot). */
const DESKTOP_ONLY: TodoItem['type'][] = [
  'MONTH_TO_CLOSE',
  'DUES_TO_REMIND',
  'CARDS_TO_GENERATE',
  'DONATION_NUMBERS',
];

export function phoneTodo(items: TodoItem[]): TodoItem[] {
  return items.filter((item) => !DESKTOP_ONLY.includes(item.type));
}

/** Du plus urgent au moins urgent (SPEC 030, FR-008). */
function rank(item: TodoItem): number {
  const order: TodoItem['type'][] = [
    'EXPENSES_TO_VALIDATE',
    'REJECTED_EXPENSES',
    'MONTH_TO_CLOSE',
    'NEW_MESSAGES',
    'DRAFTS',
    'DUES_TO_REMIND',
    'CARDS_TO_GENERATE',
    'DONATION_NUMBERS',
    'SETTINGS_TO_COMPLETE',
    'FIGURES_TO_CONFIRM',
    'MISSING_ARABIC',
  ];
  return order.indexOf(item.type);
}

/** Icônes de la planche `BO-PC-Accueil` ; le ton y est unique, posé par l'écran. */
const DESKTOP_ICONS: Partial<Record<TodoItem['type'], UiIconName>> = {
  EXPENSES_TO_VALIDATE: 'wallet',
  REJECTED_EXPENSES: 'wallet',
  MONTH_TO_CLOSE: 'wallet',
  DRAFTS: 'file',
  DUES_TO_REMIND: 'whatsapp',
  CARDS_TO_GENERATE: 'file',
  FIGURES_TO_CONFIRM: 'file',
  MISSING_ARABIC: 'file',
};

/** « Dialla Camara », « Dialla Camara et Salou Camara », « A, B et C ». */
function names(list: string[]): string {
  return list.length > 1 ? `${list.slice(0, -1).join(', ')} et ${list.at(-1)}` : (list[0] ?? '');
}

/** Textes de la planche `BO-PC-Accueil` ; les autres éléments gardent ceux du téléphone. */
function desktopView(item: TodoItem): TodoView {
  const base = todoView(item);
  const view = { ...base, icon: DESKTOP_ICONS[item.type] ?? base.icon };
  const n = item.count;
  switch (item.type) {
    case 'EXPENSES_TO_VALIDATE':
      return {
        ...view,
        title: `Valider ${plural(n, 'dépense', 'dépenses')}`,
        detail: item.titles.length
          ? `Caisse, ${formatMru(item.amount ?? 0)} MRU saisis par ${names(item.titles)}`
          : `Caisse, ${formatMru(item.amount ?? 0)} MRU à valider`,
      };
    case 'NEW_MESSAGES':
      return {
        ...view,
        title: `Répondre à ${plural(n, 'message', 'messages')}`,
        detail: n > 1 ? 'Messages non lus' : 'Message non lu',
      };
    case 'DRAFTS':
      return item.kind === 'HERO' || item.kind === 'FINDINGS'
        ? view
        : {
            ...view,
            title: `Publier ${plural(n, 'brouillon', 'brouillons')}`,
            detail: titles(item),
          };
    case 'FIGURES_TO_CONFIRM':
      return {
        ...view,
        title: n > 1 ? `Confirmer ${n} chiffres du constat` : 'Confirmer un chiffre du constat',
      };
    case 'MISSING_ARABIC':
      if (item.kind === 'ACTION') {
        return {
          ...view,
          title: n > 1 ? `Traduire ${n} actions en arabe` : 'Traduire une action en arabe',
          detail: titles(item),
        };
      }
      return view;
    default:
      return view;
  }
}

/**
 * Une seule tâche « Publier n brouillons » pour les actions et les actualités (planche) : elle mène à la liste des
 * actions, ou à la seule nature concernée.
 */
function mergeDrafts(items: TodoItem[]): TodoItem[] {
  const drafts = items.filter(
    (item) => item.type === 'DRAFTS' && (item.kind === 'ACTION' || item.kind === 'NEWS'),
  );
  if (drafts.length < 2) {
    return items;
  }
  const actions = drafts.find((item) => item.kind === 'ACTION') ?? drafts[0];
  const merged: TodoItem = {
    ...actions,
    count: drafts.reduce((sum, item) => sum + item.count, 0),
    titles: drafts.flatMap((item) => item.titles),
    itemId: undefined,
  };
  return [...items.filter((item) => !drafts.includes(item)), merged];
}

/** Liste de l'ordinateur : les numéros de don, signalés à part, sont retirés des paramètres à compléter. */
export function desktopTodo(items: TodoItem[]): { item: TodoItem; view: TodoView }[] {
  const donations = items.find((item) => item.type === 'DONATION_NUMBERS');
  // « En retard » seul est la tâche du téléphone : l'ordinateur relance aussi les paiements partiels.
  return mergeDrafts(items)
    .filter((item) => item.type !== 'LATE_DUES')
    .map((item) =>
      item.type === 'SETTINGS_TO_COMPLETE' && donations
        ? {
            ...item,
            count: item.count - donations.count,
            titles: item.titles.filter((t) => !donations.titles.some((name) => t.includes(name))),
          }
        : item,
    )
    .filter((item) => item.count > 0 || item.type === 'MONTH_TO_CLOSE')
    .sort((a, b) => rank(a) - rank(b))
    .map((item) => ({ item, view: desktopView(item) }));
}

/** « 4 choses demandent votre attention. » (scénario 1) ou « Tout est à jour. » (scénario 4). */
export function attentionSummary(items: TodoItem[]): string {
  const total = items.reduce((sum, item) => sum + item.count, 0);
  if (total === 0) {
    return 'Tout est à jour.';
  }
  return total === 1
    ? '1 chose demande votre attention.'
    : `${total} choses demandent votre attention.`;
}
