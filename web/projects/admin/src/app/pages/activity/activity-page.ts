import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { UiActivityFeed } from 'ui';
import { BoPageHeader } from '../../layout/bo-page-header';
import { ActivityService, AuditLogFilter, AuditLogPage, Author } from './activity.service';

/**
 * Journal d'activité complet (SPEC 011, FR-003) : administrateurs seulement (garde de route et API). Filtres par
 * période et par auteur, 50 entrées par page. Pas de planche dans la maquette (research R-08, `[À CONFIRMER]`) :
 * composants existants, même balisage aux deux formats, filtres côte à côte au-delà de 1024 px.
 */
@Component({
  selector: 'bo-activity-page',
  imports: [BoPageHeader, UiActivityFeed],
  template: `
    <bo-page-header title="Journal d’activité" />
    <main class="flex flex-col gap-5 px-4 py-5 lg:px-8 lg:py-7">
      <form
        class="grid gap-3 rounded-card border border-line bg-white p-4 lg:grid-cols-3"
        aria-label="Filtrer le journal"
        (submit)="$event.preventDefault()"
      >
        <label class="flex flex-col gap-1 text-[14px] font-medium text-ink">
          Du
          <input
            type="date"
            class="min-h-11 rounded-field border border-field bg-white px-3 font-normal"
            [value]="filter().from"
            [attr.max]="filter().to || null"
            (change)="change('from', $event)"
          />
        </label>
        <label class="flex flex-col gap-1 text-[14px] font-medium text-ink">
          Au
          <input
            type="date"
            class="min-h-11 rounded-field border border-field bg-white px-3 font-normal"
            [value]="filter().to"
            [attr.min]="filter().from || null"
            (change)="change('to', $event)"
          />
        </label>
        <label class="flex flex-col gap-1 text-[14px] font-medium text-ink">
          Auteur
          <select
            class="min-h-11 rounded-field border border-field bg-white px-3 font-normal"
            (change)="change('userId', $event)"
          >
            <option value="" [selected]="!filter().userId">Tous les auteurs</option>
            @for (author of authors(); track author.id) {
              <option [value]="author.id" [selected]="filter().userId === author.id">
                {{ author.name }}
              </option>
            }
          </select>
        </label>
      </form>

      <section
        aria-labelledby="journal-title"
        class="flex flex-col gap-4 rounded-card border border-line bg-white p-4 lg:p-5"
      >
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="journal-title" class="text-[17px] font-semibold text-ink">Activités</h2>
          <p class="text-[14px] text-gray" role="status">{{ countLabel() }}</p>
        </div>
        @if (error()) {
          <p role="alert" class="text-error">Le journal n’a pas pu être chargé.</p>
        } @else if (data(); as d) {
          <ui-activity-feed
            [items]="d.items"
            dateMode="exact"
            emptyText="Aucune activité pour ces filtres."
          />
          @if (pages() > 1) {
            <nav aria-label="Pages du journal" class="flex items-center justify-between gap-3">
              <button
                type="button"
                class="min-h-11 rounded-field border-[1.5px] border-field px-4 font-medium text-navy disabled:opacity-50"
                [disabled]="page() === 0"
                (click)="page.set(page() - 1)"
              >
                Précédent
              </button>
              <span class="text-[14px] text-gray" aria-live="polite"
                >Page {{ page() + 1 }} sur {{ pages() }}</span
              >
              <button
                type="button"
                class="min-h-11 rounded-field border-[1.5px] border-field px-4 font-medium text-navy disabled:opacity-50"
                [disabled]="page() + 1 >= pages()"
                (click)="page.set(page() + 1)"
              >
                Suivant
              </button>
            </nav>
          }
        }
      </section>
    </main>
  `,
})
export class ActivityPage {
  private readonly service = inject(ActivityService);
  static readonly SIZE = 50;

  readonly filter = signal<AuditLogFilter>({ from: '', to: '', userId: '' });
  readonly page = signal(0);
  readonly data = signal<AuditLogPage | null>(null);
  readonly authors = signal<Author[]>([]);
  readonly loading = signal(true);
  readonly error = signal(false);

  protected readonly pages = computed(() =>
    Math.ceil((this.data()?.total ?? 0) / ActivityPage.SIZE),
  );
  protected readonly countLabel = computed(() => {
    if (this.loading()) {
      return 'Chargement…';
    }
    const n = this.data()?.total ?? 0;
    return n === 1 ? '1 activité' : `${n} activités`;
  });

  constructor() {
    void this.service
      .authors()
      .then((list) => this.authors.set(list))
      .catch(() => this.authors.set([]));
    effect(() => {
      const filter = this.filter();
      const page = this.page();
      untracked(() => void this.load(filter, page));
    });
  }

  protected change(key: keyof AuditLogFilter, event: Event): void {
    const value = (event.target as HTMLInputElement | HTMLSelectElement).value;
    this.filter.update((current) => ({ ...current, [key]: value }));
    this.page.set(0);
  }

  private async load(filter: AuditLogFilter, page: number): Promise<void> {
    this.loading.set(true);
    try {
      this.data.set(await this.service.list(filter, page, ActivityPage.SIZE));
      this.error.set(false);
    } catch {
      this.error.set(true);
    } finally {
      this.loading.set(false);
    }
  }
}
