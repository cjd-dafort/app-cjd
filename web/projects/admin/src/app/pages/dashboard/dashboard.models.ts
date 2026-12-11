import { PublicImage } from 'ui';

/** Types alignés sur specs/011-tableau-de-bord/contracts/dashboard-api.yaml. */
export type TodoType =
  | 'NEW_MESSAGES'
  | 'MISSING_ARABIC'
  | 'DRAFTS'
  | 'SETTINGS_TO_COMPLETE'
  | 'FIGURES_TO_CONFIRM'
  | 'EXPENSES_TO_VALIDATE'
  | 'REJECTED_EXPENSES'
  | 'LATE_DUES';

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

export interface DashboardAction {
  id: string;
  title: string;
  place: string | null;
  date: string | null;
  status: 'DRAFT' | 'PUBLISHED' | 'PUBLISHED_MODIFIED';
  arabicComplete: boolean;
  updatedAt: string | null;
  photo: PublicImage | null;
}

export interface RecentMessage {
  id: string;
  name: string;
  excerpt: string;
  receivedAt: string;
  unread: boolean;
}

export interface Dashboard {
  firstName?: string;
  todo: TodoItem[];
  activity: ActivityEntry[];
  schoolYear?: string;
  actions?: DashboardAction[];
  recentMessages?: RecentMessage[];
}
