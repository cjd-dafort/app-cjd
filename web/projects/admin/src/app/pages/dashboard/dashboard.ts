import { Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiActivityFeed, UiBadge, UiIcon, capitalize, relativeDate } from 'ui';
import { SessionService } from '../../auth/session.service';
import { BoPageHeader } from '../../layout/bo-page-header';
import { shortDate } from '../messages/date-format';
import { Dashboard as DashboardData, DashboardAction } from './dashboard.models';
import { DashboardService } from './dashboard.service';
import { TodoView, attentionSummary, todoView } from './todo-links';

const TONES: Record<TodoView['tone'], string> = {
  blue: 'bg-blue-soft text-blue',
  warning: 'bg-warning-bg text-warning',
  neutral: 'bg-neutral-bg text-neutral',
  error: 'bg-error-bg text-error',
};

const STATUS: Record<
  DashboardAction['status'],
  { label: string; tone: 'neutral' | 'success' | 'warning' }
> = {
  DRAFT: { label: 'Brouillon', tone: 'neutral' },
  PUBLISHED: { label: 'Publié', tone: 'success' },
  PUBLISHED_MODIFIED: { label: 'Modifications non publiées', tone: 'warning' },
};

/**
 * Tableau de bord (SPEC 011, planches `BO-Mobile-Accueil` et `BO-PC-Accueil`) : une seule requête (FR-005). Au
 * téléphone : salutation, « À faire », raccourcis, dernières modifications. Au-delà de 1024 px : deux colonnes,
 * « À faire » et actions de l'année à gauche, messages récents et activité de l'équipe à droite. Le contenu dépend du
 * rôle côté API ; l'écran n'affiche que ce qu'il reçoit.
 */
@Component({
  selector: 'bo-dashboard',
  imports: [BoPageHeader, RouterLink, UiActivityFeed, UiBadge, UiIcon],
  templateUrl: './dashboard.html',
})
export class Dashboard implements OnDestroy {
  readonly session = inject(SessionService);
  private readonly service = inject(DashboardService);

  readonly data = signal<DashboardData | null>(null);
  readonly loading = signal(true);
  readonly error = signal(false);

  protected readonly todos = computed(() =>
    (this.data()?.todo ?? []).map((item) => ({ item, view: todoView(item) })),
  );
  protected readonly summary = computed(() => attentionSummary(this.data()?.todo ?? []));
  protected readonly itemCount = computed(() => {
    const n = this.data()?.todo.length ?? 0;
    return n > 1 ? `${n} éléments` : `${n} élément`;
  });
  protected readonly greeting = computed(() => {
    const name = this.data()?.firstName;
    return name ? `Bonjour, ${name}` : 'Bonjour';
  });
  /** Raccourcis de création (US3) : rôles éditoriaux seulement (l'API refuserait le trésorier). */
  protected readonly editorial = computed(() => {
    const role = this.session.user()?.role;
    return role === 'ADMIN' || role === 'EDITOR';
  });

  protected readonly tones = TONES;
  protected readonly status = STATUS;
  protected readonly shortDate = shortDate;

  constructor() {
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

  protected modified(iso: string | null): string {
    return iso ? capitalize(relativeDate(iso)) : 'Jamais';
  }

  protected where(action: DashboardAction): string {
    const date = action.date
      ? new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(
          new Date(`${action.date}T12:00:00Z`),
        )
      : null;
    return [action.place, date].filter(Boolean).join(' · ');
  }

  ngOnDestroy(): void {
    this.session.accessRefused.set(null);
  }
}
