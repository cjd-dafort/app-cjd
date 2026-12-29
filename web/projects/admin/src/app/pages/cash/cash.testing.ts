import { ComponentFixture } from '@angular/core/testing';
import { Account, AccountList, Category, TransactionDetail, TransactionPage } from './cash.models';

/** Données de test de la caisse : libellés visiblement fictifs. */
export const CASH: Account = {
  id: 'a1',
  name: 'Espèces',
  type: 'CASH',
  openingBalance: 5000,
  balance: 18400,
  active: true,
  hasTransactions: true,
  settingsNumber: null,
  version: 0,
};

export const BANKILY: Account = {
  ...CASH,
  id: 'a2',
  name: 'Bankily',
  type: 'BANKILY',
  balance: 112550,
  hasTransactions: false,
  settingsNumber: null,
};

export function overview(partial: Partial<AccountList> = {}): AccountList {
  return {
    accounts: [CASH, BANKILY],
    total: 130950,
    pendingCount: 2,
    pendingAmount: 20500,
    fiscalYear: 2026,
    validationThreshold: 5000,
    canValidate: true,
    ...partial,
  };
}

export const CATEGORIES: Category[] = [
  {
    id: 'c1',
    nameFr: 'Don',
    nameAr: 'تبرع',
    direction: 'INCOME',
    active: true,
    selectable: true,
    used: true,
    donation: true,
  },
  {
    id: 'c2',
    nameFr: 'Cotisation',
    nameAr: 'اشتراك',
    direction: 'INCOME',
    active: true,
    selectable: false,
    used: false,
  },
  {
    id: 'c3',
    nameFr: 'Autre',
    nameAr: 'أخرى',
    direction: 'EXPENSE',
    active: true,
    selectable: true,
    used: false,
  },
];

export function page(partial: Partial<TransactionPage> = {}): TransactionPage {
  return {
    items: [
      {
        id: 't1',
        type: 'EXPENSE',
        date: '2026-10-07',
        amount: 8500,
        signedAmount: -8500,
        label: 'Cahiers et stylos (essai)',
        payee: 'Librairie [essai]',
        categoryName: 'Autre',
        accountName: 'Espèces',
        targetAccountName: null,
        status: 'PENDING',
        reversal: false,
        hasReceipt: true,
        receiptId: 'r1',
        createdBy: 'Membre essai',
        canDecide: false,
        decided: false,
      },
      {
        id: 't2',
        type: 'TRANSFER',
        date: '2026-10-01',
        amount: 20000,
        signedAmount: 20000,
        label: 'Transfert Bankily → Espèces',
        payee: null,
        categoryName: null,
        accountName: 'Bankily',
        targetAccountName: 'Espèces',
        status: 'VALIDATED',
        reversal: false,
        hasReceipt: false,
        receiptId: null,
        createdBy: 'Membre essai',
        canDecide: false,
        decided: false,
      },
    ],
    page: 0,
    size: 50,
    total: 2,
    incomeTotal: 0,
    expenseTotal: 0,
    monthIncome: 0,
    monthExpense: 0,
    tabs: { ALL: 2, PENDING: 1, INCOME: 0, EXPENSE: 1, TRANSFER: 1 },
    ...partial,
  };
}

export function detail(partial: Partial<TransactionDetail> = {}): TransactionDetail {
  return {
    id: 't1',
    number: 'OP-2026-0007',
    type: 'EXPENSE',
    date: '2026-10-07',
    fiscalYear: '2026-2027',
    amount: 8500,
    signedAmount: -8500,
    label: 'Cahiers et stylos (essai)',
    payee: 'Librairie [essai]',
    categoryId: 'c3',
    categoryName: 'Autre',
    accountId: 'a1',
    accountName: 'Espèces',
    targetAccountId: null,
    targetAccountName: null,
    status: 'PENDING',
    reversal: false,
    reversalOfId: null,
    reversedById: null,
    reversalLabel: null,
    receipt: { id: 'r1', contentType: 'image/jpeg', size: 120000 },
    receipts: [{ id: 'r1', contentType: 'image/jpeg', size: 120000 }],
    createdBy: 'Membre essai',
    createdAt: '2026-10-07T09:12:00Z',
    decidedBy: null,
    decidedAt: null,
    rejectReason: null,
    cancelledBy: null,
    cancelledAt: null,
    cancelReason: null,
    history: [
      { action: 'cash.transaction.created', by: 'Membre essai', at: '2026-10-07T09:12:00Z' },
    ],
    canEdit: false,
    canDecide: true,
    canCancel: false,
    countGap: false,
    monthClosed: false,
    version: 0,
    ...partial,
  };
}

export async function wait(fixture: ComponentFixture<unknown>): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
    await fixture.whenStable();
  }
}
