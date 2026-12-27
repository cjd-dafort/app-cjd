import {
  Component,
  DestroyRef,
  ElementRef,
  OnDestroy,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiActivityFeed, UiIcon, formatMru } from 'ui';
import { SessionService } from '../../auth/session.service';
import { monthOnly, today } from '../cash/dates';
import { DashboardSearch } from './dashboard-search';
import { Dashboard as DashboardData } from './dashboard.models';
import { DashboardService } from './dashboard.service';
import { TodoView, attentionSummary, desktopTodo, phoneTodo, todoView } from './todo-links';

const TONES: Record<TodoView['tone'], string> = {
  blue: 'bg-blue-soft text-blue',
  warning: 'bg-warning-bg text-warning',
  neutral: 'bg-neutral-bg text-neutral',
  error: 'bg-error-bg text-error',
};

/** Nombre d'activités montrées sur ordinateur ; le téléphone garde les dix de l'API. */
const DESKTOP_ACTIVITY = 4;

/**
 * Tableau de bord (SPEC 011 puis SPEC 030, planches `BO-Mobile-Accueil` et `BO-PC-Accueil`) : une seule requête, la
 * recherche à part. Au téléphone : salutation, « À faire », raccourcis, dernières modifications. À partir de 1024 px :
 * recherche, raccourcis, quatre repères, « À faire » du plus urgent au moins urgent, « Où est l'argent » et activité de
 * l'équipe. Le contenu dépend du rôle côté API ; l'écran n'affiche que ce qu'il reçoit.
 */
@Component({
  selector: 'bo-dashboard',
  imports: [DashboardSearch, RouterLink, UiActivityFeed, UiIcon],
  templateUrl: './dashboard.html',
})
export class Dashboard implements OnDestroy {
  readonly session = inject(SessionService);
  private readonly service = inject(DashboardService);

  readonly data = signal<DashboardData | null>(null);
  readonly loading = signal(true);
  readonly error = signal(false);
  /** Ordinateur ou téléphone : contenu et textes diffèrent. */
  protected readonly wide = signal(false);

  protected readonly todos = computed(() => {
    const items = this.data()?.todo ?? [];
    return this.wide()
      ? desktopTodo(items)
      : phoneTodo(items).map((item) => ({ item, view: todoView(item) }));
  });
  protected readonly summary = computed(() => attentionSummary(phoneTodo(this.data()?.todo ?? [])));
  protected readonly activity = computed(() => {
    const entries = this.data()?.activity ?? [];
    return this.wide() ? entries.slice(0, DESKTOP_ACTIVITY) : entries;
  });
  protected readonly greeting = computed(() => {
    const name = this.data()?.firstName;
    return name ? `Bonjour, ${name}` : 'Bonjour';
  });
  private readonly role = computed(() => this.session.user()?.role);
  /** Raccourcis de création : rôles éditoriaux pour les contenus, financiers pour l'argent. */
  protected readonly editorial = computed(
    () => this.role() === 'ADMIN' || this.role() === 'EDITOR',
  );
  protected readonly finance = computed(
    () => this.role() === 'ADMIN' || this.role() === 'TREASURER',
  );
  protected readonly admin = computed(() => this.role() === 'ADMIN');

  protected readonly tones = TONES;
  protected readonly action =
    'inline-flex h-11 items-center gap-2 rounded-[10px] border border-button-line bg-white px-3.5 font-medium whitespace-nowrap text-navy hover:bg-sand';
  protected readonly goldAction =
    'inline-flex h-11 items-center gap-2 rounded-[10px] bg-gold px-3.5 font-bold whitespace-nowrap text-navy';
  protected readonly tile =
    'flex min-w-0 flex-auto flex-col gap-px border-s border-line-soft px-[18px] py-[11px] first:border-s-0 @max-[880px]:border-t @max-[880px]:odd:border-s-0 @max-[880px]:[&:nth-child(-n+2)]:border-t-0';
  protected readonly tileText = 'break-words text-[13px] text-gray @min-[880px]:truncate';
  protected readonly tileValue = 'break-words text-[20px] font-semibold text-ink tabular-nums';
  protected readonly mru = formatMru;
  protected readonly date = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Africa/Nouakchott',
  })
    .format(new Date())
    .replace(/^./, (c) => c.toUpperCase());
  protected readonly month = monthOnly(today().slice(0, 7)).replace(/^./, (c) => c.toUpperCase());

  constructor() {
    if (typeof matchMedia === 'function') {
      const query = matchMedia('(min-width: 64rem)');
      this.wide.set(query.matches);
      const follow = (event: { matches: boolean }) => this.wide.set(event.matches);
      query.addEventListener('change', follow);
      inject(DestroyRef).onDestroy(() => query.removeEventListener('change', follow));
    }
    void this.load();
  }

  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');

  /** « Réessayer » disparaît : le focus reste sur la page. */
  protected retry(): void {
    this.main().nativeElement.focus();
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(false);
    try {
      this.data.set(await this.service.read());
    } catch {
      this.error.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  protected percent(collected: number, expected: number): string {
    return expected > 0 ? `${Math.round((100 * collected) / expected)} %` : '—';
  }

  ngOnDestroy(): void {
    this.session.accessRefused.set(null);
  }
}
