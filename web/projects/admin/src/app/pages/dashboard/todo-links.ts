import { UiIconName, formatMru } from 'ui';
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
        detail: `Paramètres › ${titles(item)}`,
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
  }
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
