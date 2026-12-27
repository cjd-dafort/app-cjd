import {
  AllocatableTransaction,
  TransparencyEditor,
  TransparencyStatus,
  AnnualReport,
  DuesSummary,
  Grant,
  GrantReport,
  YearOption,
} from './reports.models';

export const YEARS: YearOption[] = [
  { year: 2026, label: '2026-2027', closed: false },
  { year: 2025, label: '2025-2026', closed: true },
];

export function annualReport(partial: Partial<AnnualReport> = {}): AnnualReport {
  const months = ['09', '10', '11', '12', '01', '02', '03', '04', '05', '06', '07', '08'];
  return {
    year: 2025,
    label: '2025-2026',
    closed: true,
    income: 40000,
    expense: 12000,
    result: 28000,
    available: 30000,
    availableOn: '2026-08-31',
    incomeByCategory: [{ label: 'Don', amount: 40000, percent: 100 }],
    expenseByCategory: [
      { label: 'Cours et fournitures', amount: 9000, percent: 75 },
      { label: 'Transport', amount: 3000, percent: 25 },
    ],
    monthly: months.map((m, i) => ({
      month: `${i < 4 ? 2025 : 2026}-${m}`,
      income: i === 1 ? 40000 : 0,
      expense: i === 2 ? 12000 : 0,
    })),
    accounts: [
      {
        name: 'Espèces',
        opening: 2000,
        inflow: 40000,
        outflow: 17000,
        closing: 25000,
        active: true,
      },
      { name: 'Banque', opening: 0, inflow: 5000, outflow: 0, closing: 5000, active: true },
    ],
    totals: { opening: 2000, inflow: 40000, outflow: 12000, closing: 30000 },
    pendingExpenses: 1,
    transactionCount: 5,
    ...partial,
  };
}

export function grant(partial: Partial<Grant> = {}): Grant {
  return {
    id: 'g1',
    funder: 'AJDD',
    title: 'Cours du bac 2025-2026',
    titleAr: null,
    grantedAmount: 200000,
    startDate: '2025-09-01',
    endDate: '2026-08-31',
    agreementReference: 'CONV-01',
    actionId: null,
    partnerId: null,
    partnerName: null,
    status: 'ONGOING',
    hasAgreement: false,
    received: 150000,
    spent: 138200,
    spentShare: 92,
    remaining: 11800,
    toReceive: 50000,
    overrun: 0,
    receivedOverrun: 0,
    allocationCount: 3,
    version: 2,
    ...partial,
  };
}

export const GRANT = grant();

export function grantReport(partial: Partial<GrantReport> = {}): GrantReport {
  return {
    grant: grant({
      received: 250000,
      spent: 80000,
      spentShare: 32,
      remaining: 170000,
      toReceive: 250000,
    }),
    transactions: [
      {
        id: 't1',
        date: '2025-09-02',
        type: 'INCOME',
        label: 'Versement tranche 1',
        category: 'Don',
        amount: 250000,
        status: 'VALIDATED',
        counted: true,
        receiptReference: null,
        receiptId: null,
        receiptNumber: null,
        receiptContentType: null,
      },
      {
        id: 't2',
        date: '2025-09-03',
        type: 'EXPENSE',
        label: 'Fournitures',
        category: 'Cours et fournitures',
        amount: 80000,
        status: 'VALIDATED',
        counted: true,
        receiptReference: 'J-1A2B3C4D',
        receiptId: 'r2',
        receiptNumber: 'J-01',
        receiptContentType: 'image/webp',
      },
      {
        id: 't3',
        date: '2025-09-04',
        type: 'EXPENSE',
        label: 'Taxi',
        category: 'Transport',
        amount: 20000,
        status: 'CANCELLED',
        counted: false,
        receiptReference: 'J-99887766',
        receiptId: 'r3',
        receiptNumber: 'J-02',
        receiptContentType: 'application/pdf',
      },
    ],
    byCategory: [{ label: 'Cours et fournitures', amount: 80000, percent: 100 }],
    ...partial,
  };
}

export function allocatable(partial: Partial<AllocatableTransaction> = {}): AllocatableTransaction {
  return {
    id: 'o1',
    date: '2025-10-01',
    type: 'EXPENSE',
    label: 'Cahiers [essai]',
    category: 'Cours et fournitures',
    amount: 42000,
    status: 'VALIDATED',
    outsidePeriod: false,
    ...partial,
  };
}

export function duesSummary(partial: Partial<DuesSummary> = {}): DuesSummary {
  return {
    year: 2025,
    label: '2025-2026',
    amountKnown: true,
    counts: { UP_TO_DATE: 3, PARTIAL: 0, LATE: 1, EXEMPT: 0, UNKNOWN_AMOUNT: 0 },
    labels: {
      UP_TO_DATE: 'À jour',
      PARTIAL: 'Partiel',
      LATE: 'En retard',
      EXEMPT: 'Exempté',
      UNKNOWN_AMOUNT: 'Montant à confirmer',
    },
    collected: 1800,
    expectedToDate: 2400,
    expected: 2400,
    memberCount: 4,
    ...partial,
  };
}

export function transparencyStatus(partial: Partial<TransparencyStatus> = {}): TransparencyStatus {
  return {
    year: 2025,
    status: 'PUBLISHED',
    publishedAt: '2026-09-15T10:00:00Z',
    languages: ['fr', 'ar'],
    figuresChanged: false,
    onSite: true,
    closed: true,
    ...partial,
  };
}

const TEXTS_FR = {
  intro: 'Voici le bilan de l’exercice {exercice}.',
  directShare: 'des dépenses sont allées directement aux élèves.',
  remaining: 'restent disponibles.',
  remainingNone: 'Aucun montant ne reste disponible.',
};
const NO_TEXTS = { intro: '', directShare: '', remaining: '', remainingNone: '' };

export function transparencyEditor(partial: Partial<TransparencyEditor> = {}): TransparencyEditor {
  return {
    status: transparencyStatus({
      status: 'DRAFT',
      publishedAt: null,
      languages: [],
      onSite: false,
    }),
    draft: {
      version: 0,
      expenseGroups: [
        { labelFr: 'Cours et fournitures', labelAr: '', categoryIds: ['c6'] },
        { labelFr: 'Fonctionnement', labelAr: '', categoryIds: ['c11', 'c9'] },
      ],
      directCategoryIds: ['c6'],
      hiddenFunders: [],
      texts: { fr: { ...TEXTS_FR }, ar: { ...NO_TEXTS } },
    },
    computed: {
      fiscalYear: 2025,
      label: '2025-2026',
      publishedOn: null,
      income: {
        total: 100000,
        parts: [
          { labelFr: 'Don', labelAr: 'تبرع', amount: 60000, percent: 60 },
          { labelFr: 'Subvention', labelAr: 'منحة', amount: 40000, percent: 40 },
        ],
      },
      expenses: {
        total: 80000,
        parts: [
          { labelFr: 'Cours et fournitures', labelAr: '', amount: 64000, percent: 80 },
          { labelFr: 'Fonctionnement', labelAr: '', amount: 16000, percent: 20 },
        ],
      },
      directShare: 80,
      remaining: 20000,
      funders: [{ name: 'AJDD', logoUrl: null }],
      donationCount: 12,
      fr: { ...TEXTS_FR, intro: 'Voici le bilan de l’exercice 2025-2026.' },
      ar: { ...NO_TEXTS },
      languages: ['fr'],
    },
    figuresToken: 'token-1',
    unassignedCategories: [],
    missing: ['Texte arabe : introduction', 'Intitulé arabe du groupe « Cours et fournitures »'],
    nameWarning: true,
    donationsGrouped: false,
    categories: [
      { id: 'c6', nameFr: 'Cours et fournitures', active: true },
      { id: 'c9', nameFr: 'Communication', active: true },
      { id: 'c11', nameFr: 'Fonctionnement', active: true },
      { id: 'c7', nameFr: 'Transport', active: true },
    ],
    candidateFunders: ['AJDD', 'UDDS'],
    ...partial,
  };
}
