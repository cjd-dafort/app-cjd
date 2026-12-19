import { Component, DOCUMENT, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { UiAvatar, UiChoiceChips, UiDueStatusPill, UiIcon, UiMonthCell } from 'ui';
import { SessionService } from '../../auth/session.service';
import { cashError } from '../cash/cash.service';
import {
  AMOUNT_PLACEHOLDER,
  CATEGORY_LABELS,
  DUE_STATUS_LABELS,
  DueLine,
  DueMonth,
  DueOverview,
  DueStatus,
  MONTHS,
  MemberCategory,
  STATUS_TONES,
  currentFiscalYear,
  formatMru,
  formatPhone,
  initials,
  isBehind,
  lineDetail,
  matches,
  scaleSummary,
} from './dues.models';
import { DuesService } from './dues.service';
import { NO_PHONE, openWhatsapp } from './whatsapp';

type Filter = 'ALL' | 'BEHIND' | 'UP_TO_DATE';

/**
 * Écran Cotisations (US4, maquettes BO-Mobile-Cotisations et BO-PC-Cotisations) : cotisation mensuelle, encaissé sur
 * l'attendu à ce jour, compteurs, filtres, recherche locale, liste (téléphone) ou registre en grille de 12 mois
 * (ordinateur), relance WhatsApp sans envoi automatique, export CSV.
 */
@Component({
  selector: 'bo-dues-page',
  imports: [RouterLink, UiAvatar, UiChoiceChips, UiDueStatusPill, UiIcon, UiMonthCell],
  templateUrl: './dues-page.html',
})
export class DuesPage {
  private readonly service = inject(DuesService);
  private readonly document = inject(DOCUMENT);
  protected readonly session = inject(SessionService);

  readonly year = signal(currentFiscalYear());
  readonly overview = signal<DueOverview | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  /** Onglets du téléphone. */
  readonly filter = signal<Filter>('ALL');
  /** Filtres du registre (ordinateur). */
  readonly statusFilter = signal<DueStatus | ''>('');
  readonly categoryFilter = signal<MemberCategory | ''>('');
  readonly query = signal('');

  protected readonly placeholder = AMOUNT_PLACEHOLDER;
  protected readonly formatMru = formatMru;
  protected readonly formatPhone = formatPhone;
  protected readonly initials = initials;
  protected readonly detail = lineDetail;
  protected readonly behind = (line: DueLine) => isBehind(line.status);
  protected readonly tone = (line: DueLine) => STATUS_TONES[line.status];
  protected readonly months = MONTHS;
  protected readonly scaleSummary = scaleSummary;
  protected readonly categoryLabels = CATEGORY_LABELS;
  protected readonly years = [currentFiscalYear(), currentFiscalYear() - 1];
  protected readonly filters = [
    { value: 'ALL', label: 'Tous' },
    { value: 'BEHIND', label: 'En retard' },
    { value: 'UP_TO_DATE', label: 'À jour' },
  ];
  protected readonly statuses = (Object.keys(DUE_STATUS_LABELS) as DueStatus[]).map((value) => ({
    value,
    label: DUE_STATUS_LABELS[value],
  }));
  protected readonly categories = (Object.keys(CATEGORY_LABELS) as MemberCategory[]).map(
    (value) => ({ value, label: CATEGORY_LABELS[value] }),
  );

  readonly lines = computed(() => {
    const o = this.overview();
    if (!o) {
      return [];
    }
    const f = this.filter();
    const status = this.statusFilter();
    const category = this.categoryFilter();
    return o.lines.filter(
      (l) =>
        matches(l, this.query()) &&
        (f === 'ALL' ||
          (f === 'BEHIND' && isBehind(l.status)) ||
          (f === 'UP_TO_DATE' && l.status === 'UP_TO_DATE')) &&
        (!status || l.status === status) &&
        (!category || l.category === category),
    );
  });

  readonly percent = computed(() => {
    const o = this.overview();
    return o && o.expectedToDate > 0
      ? Math.min(100, Math.round((o.collected / o.expectedToDate) * 100))
      : 0;
  });

  readonly exportUrl = computed(() =>
    this.service.exportUrl(this.year(), this.statusFilter() || null, this.categoryFilter() || null),
  );

  constructor() {
    // Lien « Cotisations en retard » du tableau de bord (SPEC 011) : `?status=LATE`.
    if (inject(ActivatedRoute).snapshot.queryParamMap.get('status') === 'LATE') {
      this.statusFilter.set('LATE');
      this.filter.set('BEHIND');
    }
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

  /** Relance (US5) : message rédigé par l'API dans la langue du membre, relu puis envoyé par la personne. */
  protected async remind(line: DueLine): Promise<void> {
    this.error.set(null);
    try {
      if (
        !(await openWhatsapp(this.document, () =>
          this.service.reminder(line.memberId, this.year()),
        ))
      ) {
        this.error.set(NO_PHONE);
      }
    } catch (error) {
      this.error.set(cashError(error));
    }
  }

  /** Reste d'un mois, ajouté au libellé de sa case. */
  protected rest(cell: DueMonth): string | null {
    return cell.state === 'PARTIAL' ? `reste ${formatMru(cell.remaining)}` : null;
  }
}
