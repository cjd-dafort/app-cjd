import { Component, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiIcon } from 'ui';
import { SearchResult, SearchResults } from './dashboard.models';
import { DashboardService } from './dashboard.service';

const ROUTES: Record<SearchResult['type'], string> = {
  ACTION: '/actions',
  NEWS: '/news',
  MEMBER: '/members',
};

/**
 * Recherche globale du tableau de bord (SPEC 030, FR-006 ; planche `BO-PC-Accueil`) : le serveur ne renvoie que ce que
 * le rôle peut voir, six résultats au plus. La liste suit la saisie ; « Échap » la vide.
 */
@Component({
  selector: 'bo-dashboard-search',
  imports: [RouterLink, UiIcon],
  host: {
    class: 'relative block w-[316px] max-w-full',
    '(keydown.escape)': 'clear()',
    '(focusout)': 'closeOnLeave($event)',
  },
  template: `
    <label
      class="flex min-h-11 items-center gap-2 rounded-field border border-field bg-white px-3 text-gray focus-within:ring-2 focus-within:ring-blue"
    >
      <ui-icon name="search" [size]="18" />
      <input
        #input
        type="search"
        maxlength="100"
        aria-label="Rechercher une action, un membre"
        placeholder="Rechercher une action, un membre…"
        class="min-w-0 grow bg-transparent text-[14px] text-ink outline-none"
        [value]="query()"
        (input)="type(input.value)"
      />
    </label>
    <p role="status" class="sr-only">{{ announcement() }}</p>
    @if (found(); as f) {
      <div
        role="region"
        aria-label="Résultats"
        class="absolute start-0 top-[50px] z-20 flex w-[360px] flex-col rounded-xl border border-line bg-white p-1.5 shadow-xl"
      >
        @for (result of f.results; track result.type + result.id) {
          <a
            [routerLink]="[routes[result.type], result.id]"
            class="flex min-h-11 flex-col justify-center rounded-lg px-3 py-1.5 text-ink no-underline hover:bg-sand"
          >
            <span class="truncate text-[14.5px] font-semibold">{{ result.title }}</span>
            <span class="text-[13px] text-gray">{{ result.subtitle }}</span>
          </a>
        }
        @if (f.total > f.results.length) {
          <p class="px-3 pt-1.5 pb-2 text-[13px] text-gray">
            {{ f.total - f.results.length }} autres : précisez la recherche
          </p>
        }
        @if (f.total === 0) {
          <p class="p-3 text-[14px] text-ink">Aucune action ni aucun membre trouvé.</p>
        }
      </div>
    }
  `,
})
export class DashboardSearch {
  private readonly service = inject(DashboardService);

  static readonly DELAY = 250;

  readonly query = signal('');
  readonly found = signal<SearchResults | null>(null);
  protected readonly announcement = signal('');
  protected readonly routes = ROUTES;

  private timer: ReturnType<typeof setTimeout> | undefined;
  /** Numéro de la dernière saisie : une réponse plus ancienne est ignorée. */
  private latest = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected type(value: string): void {
    this.query.set(value);
    clearTimeout(this.timer);
    const request = ++this.latest;
    if (!value.trim()) {
      this.clear();
      return;
    }
    this.timer = setTimeout(() => void this.search(value.trim(), request), DashboardSearch.DELAY);
  }

  clear(): void {
    clearTimeout(this.timer);
    this.latest++;
    this.query.set('');
    this.found.set(null);
    this.announcement.set('');
  }

  /** Le focus quitte la recherche et ses résultats : la liste ne reste pas devant la page. */
  protected closeOnLeave(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;
    if (next && !(event.currentTarget as HTMLElement).contains(next)) {
      this.found.set(null);
    }
  }

  private async search(query: string, request: number): Promise<void> {
    try {
      const found = await this.service.search(query);
      if (request !== this.latest) {
        return;
      }
      this.found.set(found);
      this.announcement.set(
        found.total === 0
          ? 'Aucune action ni aucun membre trouvé.'
          : `${found.total} ${found.total > 1 ? 'résultats' : 'résultat'}`,
      );
    } catch {
      if (request === this.latest) {
        this.found.set(null);
        this.announcement.set('La recherche a échoué. Réessayez.');
      }
    }
  }
}
