import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  input,
  model,
  viewChild,
} from '@angular/core';
import { UiIcon } from 'ui';
import { ActivityDomain, AuditLogChoices, AuditLogQuery } from './activity.models';
import { PERIODS, Period, periodRange } from './period';

/** Valeur du filtre « Personne » pour les activités sans personne. */
export const AUTOMATIC = 'AUTOMATIC';
/** Attente après la dernière lettre avant de chercher. */
export const SEARCH_DELAY_MS = 300;

/** État des filtres ; `from` et `to` ne servent que pour une période personnalisée. */
export interface ActivityFilter {
  person: string;
  domain: ActivityDomain | '';
  period: Period;
  from: string;
  to: string;
  /** Texte tel que saisi : espace final compris, sinon le mot suivant s'y collerait. */
  search: string;
}

/** État à l'ouverture (FR-016 : 30 derniers jours). */
export const INITIAL_FILTER: ActivityFilter = {
  person: '',
  domain: '',
  period: 'DAYS_30',
  from: '',
  to: '',
  search: '',
};

export function isInitial(filter: ActivityFilter): boolean {
  return (
    !filter.person &&
    !filter.domain &&
    !filter.search.trim() &&
    filter.period === INITIAL_FILTER.period
  );
}

/** Vrai si la période personnalisée finit avant de commencer. */
export function isReversed(filter: ActivityFilter): boolean {
  return filter.period === 'CUSTOM' && !!filter.from && !!filter.to && filter.from > filter.to;
}

export function toQuery(filter: ActivityFilter, now: Date = new Date()): AuditLogQuery {
  const { from, to } = filter.period === 'CUSTOM' ? filter : periodRange(filter.period, now);
  const automatic = filter.person === AUTOMATIC;
  return {
    from,
    to,
    userId: automatic ? '' : filter.person,
    automatic,
    domain: filter.domain,
    q: filter.search.trim(),
  };
}

/** Filtres du journal (FR-015 à FR-019) : empilés au téléphone, en ligne à partir de 1024 px. */
@Component({
  selector: 'bo-activity-filters',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiIcon],
  template: `
    <form
      class="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center"
      role="search"
      aria-label="Filtrer le journal"
      (submit)="$event.preventDefault(); commitSearch()"
    >
      <select #first [class]="select" aria-label="Personne" (change)="set('person', $event)">
        <option value="" [selected]="!filter().person">Toutes les personnes</option>
        @for (author of choices()?.authors; track author.id) {
          <option [value]="author.id" [selected]="filter().person === author.id">
            {{ author.name }}
          </option>
        }
        @if (choices()?.automatic) {
          <option [value]="automatic" [selected]="filter().person === automatic">
            Activités automatiques
          </option>
        }
      </select>
      <select [class]="select" aria-label="Domaine" (change)="set('domain', $event)">
        <option value="" [selected]="!filter().domain">Tous les domaines</option>
        @for (domain of choices()?.domains; track domain.value) {
          <option [value]="domain.value" [selected]="filter().domain === domain.value">
            {{ domain.label }}
          </option>
        }
      </select>
      <select [class]="select" aria-label="Période" (change)="setPeriod($event)">
        @for (period of periods; track period.value) {
          <option [value]="period.value" [selected]="filter().period === period.value">
            {{ period.label }}
          </option>
        }
      </select>
      @if (filter().period === 'CUSTOM') {
        <div class="grid grid-cols-2 gap-3 lg:flex">
          <label class="flex min-w-0 items-center gap-2 text-[14px] text-ink">
            Du
            <input
              type="date"
              [class]="date"
              [value]="filter().from"
              [attr.aria-invalid]="reversed()"
              [attr.aria-describedby]="reversed() ? 'period-error' : null"
              (change)="set('from', $event)"
            />
          </label>
          <label class="flex min-w-0 items-center gap-2 text-[14px] text-ink">
            Au
            <input
              type="date"
              [class]="date"
              [value]="filter().to"
              [attr.aria-invalid]="reversed()"
              [attr.aria-describedby]="reversed() ? 'period-error' : null"
              (change)="set('to', $event)"
            />
          </label>
        </div>
      }
      <div class="relative lg:min-w-[240px] lg:flex-1">
        <ui-icon
          name="search"
          [size]="18"
          class="pointer-events-none absolute start-3.5 top-[13px] text-gray"
        />
        <input
          type="search"
          aria-label="Rechercher"
          [placeholder]="
            compact() ? 'Nom, montant, n° de carte…' : 'Rechercher (nom, montant, n° de carte…)'
          "
          maxlength="100"
          autocomplete="off"
          class="h-11 w-full rounded-field border-[1.5px] border-field bg-white ps-[42px] pe-3 text-[16px] text-ink placeholder:text-gray"
          [value]="filter().search"
          (input)="typed($event)"
          (change)="commitSearch()"
        />
      </div>
      @if (!initial()) {
        <button
          type="button"
          class="min-h-11 self-start rounded-field px-2 font-medium text-blue lg:self-auto"
          (click)="reset()"
        >
          Réinitialiser
        </button>
      }
      <div id="period-error" role="alert" class="text-[14px] text-error empty:hidden lg:basis-full">
        @if (reversed()) {
          <p>La date de début est après la date de fin.</p>
        }
      </div>
    </form>
  `,
})
export class ActivityFilters {
  readonly filter = model.required<ActivityFilter>();
  readonly choices = input<AuditLogChoices | null>(null);
  /** Téléphone : texte indicatif court, qui tient dans le champ. */
  readonly compact = input(false);
  private readonly first = viewChild.required<ElementRef<HTMLSelectElement>>('first');

  protected readonly automatic = AUTOMATIC;
  protected readonly periods = PERIODS;
  protected readonly initial = computed(() => isInitial(this.filter()));
  protected readonly reversed = computed(() => isReversed(this.filter()));
  protected readonly select =
    'h-11 w-full rounded-field border-[1.5px] border-field bg-white px-3 text-[16px] text-ink lg:w-[216px]';
  protected readonly date =
    'h-11 w-full min-w-0 rounded-field border-[1.5px] border-field bg-white px-2 text-[16px] text-ink';

  private timer: ReturnType<typeof setTimeout> | undefined;
  /** Texte saisi, pas encore cherché. */
  private pending: string | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected set(key: 'person' | 'domain' | 'from' | 'to', event: Event): void {
    const value = (event.target as HTMLInputElement | HTMLSelectElement).value;
    this.filter.update((current) => ({ ...current, [key]: value }));
  }

  /** Une période personnalisée part des jours affichés : la liste ne change pas avant la première correction. */
  protected setPeriod(event: Event): void {
    const period = (event.target as HTMLSelectElement).value as Period;
    this.filter.update((current) => ({
      ...current,
      period,
      ...(period === 'CUSTOM' && current.period !== 'CUSTOM'
        ? periodRange(current.period)
        : { from: '', to: '' }),
    }));
  }

  protected typed(event: Event): void {
    this.pending = (event.target as HTMLInputElement).value;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.commitSearch(), SEARCH_DELAY_MS);
  }

  /** Entrée, sortie du champ ou fin de l'attente. */
  protected commitSearch(): void {
    clearTimeout(this.timer);
    const search = this.pending;
    this.pending = null;
    if (search !== null && search !== this.filter().search) {
      this.filter.update((current) => ({ ...current, search }));
    }
  }

  protected reset(): void {
    clearTimeout(this.timer);
    this.pending = null;
    this.filter.set(INITIAL_FILTER);
    // Le bouton disparaît : le focus revient au premier filtre.
    this.first().nativeElement.focus();
  }
}
