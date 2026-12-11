import { AnnualReport, Grant, YearOption } from './reports.models';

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
    grantedAmount: 200000,
    startDate: '2025-09-01',
    endDate: '2026-08-31',
    agreementReference: 'CONV-01',
    actionId: null,
    partnerId: null,
    status: 'ONGOING',
    hasAgreement: false,
    received: 150000,
    spent: 138200,
    spentShare: 92,
    remaining: 11800,
    toReceive: 50000,
    overrun: 0,
    allocationCount: 3,
    version: 2,
    ...partial,
  };
}

export const GRANT = grant();
