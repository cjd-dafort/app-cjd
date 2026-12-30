import {
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { UiAmount, UiBadge, UiChoiceChips, UiIcon, UiStatusPill, formatMru } from 'ui';
import { problemOf } from '../../shared/api-errors';
import { BoFormDialog } from '../../shared/bo-form-dialog';
import { cashError } from '../cash/cash.service';
import {
  AllocatablePage,
  AllocatableTransaction,
  GrantReport,
  MAX_ALLOCATIONS,
  shortDate,
} from './reports.models';
import { ReportsService } from './reports.service';

/** Attente après la dernière frappe avant de chercher. */
const SEARCH_DELAY = 300;

/**
 * « Rattacher » (SPEC 015.1, US3) : liste à cocher des recettes et dépenses rattachables, d'abord celles de la période
 * de la subvention. Sans planche : motifs des listes de la caisse, plein écran au téléphone, boîte sur ordinateur. Les
 * opérations cochées le restent quand les filtres changent ; toutes sont rattachées, ou aucune.
 */
@Component({
  selector: 'bo-grant-allocate-dialog',
  imports: [BoFormDialog, UiAmount, UiBadge, UiChoiceChips, UiIcon, UiStatusPill],
  templateUrl: './grant-allocate-dialog.html',
})
export class GrantAllocateDialog {
  private readonly service = inject(ReportsService);
  private readonly injector = inject(Injector);

  readonly grantId = input.required<string>();
  readonly open = input(false);
  /** Ordinateur : panneau des dépenses dans la colonne de la fiche (planche `BO-PC-Subvention`). */
  readonly inline = input(false);
  /** Montants de la fiche, pour l'avertissement avant rattachement. */
  readonly received = input(0);
  readonly spent = input(0);
  readonly closed = output<void>();
  /** Panneau : ouvrir la boîte complète (recettes, toutes les dates ; SPEC 015.1, FR-009). */
  readonly more = output<void>();
  /** Rapport à jour, une fois les opérations rattachées, et leurs identifiants. */
  readonly allocated = output<{ report: GrantReport; count: number; ids: string[] }>();

  readonly query = signal('');
  readonly type = signal<string | null>('ALL');
  readonly allDates = signal(false);
  readonly page = signal<AllocatablePage | null>(null);
  readonly loading = signal(false);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly selected = signal<ReadonlyMap<string, AllocatableTransaction>>(new Map());

  protected readonly shortDate = shortDate;
  protected readonly formatMru = formatMru;
  protected readonly dayMonth = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;
  /** Une opération à valider ne compte pas encore dans les dépenses. */
  protected readonly excess = computed(() => {
    const added = [...this.selected().values()]
      .filter((t) => t.status === 'VALIDATED')
      .reduce((sum, t) => sum + t.amount, 0);
    return added ? this.spent() + added - this.received() : 0;
  });
  protected readonly expenseSubmitLabel = computed(() => {
    const n = this.count();
    return n === 0 ? 'Rattacher' : `Rattacher ${n} ${n === 1 ? 'dépense' : 'dépenses'}`;
  });
  protected readonly types = [
    { value: 'ALL', label: 'Toutes' },
    { value: 'INCOME', label: 'Recettes' },
    { value: 'EXPENSE', label: 'Dépenses' },
  ];
  protected readonly count = computed(() => this.selected().size);
  protected readonly tooMany = computed(() => this.count() > MAX_ALLOCATIONS);
  protected readonly resultLabel = computed(() => {
    const page = this.page();
    if (this.loading()) {
      return 'Recherche…';
    }
    if (!page) {
      return ''; // recherche en échec : l'erreur est affichée plus haut
    }
    if (page.total === 0) {
      return 'Aucune opération à rattacher pour ces critères.';
    }
    const found = page.total === 1 ? '1 opération' : `${page.total} opérations`;
    return page.total > page.items.length
      ? `${found} · les ${page.items.length} plus récentes sont affichées, précisez la recherche.`
      : found;
  });
  protected readonly countLabel = computed(() => {
    const n = this.count();
    if (n === 0) {
      return 'Aucune opération cochée';
    }
    return `${n === 1 ? '1 opération cochée' : `${n} opérations cochées`} (${MAX_ALLOCATIONS} au plus)`;
  });
  protected readonly submitLabel = computed(() => {
    const n = this.count();
    return n === 0 ? 'Rattacher' : `Rattacher ${n === 1 ? '1 opération' : `les ${n} opérations`}`;
  });

  private request = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    effect(() => {
      if (this.open()) {
        untracked(() => this.reset());
      }
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  private reset(): void {
    this.query.set('');
    this.type.set(this.inline() ? 'EXPENSE' : 'ALL');
    this.allDates.set(false);
    this.selected.set(new Map());
    this.page.set(null);
    this.error.set(null);
    void this.search();
    if (this.inline()) {
      this.focus('allocate-query');
    }
  }

  /** Relit la liste ; une réponse dépassée par une recherche plus récente est ignorée. */
  private async search(): Promise<void> {
    clearTimeout(this.timer);
    const request = ++this.request;
    const type = this.type();
    this.loading.set(true);
    try {
      const page = await this.service.allocatable(this.grantId(), {
        q: this.query().trim(),
        type: type === 'INCOME' || type === 'EXPENSE' ? type : null,
        allDates: this.allDates(),
      });
      if (request === this.request) {
        this.page.set(page);
      }
    } catch (e) {
      if (request === this.request) {
        this.page.set(null);
        this.error.set(cashError(e));
      }
    } finally {
      if (request === this.request) {
        this.loading.set(false);
      }
    }
  }

  /** Échap dans une recherche remplie la vide : le panneau et les cases cochées restent. */
  protected escape(): void {
    if (!this.query()) {
      this.closed.emit();
    }
  }

  protected changeQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.filter(), SEARCH_DELAY);
  }

  protected changeType(type: string | null): void {
    this.type.set(type);
    this.filter();
  }

  protected changeAllDates(event: Event): void {
    this.allDates.set((event.target as HTMLInputElement).checked);
    this.filter();
  }

  protected submitSearch(event: Event): void {
    event.preventDefault();
    this.filter();
  }

  private filter(): void {
    this.error.set(null);
    void this.search();
  }

  protected toggle(t: AllocatableTransaction): void {
    this.selected.update((current) => {
      const next = new Map(current);
      if (!next.delete(t.id)) {
        next.set(t.id, t);
      }
      return next;
    });
  }

  protected clear(): void {
    this.selected.set(new Map());
    this.focus('allocate-query');
  }

  protected async confirm(): Promise<void> {
    if (this.busy()) {
      return;
    }
    this.error.set(null);
    const ids = [...this.selected().keys()];
    if (ids.length === 0 || this.tooMany()) {
      this.fail(
        ids.length === 0
          ? 'Cochez au moins une opération.'
          : `${MAX_ALLOCATIONS} opérations au plus en une fois : confirmez en plusieurs fois.`,
      );
      return;
    }
    this.busy.set(true);
    try {
      const report = await this.service.allocateAll(this.grantId(), ids);
      this.allocated.emit({ report, count: ids.length, ids });
    } catch (e) {
      this.refused(e);
    } finally {
      this.busy.set(false);
    }
  }

  /** L'API nomme l'opération refusée (`transactionId`, libellé dans `detail`) : elle est décochée, la liste relue. */
  private refused(e: unknown): void {
    const id = problemOf(e)?.['transactionId'];
    const line = typeof id === 'string' ? this.selected().get(id) : undefined;
    if (!line) {
      this.fail(cashError(e));
      return;
    }
    const detail = cashError(e);
    const named = detail.includes(line.label) ? detail : `« ${line.label} » : ${detail}`;
    this.toggle(line);
    this.fail(`${named} Rien n’a été rattaché ; cette opération est décochée.`);
    void this.search();
  }

  private fail(message: string): void {
    this.error.set(message);
    this.focus('allocate-error');
  }

  private focus(id: string): void {
    afterNextRender(() => document.getElementById(id)?.focus(), { injector: this.injector });
  }
}
