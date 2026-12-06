import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiAvatar, UiChoiceChips, UiDueStatusPill, UiIcon } from 'ui';
import { SessionService } from '../../auth/session.service';
import { cashError } from '../cash/cash.service';
import {
  AMOUNT_PLACEHOLDER,
  DueLine,
  DueOverview,
  currentFiscalYear,
  formatMru,
  formatPhone,
  initials,
  matches,
  reminderMessage,
  whatsappLink,
} from './dues.models';
import { DuesService } from './dues.service';
import { PaymentDialog, PaymentTarget } from './payment-dialog';
import { ScaleDialog } from './scale-dialog';

type Filter = 'ALL' | 'BEHIND' | 'UP_TO_DATE';

/**
 * Écran Cotisations (US4, maquettes BO-Mobile-Cotisations et BO-PC-Cotisations) : encaissé sur attendu, compteurs,
 * filtres, recherche locale, liste (téléphone) ou tableau (ordinateur), relance WhatsApp sans envoi automatique,
 * export CSV. Une cotisation par exercice (décision du 2026-12-06 : la grille mensuelle de la maquette n'est pas suivie).
 */
@Component({
  selector: 'bo-dues-page',
  imports: [
    RouterLink,
    UiAvatar,
    UiChoiceChips,
    UiDueStatusPill,
    UiIcon,
    PaymentDialog,
    ScaleDialog,
  ],
  templateUrl: './dues-page.html',
})
export class DuesPage {
  private readonly service = inject(DuesService);
  protected readonly session = inject(SessionService);

  readonly year = signal(currentFiscalYear());
  readonly overview = signal<DueOverview | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly filter = signal<Filter>('ALL');
  readonly query = signal('');
  readonly paying = signal<PaymentTarget | null>(null);
  readonly scaleOpen = signal(false);

  protected readonly placeholder = AMOUNT_PLACEHOLDER;
  protected readonly formatMru = formatMru;
  protected readonly formatPhone = formatPhone;
  protected readonly initials = initials;
  protected readonly years = [currentFiscalYear(), currentFiscalYear() - 1];
  protected readonly filters = [
    { value: 'ALL', label: 'Tous' },
    { value: 'BEHIND', label: 'En retard' },
    { value: 'UP_TO_DATE', label: 'À jour' },
  ];

  readonly lines = computed(() => {
    const o = this.overview();
    if (!o) {
      return [];
    }
    const f = this.filter();
    return o.lines.filter(
      (l) =>
        matches(l, this.query()) &&
        (f === 'ALL' ||
          (f === 'BEHIND' && (l.status === 'LATE' || l.status === 'PARTIAL')) ||
          (f === 'UP_TO_DATE' && l.status === 'UP_TO_DATE')),
    );
  });

  readonly percent = computed(() => {
    const o = this.overview();
    return o && o.expected > 0 ? Math.min(100, Math.round((o.collected / o.expected) * 100)) : 0;
  });

  readonly exportUrl = computed(() => this.service.exportUrl(this.year()));

  constructor() {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    try {
      this.overview.set(await this.service.overview(this.year()));
      this.error.set(null);
    } catch (error) {
      this.error.set(cashError(error));
    } finally {
      this.loading.set(false);
    }
  }

  protected changeYear(value: string): void {
    this.year.set(Number(value));
    void this.load();
  }

  protected setFilter(value: string | null): void {
    this.filter.set((value as Filter | null) ?? 'ALL');
  }

  protected behind(line: DueLine): boolean {
    return line.status === 'LATE' || line.status === 'PARTIAL';
  }

  protected reminder(line: DueLine): string | null {
    const o = this.overview();
    return o ? whatsappLink(line.phone, reminderMessage(line.name, o.label, line.remaining)) : null;
  }

  protected detail(line: DueLine): string {
    if (line.due === null) {
      return this.placeholder;
    }
    if (line.status === 'UP_TO_DATE') {
      return line.due === 0
        ? `Exonéré · ${line.customReason ?? ''}`.trim()
        : `Payé ${formatMru(line.paid)}`;
    }
    return `Reste ${formatMru(line.remaining ?? 0)} sur ${formatMru(line.due)}`;
  }

  protected pay(line: DueLine): void {
    const o = this.overview();
    if (o) {
      this.paying.set({
        memberId: line.memberId,
        name: line.name,
        fiscalYear: o.fiscalYear,
        label: o.label,
        remaining: line.remaining,
      });
    }
  }

  protected async paid(): Promise<void> {
    this.paying.set(null);
    this.message.set('Paiement enregistré : la recette « Cotisation » est en caisse.');
    await this.load();
  }

  protected async scaleSaved(): Promise<void> {
    this.scaleOpen.set(false);
    this.message.set('Barème enregistré.');
    await this.load();
  }
}
