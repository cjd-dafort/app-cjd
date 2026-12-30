import { Component, DOCUMENT, computed, inject, signal } from '@angular/core';
import { wideScreen } from '../../shared/wide-screen';
import { saveBlob } from '../../shared/save-blob';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { UiAvatar, UiChoiceChips, UiDueStatusPill, UiIcon } from 'ui';
import { SessionService } from '../../auth/session.service';
import { cashError } from '../cash/cash.service';
import {
  AMOUNT_PLACEHOLDER,
  DueLine,
  DueOverview,
  DueStatus,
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
import { DuesDesktop } from './dues-desktop';
import { duesList } from './dues-list';
import { DuesService } from './dues.service';

type Filter = 'ALL' | 'BEHIND' | 'UP_TO_DATE';

/**
 * Écran Cotisations (US4, maquettes BO-Mobile-Cotisations et BO-PC-Cotisations) : cotisation mensuelle, encaissé sur
 * l'attendu à ce jour, compteurs, filtres, recherche locale, liste (téléphone) ou registre en grille de 12 mois
 * (ordinateur), lien vers la relance WhatsApp (SPEC 014.3), export CSV.
 */
@Component({
  selector: 'bo-dues-page',
  imports: [DuesDesktop, RouterLink, UiAvatar, UiChoiceChips, UiDueStatusPill, UiIcon],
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
  protected readonly wide = wideScreen();
  /** Lecture en cours ou faite de l'exercice : la liste de l'ordinateur l'attend. */
  private pending: Promise<unknown> = Promise.resolve();
  protected readonly list = duesList(async () => {
    await this.pending;
    return this.overview()?.lines ?? [];
  });
  readonly query = signal('');

  protected readonly placeholder = AMOUNT_PLACEHOLDER;
  protected readonly formatMru = formatMru;
  protected readonly formatPhone = formatPhone;
  protected readonly initials = initials;
  protected readonly detail = lineDetail;
  protected readonly behind = (line: DueLine) => isBehind(line.status);
  protected readonly tone = (line: DueLine) => STATUS_TONES[line.status];
  protected readonly scaleSummary = scaleSummary;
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
          (f === 'BEHIND' && isBehind(l.status)) ||
          (f === 'UP_TO_DATE' && l.status === 'UP_TO_DATE')),
    );
  });

  readonly percent = computed(() => {
    const o = this.overview();
    return o && o.expectedToDate > 0
      ? Math.min(100, Math.round((o.collected / o.expectedToDate) * 100))
      : 0;
  });

  /** La sélection, sinon le résultat filtré : ce que le menu annonce. */
  protected async exportList(): Promise<void> {
    this.error.set(null);
    try {
      const blob = await this.service.export(this.year(), await this.list.exportIds());
      saveBlob(blob, `cotisations-${this.year()}-${this.year() + 1}.csv`, this.document);
    } catch (error) {
      this.error.set(cashError(error));
    }
  }

  protected async retry(): Promise<void> {
    await this.load();
    await this.list.reload();
  }

  constructor() {
    // Lien « Cotisations en retard » du tableau de bord (SPEC 011) : `?status=LATE`.
    if (inject(ActivatedRoute).snapshot.queryParamMap.get('status') === 'LATE') {
      this.filter.set('BEHIND');
      void this.list.setTab('BEHIND');
    }
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    const request = this.service.overview(this.year()).then((o) => this.overview.set(o));
    this.pending = request;
    try {
      await request;
      this.error.set(null);
    } catch (error) {
      this.error.set(cashError(error));
    } finally {
      this.loading.set(false);
    }
  }

  /** Relecture après un encaissement ou une relance du panneau : sans écran de chargement, qui le fermerait. */
  protected async refresh(): Promise<void> {
    const year = this.year();
    try {
      const overview = await this.service.overview(year);
      if (year === this.year()) {
        this.overview.set(overview);
      }
    } catch (error) {
      this.error.set(cashError(error));
    }
  }

  protected changeYear(value: string): void {
    this.year.set(Number(value));
    void this.load();
  }

  protected setFilter(value: string | null): void {
    this.filter.set((value as Filter | null) ?? 'ALL');
  }
}
