import { Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { UiBadge, UiIcon } from 'ui';
import { messageError } from '../../auth/errors';
import { NewsAdmin, STATUS_LABELS, statusTone } from './news.models';
import { NewsDesktop } from './desktop/news-desktop';
import { NewsService } from './news.service';

type Filter = 'ALL' | 'PUBLISHED' | 'DRAFT';

const FORMAT_DATE = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

/**
 * Liste des actualités (maquettes `BO-Mobile-Actualites`, `BO-PC-Actualites` colonne centrale) : filtres Toutes /
 * Publiées / Brouillons avec compteur, vignette, titre, état et date ; l'éditeur remplace la liste. Sur ordinateur,
 * la liste est le tableau de `bo-news-desktop` (SPEC 032).
 */
@Component({
  selector: 'bo-news-page',
  imports: [FormsModule, NewsDesktop, RouterLink, RouterLinkActive, RouterOutlet, UiBadge, UiIcon],
  template: `
    <main class="flex min-h-full flex-col">
      @if (wide() && !editing()) {
        <bo-news-desktop />
      }
      @if (!wide() && !editing()) {
        <section aria-labelledby="news-heading" class="flex flex-col gap-3 px-4 pt-6 pb-28">
          <div class="flex items-center justify-between gap-3">
            <h1
              id="news-heading"
              class="font-heading text-[24px] font-extrabold text-ink lg:text-[26px]"
            >
              Actualités
            </h1>
            <a
              id="button-new-news"
              routerLink="/news/new"
              class="flex min-h-11 items-center gap-1.5 rounded-field bg-navy px-4 text-[15px] font-semibold text-white"
            >
              <ui-icon name="plus" [size]="16" />Nouvelle
            </a>
          </div>

          <div role="group" aria-label="Filtrer" class="flex flex-wrap gap-2">
            @for (f of filters(); track f.value) {
              <button
                type="button"
                class="min-h-11 rounded-full border-[1.5px] px-3.5 text-sm"
                [class]="
                  filter() === f.value
                    ? 'border-navy bg-navy font-medium text-white'
                    : 'border-line bg-white text-ink'
                "
                [attr.aria-pressed]="filter() === f.value"
                (click)="filter.set(f.value)"
              >
                {{ f.label }}
              </button>
            }
          </div>

          <div role="status" class="empty:hidden">
            @if (loading()) {
              <p class="text-gray">Chargement…</p>
            }
          </div>
          <div role="alert" class="empty:hidden">
            @if (error(); as text) {
              <p class="rounded-field bg-warning-bg p-3 text-sm text-error">{{ text }}</p>
            }
          </div>

          @if (!loading()) {
            @if (visible().length === 0) {
              <p
                id="news-empty"
                class="rounded-card border border-dashed border-line p-4 text-gray"
              >
                {{
                  items().length === 0
                    ? 'Aucune actualité pour le moment.'
                    : 'Aucune actualité ne correspond.'
                }}
              </p>
            } @else {
              <ul
                class="flex flex-col overflow-hidden rounded-card border border-line bg-white lg:gap-1.5 lg:overflow-visible lg:border-0 lg:bg-transparent"
                role="list"
              >
                @for (item of visible(); track item.id) {
                  <li class="border-b border-line-soft last:border-b-0 lg:border-0">
                    <a
                      [id]="'news-' + item.id"
                      [routerLink]="['/news', item.id]"
                      routerLinkActive
                      ariaCurrentWhenActive="page"
                      class="flex min-h-[88px] items-center gap-3 px-3.5 py-3 text-ink lg:min-h-0 lg:rounded-xl lg:border-[1.5px] lg:border-transparent lg:p-3 lg:aria-[current=page]:border-navy lg:aria-[current=page]:bg-white"
                    >
                      @if (item.cover; as cover) {
                        <img
                          [src]="cover.src"
                          alt=""
                          class="size-16 shrink-0 rounded-[10px] object-cover lg:h-11 lg:w-14 lg:rounded-lg"
                        />
                      } @else {
                        <span
                          aria-hidden="true"
                          class="flex size-16 shrink-0 items-center justify-center rounded-[10px] border-[1.5px] border-dashed border-line bg-line-soft text-gray lg:h-11 lg:w-14 lg:rounded-lg"
                          ><ui-icon name="image" [size]="20"
                        /></span>
                      }
                      <span class="flex min-w-0 grow flex-col gap-1.5">
                        <span
                          data-title
                          class="line-clamp-2 text-[15.5px] leading-snug font-semibold lg:text-[14.5px] lg:font-medium"
                          >{{ item.working.title.fr ?? 'Sans titre' }}</span
                        >
                        <span class="flex flex-wrap items-center gap-2">
                          <ui-badge [tone]="tone(item)">{{ statusLabels[item.status] }}</ui-badge>
                          <span class="text-[13px] text-gray">{{ dateOf(item) }}</span>
                          @if (item.emptyArFields.length > 0) {
                            <span class="text-xs font-medium text-warning">AR incomplet</span>
                          }
                        </span>
                      </span>
                      <ui-icon
                        name="chevron"
                        [size]="18"
                        class="text-gray lg:hidden rtl:-scale-x-100"
                      />
                    </a>
                  </li>
                }
              </ul>
            }
            <p class="px-1 text-[13px] leading-normal text-gray">
              Le site affiche les 3 dernières actualités publiées. Les brouillons ne sont visibles
              que dans le backoffice.
            </p>
          }
        </section>
      }

      <div class="min-w-0" [class.hidden]="!editing()">
        <router-outlet (activate)="editing.set(true)" (deactivate)="editing.set(false)" />
      </div>
    </main>
  `,
})
export class NewsPage {
  private readonly service = inject(NewsService);

  /** Au-delà de 1024 px : liste et éditeur côte à côte (le balisage diffère). */
  readonly wide = signal(false);
  private readonly router = inject(Router);
  readonly editing = signal(/\/news\/[^/?#]+/.test(this.router.url));
  readonly items = signal<NewsAdmin[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly filter = signal<Filter>('ALL');

  protected readonly statusLabels = STATUS_LABELS;

  protected readonly filters = computed(() => {
    const all = this.items();
    const published = all.filter(
      (n) => n.status === 'PUBLISHED' || n.status === 'PUBLISHED_MODIFIED',
    ).length;
    return [
      { value: 'ALL' as Filter, label: `Toutes (${all.length})` },
      { value: 'PUBLISHED' as Filter, label: `Publiées (${published})` },
      { value: 'DRAFT' as Filter, label: `Brouillons (${all.length - published})` },
    ];
  });

  protected readonly visible = computed(() => {
    return this.items().filter((n) => {
      const online = n.status === 'PUBLISHED' || n.status === 'PUBLISHED_MODIFIED';
      return this.filter() === 'ALL' || (this.filter() === 'PUBLISHED') === online;
    });
  });

  constructor() {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const query = window.matchMedia('(min-width: 64rem)');
      const follow = (e: { matches: boolean }) => this.wide.set(e.matches);
      follow(query);
      query.addEventListener('change', follow);
      inject(DestroyRef).onDestroy(() => query.removeEventListener('change', follow));
    }
    this.router.events.pipe(takeUntilDestroyed()).subscribe((e) => {
      if (e instanceof NavigationEnd) {
        this.editing.set(/\/news\/[^/?#]+/.test(e.urlAfterRedirects));
      }
    });
    // Sur ordinateur, la liste est celle de `bo-news-desktop`, qui charge ses propres lignes.
    effect(() => {
      this.service.changes();
      if (this.wide()) {
        return;
      }
      untracked(() => void this.load());
    });
  }

  protected async load(): Promise<void> {
    this.error.set(null);
    try {
      this.items.set(await this.service.list());
    } catch (e) {
      this.error.set(messageError(e));
    } finally {
      this.loading.set(false);
    }
  }

  protected tone(item: NewsAdmin) {
    return statusTone(item.status);
  }

  /** Date affichée (« 24 août 2026 »), l'heure programmée, ou « Pas de date ». */
  protected dateOf(item: NewsAdmin): string {
    if (item.status === 'SCHEDULED' && item.scheduledFor) {
      return `Le ${FORMAT_DATE.format(new Date(item.scheduledFor))} à ${item.scheduledFor.slice(11, 16)}`;
    }
    return item.working.displayDate
      ? FORMAT_DATE.format(new Date(`${item.working.displayDate}T00:00:00Z`))
      : 'Pas de date';
  }
}
