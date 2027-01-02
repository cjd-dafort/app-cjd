import { UiStatus } from 'ui';

/** Types alignés sur specs/013-caisse/contracts/cashbook-api.yaml. */
export type AccountType = 'CASH' | 'BANKILY' | 'MASRVI' | 'BANK';
export type TransactionType = 'INCOME' | 'EXPENSE' | 'TRANSFER';
export type TransactionStatus = UiStatus;

/** Libellé du statut d'une opération (visionneuse de justificatif, SPEC 013.2). */
export const STATUS_NAMES: Record<string, string> = {
  PENDING: 'À valider',
  VALIDATED: 'Validée',
  REJECTED: 'Rejetée',
  CANCELLED: 'Annulée',
};
export type CategoryDirection = 'INCOME' | 'EXPENSE';
export type WarningCode = 'DUPLICATE' | 'NEGATIVE_BALANCE';

export const ACCOUNT_TYPES: { value: AccountType; label: string }[] = [
  { value: 'CASH', label: 'Espèces' },
  { value: 'BANKILY', label: 'Bankily' },
  { value: 'MASRVI', label: 'Masrvi' },
  { value: 'BANK', label: 'Compte bancaire' },
];

export function accountTypeLabel(type: AccountType): string {
  return ACCOUNT_TYPES.find((t) => t.value === type)!.label;
}

export const TYPE_LABELS: Record<TransactionType, string> = {
  INCOME: 'Recette',
  EXPENSE: 'Dépense',
  TRANSFER: 'Transfert',
};

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  openingBalance: number;
  balance: number;
  active: boolean;
  hasTransactions: boolean;
  /** Numéro Bankily ou Masrvi des paramètres du site, rappelé en lecture seule. */
  settingsNumber: string | null;
  version: number;
}

export interface AccountList {
  accounts: Account[];
  total: number;
  pendingCount: number;
  pendingAmount: number;
  /** Première année de l'exercice (du 1er septembre au 31 août). */
  fiscalYear: number;
  canValidate: boolean;
  /** Au-dessus de ce montant, une dépense attend un second administrateur (SPEC 035). */
  validationThreshold: number;
}

export interface AccountInput {
  name: string;
  type: AccountType;
  openingBalance: number;
}

export interface AccountPatch {
  name?: string;
  active?: boolean;
  openingBalance?: number;
  version?: number;
}

export interface Category {
  id: string;
  nameFr: string;
  nameAr: string;
  direction: CategoryDirection;
  active: boolean;
  /** Proposée à la saisie (active et hors « Cotisation », saisie par la SPEC 014). */
  selectable: boolean;
  used: boolean;
  /** Catégorie « Don » : ses recettes proposent le choix du donateur (SPEC 013.4). */
  donation?: boolean;
}

export interface CategoryInput {
  nameFr: string;
  nameAr: string;
  direction: CategoryDirection;
}

export interface Receipt {
  id: string;
  contentType: string;
  size: number;
}

export interface TransactionInput {
  type: TransactionType;
  date: string;
  /** Entier de MRU ; envoyé tel que saisi pour que l'API refuse elle-même une virgule. */
  amount: number;
  accountId: string;
  targetAccountId?: string | null;
  categoryId?: string | null;
  label: string;
  payee?: string | null;
  receiptId?: string | null;
  confirmedWarnings?: WarningCode[];
  version?: number;
  donorAnonymous?: boolean;
  donorNamePublic?: boolean;
  /** Transfert seulement : frais, enregistrés en dépense « Frais financiers ». */
  fee?: number | null;
}

export interface TransactionSummary {
  id: string;
  type: TransactionType;
  date: string;
  amount: number;
  signedAmount: number;
  label: string;
  payee: string | null;
  categoryName: string | null;
  accountName: string;
  targetAccountName: string | null;
  status: TransactionStatus;
  reversal: boolean;
  hasReceipt: boolean;
  receiptId: string | null;
  createdBy: string | null;
  /** Dépense en attente que l'utilisateur peut valider ou rejeter (calculé par l'API, FR-018). */
  canDecide: boolean;
  /** Un administrateur a rendu une décision. */
  decided: boolean;
  /** Versement repris dont la date est provisoire (SPEC 038). */
  datePending?: boolean;
}

export interface TransactionPage {
  items: TransactionSummary[];
  page: number;
  size: number;
  total: number;
  incomeTotal: number;
  expenseTotal: number;
  /** Mêmes filtres, limités au mois en cours : « Solde du mois » tant qu'aucune période n'est choisie. */
  monthIncome: number;
  monthExpense: number;
  /** Nombre d'opérations de chaque onglet, filtres et recherche compris (SPEC 011.2). */
  tabs: Record<TransactionTab, number>;
}

/** Onglets rapides de la liste sur ordinateur (SPEC 011.2). */
export type TransactionTab = 'ALL' | 'PENDING' | 'INCOME' | 'EXPENSE' | 'TRANSFER';

/** Colonnes triables de la liste (SPEC 011.2). */
export type TransactionSortColumn = 'DATE' | 'LABEL' | 'CATEGORY' | 'ACCOUNT' | 'AMOUNT' | 'STATUS';

/** Dépenses que la validation groupée peut valider, et lignes écartées par raison. */
export interface BulkPreview {
  items: BulkItem[];
  total: number;
  skipped: BulkSkipped;
}

export interface BulkItem {
  id: string;
  version: number;
}

export interface BulkSkipped {
  notPending: number;
  /** Écarts de caisse : chacun demande sa propre décision. */
  countGap: number;
  /** Saisies par la personne connectée. */
  own: number;
  negativeBalance: number;
  /** Modifiées entre l'aperçu et la validation. */
  changed: number;
}

export interface BulkResult {
  /** Les opérations validées, avec leur nouvelle version : de quoi annuler. */
  items: BulkItem[];
  validated: number;
  skipped: BulkSkipped;
}

export interface HistoryEntry {
  action: string;
  by: string | null;
  at: string;
  /** Champs modifiés (SPEC 013.1) ; vide hors modification. */
  changes?: FieldChange[];
}

/** Ancienne et nouvelle valeur d'un champ, telles qu'au moment du changement. */
export interface FieldChange {
  field: 'AMOUNT' | 'DATE' | 'ACCOUNT' | 'CATEGORY' | 'LABEL' | 'PAYEE' | 'RECEIPT';
  from: string | null;
  to: string | null;
}

export interface TransactionDetail {
  /** Rôle de l’auteur (ADMIN, TREASURER, EDITOR). */
  createdByRole?: string | null;
  id: string;
  /** Numéro « OP-2026-0142 » (SPEC 013.1). */
  number: string;
  type: TransactionType;
  date: string;
  /** Exercice de la date, par exemple « 2025-2026 ». */
  fiscalYear: string;
  amount: number;
  signedAmount: number;
  label: string;
  payee: string | null;
  donorAnonymous?: boolean;
  donorNamePublic?: boolean;
  categoryId: string | null;
  categoryName: string | null;
  accountId: string;
  accountName: string;
  targetAccountId: string | null;
  targetAccountName: string | null;
  status: TransactionStatus;
  reversal: boolean;
  reversalOfId: string | null;
  reversedById: string | null;
  /** Libellé de la contre-passation d'une opération annulée. */
  reversalLabel: string | null;
  receipt: Receipt | null;
  /** Série parcourable dans la visionneuse : l'actuel d'abord, puis les versions remplacées (SPEC 013.2). */
  receipts: Receipt[];
  createdBy: string | null;
  createdAt: string;
  decidedBy: string | null;
  decidedAt: string | null;
  rejectReason: string | null;
  cancelledBy: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  history: HistoryEntry[];
  canEdit: boolean;
  canDecide: boolean;
  canCancel: boolean;
  /** Opération « Écart de caisse » d'un contrôle (SPEC 013.3). */
  countGap: boolean;
  /** Mois clôturé : plus de modification possible (SPEC 013.3). */
  monthClosed: boolean;
  /** Opération reprise des classeurs du club (SPEC 038). */
  imported?: boolean;
  /** Date provisoire, à confirmer une seule fois. */
  datePending?: boolean;
  canAddReceipt?: boolean;
  /** Autres parts du même versement, réparti sur plusieurs exercices. */
  otherParts?: OperationPart[];
  version: number;
}

export interface OperationPart {
  id: string;
  number: string;
  label: string;
  amount: number;
  /** Justificatif joint à cette part : il vaut pour tout le versement. */
  receipt: Receipt | null;
}

/** Compte Espèces à contrôler (specs/013.3-controle-cloture/contracts/closing-api.yaml). */
export interface CashCount {
  accountId: string;
  accountName: string;
  balance: number;
  /** Dépenses à valider du compte : payées, mais pas encore dans le solde. */
  pendingExpenses: number;
  pendingGap: boolean;
  last: { at: string; by: string | null; gap: number } | null;
}

export interface CashCountInput {
  accountId: string;
  countedAmount: number;
  /** Solde affiché pendant le comptage : l'API refuse s'il a changé. */
  theoreticalBalance: number;
}

/** Mois au format « 2026-09 ». */
export interface ClosingOverview {
  nextMonth: string | null;
  last: { month: string; by: string | null; at: string } | null;
  canClose: boolean;
}

export interface ClosingChecks {
  month: string;
  pendingCount: number;
  cashAccounts: number;
  countedAccounts: number;
  countedOn: string | null;
  expenseCount: number;
  missingReceipts: number;
  duesWithoutReceipt: number;
  income: number;
  expense: number;
  balance: number;
  accountCount: number;
  /** Opérations enregistrées ou validées du mois. */
  operationCount: number;
  /** Versements repris à dater, tous mois confondus : ils empêchent la clôture (SPEC 038). */
  datesPending: number;
}

/** Filtres du journal ; chaque critère vide est ignoré. */
export interface JournalFilter {
  from?: string | null;
  to?: string | null;
  accountId?: string | null;
  categoryId?: string | null;
  type?: TransactionType | null;
  status?: TransactionStatus | null;
  /** Recherche et onglet de la liste sur ordinateur (SPEC 011.2). */
  q?: string | null;
  tab?: TransactionTab | null;
  /** « false » : enregistrée ; « true » : validée par un administrateur. En texte : un faux ne serait pas envoyé. */
  decided?: 'true' | 'false' | null;
  /** « true » : versements repris à dater (SPEC 038). */
  datePending?: 'true' | null;
}

/** Statut du filtre pour les versements repris dont la date est provisoire (SPEC 038, US5). */
export const DATE_PENDING = 'DATE_PENDING';
export const DATE_PENDING_LABEL = 'Date à confirmer';

/** Avertissement à confirmer (409 avec `warnings`, research R-07). */
export interface CashWarning {
  code: WarningCode;
  message: string;
}

/** « 2026-2027 » pour l'exercice commencé le 1er septembre 2026. */
export function fiscalYearLabel(startYear: number): string {
  return `${startYear}-${startYear + 1}`;
}
