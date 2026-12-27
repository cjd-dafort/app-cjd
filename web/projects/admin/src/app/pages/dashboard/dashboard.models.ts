/** Types alignés sur specs/030-vues-menu-tableau-de-bord/contracts/api.md. */
export type TodoType =
  | 'NEW_MESSAGES'
  | 'MISSING_ARABIC'
  | 'DRAFTS'
  | 'SETTINGS_TO_COMPLETE'
  | 'FIGURES_TO_CONFIRM'
  | 'EXPENSES_TO_VALIDATE'
  | 'REJECTED_EXPENSES'
  | 'LATE_DUES'
  | 'MONTH_TO_CLOSE'
  | 'DUES_TO_REMIND'
  | 'CARDS_TO_GENERATE'
  | 'DONATION_NUMBERS';

export type ContentKind = 'ACTION' | 'NEWS' | 'ABOUT' | 'HERO' | 'FINDINGS';

export interface TodoItem {
  type: TodoType;
  kind?: ContentKind;
  count: number;
  titles: string[];
  itemId?: string;
  amount?: number;
  period?: string;
}

export interface ActivityEntry {
  actorName: string;
  label: string;
  contentType: string;
  at: string;
}

/** Repères de la vue PC (SPEC 030) ; un bloc hors de la portée du rôle est absent. */
export interface DashboardTiles {
  available?: { total: number; monthIncome: number; monthExpense: number };
  dues?: { collected?: number | null; expected?: number | null };
  members?: { active: number; upToDate: number };
  actions?: { published: number; drafts: number };
}

export interface Dashboard {
  firstName?: string;
  todo: TodoItem[];
  activity: ActivityEntry[];
  tiles?: DashboardTiles;
  accounts?: { name: string; balance: number }[];
}

export interface SearchResult {
  type: 'ACTION' | 'NEWS' | 'MEMBER';
  id: string;
  title: string;
  subtitle: string;
}

export interface SearchResults {
  results: SearchResult[];
  total: number;
}
