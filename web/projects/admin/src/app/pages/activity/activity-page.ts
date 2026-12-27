import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { RouterLink } from '@angular/router';
import { UiIcon, dayKey } from 'ui';
import { saveBlob } from '../../shared/save-blob';
import { ActivityDayList } from './activity-day-list';
import {
  ActivityFilter,
  ActivityFilters,
  INITIAL_FILTER,
  isInitial,
  isReversed,
  toQuery,
} from './activity-filters';
import { duration } from './activity-format';
import { ActivityJournalDesktop } from './activity-journal-desktop';
import { AuditLogChoices, AuditLogPage } from './activity.models';
import { ActivityService } from './activity.service';

/**
 * Journal d'activité (SPEC 011.1 ; planches BO-Mobile-Journal et BO-PC-Journal) : administrateurs seulement (garde de
 * route et API). Au téléphone, groupes par jour et export CSV, 50 activités par page ; à partir de 1024 px, la liste
 * commune du backoffice (SPEC 030, {@link ActivityJournalDesktop}).
 */
@Component({
  selector: 'bo-activity-page',
  imports: [RouterLink, UiIcon, ActivityFilters, ActivityJournalDesktop, ActivityDayList],
  template: `
    @if (wide()) {
      <bo-activity-journal-desktop />
    } @else {
      <main class="flex min-h-full flex-col">
        <header
          class="flex items-center gap-2 bg-white px-4 pt-3.5 pb-3 lg:min-h-[76px] lg:gap-6 lg:border-b lg:border-line lg:bg-sand lg:px-8"
        >
          <a
            routerLink="/more"
            aria-label="Retour"
            class="-ms-2.5 flex size-11 shrink-0 items-center justify-center text-ink lg:hidden"
          >
            <ui-icon name="chevron" [size]="22" class="rotate-180" />
          </a>
          <div class="flex min-w-0 grow flex-col">
            <h1 class="font-heading text-[24px] font-extrabold text-ink lg:text-[26px]">
              Journal d’activité
            </h1>
            <p class="hidden text-[13px] text-gray lg:block">Qui a fait quoi, et quand</p>
          </div>
          <button
            type="button"
            class="flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-field border-[1.5px] border-line-strong bg-white text-[15px] font-medium text-navy disabled:opacity-50 aria-disabled:opacity-50 lg:px-4"
            [disabled]="!canExport()"
            [attr.aria-disabled]="exporting() || null"
            (click)="export()"
          >
            <ui-icon name="download" [size]="18" />
            <span class="sr-only lg:not-sr-only">{{
              exporting() ? 'Export en cours…' : 'Exporter'
            }}</span>
          </button>
        </header>

        <div
          class="border-b border-line bg-white px-4 pb-3 lg:border-0 lg:bg-transparent lg:px-8 lg:pt-5 lg:pb-0"
        >
          <bo-activity-filters [(filter)]="filter" [choices]="choices()" [compact]="!wide()" />
        </div>

        <div class="flex flex-col gap-4 px-4 pt-4 pb-28 lg:px-8 lg:pb-10">
          <div role="alert" class="empty:hidden">
            @if (exportFailed()) {
              <p class="rounded-field bg-error-bg p-3 text-error">
                Le journal n’a pas pu être exporté. Réessayez.
              </p>
            }
          </div>
          @if (choicesFailed() && !error()) {
            <div
              role="alert"
              class="flex flex-wrap items-center gap-3 rounded-card bg-error-bg p-4"
            >
              <p class="text-error">
                Les filtres « Personne » et « Domaine » n’ont pas pu être chargés.
              </p>
              <button type="button" [class]="button" (click)="retry()">Réessayer</button>
            </div>
          }
          <p
            #count
            tabindex="-1"
            role="status"
            class="text-[14px] text-gray"
            data-testid="activity-count"
          >
            {{ status() }}
          </p>

          @if (error()) {
            <div
              role="alert"
              class="flex flex-wrap items-center gap-3 rounded-card bg-error-bg p-4"
            >
              <p class="text-error">Le journal n’a pas pu être chargé.</p>
              <button type="button" [class]="button" (click)="retry()">Réessayer</button>
            </div>
          } @else if (data(); as d) {
            @if (d.items.length === 0) {
              <div
                class="flex flex-col items-start gap-3 rounded-card border border-line bg-white p-4"
              >
                <p class="text-gray">Aucune activité pour ces filtres.</p>
                @if (!initial()) {
                  <button type="button" [class]="button" (click)="reset()">
                    Réinitialiser les filtres
                  </button>
                }
              </div>
            } @else {
              <bo-activity-day-list [items]="d.items" [now]="now()" />
            }
            @if (pages() > 1) {
              <nav aria-label="Pages du journal" class="flex items-center justify-between gap-3">
                <button type="button" [class]="button" [disabled]="page() === 0" (click)="go(-1)">
                  Précédent
                </button>
                <span class="text-[14px] text-gray">Page {{ page() + 1 }} sur {{ pages() }}</span>
                <button
                  type="button"
                  [class]="button"
                  [disabled]="page() + 1 >= pages()"
                  (click)="go(1)"
                >
                  Suivant
                </button>
              </nav>
            }
          }

          <p class="text-[13px] text-gray" data-testid="activity-retention">{{ footer() }}</p>
        </div>
      </main>
    }
  `,
})
export class ActivityPage {
  static readonly SIZE = 50;

  private readonly service = inject(ActivityService);
  private readonly document = inject(DOCUMENT);
  /** Absent sur ordinateur, où la liste commune tient l'écran. */
  private readonly count = viewChild<ElementRef<HTMLElement>>('count');

  readonly filter = signal<ActivityFilter>(INITIAL_FILTER);
  readonly page = signal(0);
  readonly data = signal<AuditLogPage | null>(null);
  readonly choices = signal<AuditLogChoices | null>(null);
  readonly choicesFailed = signal(false);
  readonly loading = signal(true);
  readonly error = signal(false);
  readonly exporting = signal(false);
  readonly exportFailed = signal(false);
  readonly now = signal(new Date());
  /** Liste commune (ordinateur) ou liste par jour (téléphone) : le balisage diffère. */
  protected readonly wide = signal(false);

  protected readonly button =
    'min-h-11 rounded-field border-[1.5px] border-line-strong bg-white px-4 font-medium text-navy disabled:opacity-50';
  protected readonly initial = computed(() => isInitial(this.filter()));
  protected readonly pages = computed(() =>
    Math.ceil((this.data()?.total ?? 0) / ActivityPage.SIZE),
  );
  protected readonly canExport = computed(
    () => !this.error() && !!this.data()?.total && !isReversed(this.filter()),
  );
  protected readonly status = computed(() => {
    if (this.exporting()) {
      return 'Export en cours…';
    }
    if (this.loading()) {
      return 'Chargement…';
    }
    const total = this.data()?.total ?? 0;
    return this.error()
      ? ''
      : `${total.toLocaleString('fr-FR')} ${total > 1 ? 'activités' : 'activité'}`;
  });
  /** Durées réellement appliquées (FR-014), reçues de l'API. */
  protected readonly footer = computed(() => {
    const retention = this.choices()?.retention;
    const kept = retention
      ? `Conservé ${duration(retention.generalMonths)}, ${duration(retention.financeMonths)} pour les activités financières. `
      : '';
    return `${kept}Réservé aux administrateurs. Une modification montre l’ancienne et la nouvelle valeur.`;
  });

  /** Numéro du dernier chargement : une réponse plus ancienne est ignorée. */
  private latest = 0;
  private choicesAsked = false;
  /** Dernier chargement demandé, terminé ou non. */
  private loaded: Promise<void> = Promise.resolve();
  /** Derniers filtres cohérents : la liste et ses pages y restent pendant qu'une période inversée est corrigée. */
  private applied = INITIAL_FILTER;

  constructor() {
    if (typeof matchMedia === 'function') {
      const query = matchMedia('(min-width: 64rem)');
      this.wide.set(query.matches);
      const follow = (event: { matches: boolean }) => this.wide.set(event.matches);
      query.addEventListener('change', follow);
      inject(DestroyRef).onDestroy(() => query.removeEventListener('change', follow));
    }
    effect(() => {
      const filter = this.filter();
      // Sur ordinateur, la liste commune charge elle-même : rien à faire ici.
      if (this.wide()) {
        return;
      }
      untracked(() => {
        if (!this.choicesAsked) {
          this.choicesAsked = true;
          void this.loadChoices();
        }
        this.exportFailed.set(false);
        if (!isReversed(filter)) {
          this.applied = filter;
          this.page.set(0);
          this.loaded = this.load();
        }
      });
    });
  }

  protected async go(step: number): Promise<void> {
    this.page.update((page) => page + step);
    this.loaded = this.load();
    await this.loaded;
    // Le bas de la page a changé : la lecture reprend en haut de la nouvelle.
    this.count()?.nativeElement.focus();
  }

  protected reset(): void {
    this.filter.set(INITIAL_FILTER);
    // Le bouton disparaît avec le message : le focus passe au nombre d'activités.
    this.count()?.nativeElement.focus();
  }

  /** Recharge ce qui a échoué ; le bouton disparaît alors, le focus passe au nombre d'activités. */
  protected retry(): void {
    if (this.choicesFailed()) {
      void this.loadChoices();
    }
    if (this.error()) {
      this.loaded = this.load();
    }
    this.count()?.nativeElement.focus();
  }

  protected async export(): Promise<void> {
    if (this.exporting()) {
      return;
    }
    this.exporting.set(true);
    this.exportFailed.set(false);
    try {
      // Un filtre vient de changer : la liste attendue peut être vide, rien n'est alors à exporter.
      await this.loaded;
      if (!this.canExport()) {
        return;
      }
      const file = await this.service.export(toQuery(this.filter()));
      saveBlob(file, `journal-activite-${dayKey(new Date())}.csv`, this.document);
    } catch {
      this.exportFailed.set(true);
    } finally {
      this.exporting.set(false);
    }
  }

  private async loadChoices(): Promise<void> {
    try {
      this.choices.set(await this.service.choices());
      this.choicesFailed.set(false);
    } catch {
      this.choicesFailed.set(true);
    }
  }

  private async load(): Promise<void> {
    const request = ++this.latest;
    this.loading.set(true);
    const now = new Date();
    try {
      const data = await this.service.list(
        toQuery(this.applied, now),
        this.page(),
        ActivityPage.SIZE,
      );
      if (request === this.latest) {
        this.now.set(now);
        this.data.set(data);
        this.error.set(false);
      }
    } catch {
      if (request === this.latest) {
        this.error.set(true);
      }
    } finally {
      if (request === this.latest) {
        this.loading.set(false);
      }
    }
  }
}
