import { Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { UiBadge, UiIcon, UiSegmentedTabs, UiSortableList, UiTab } from 'ui';
import { messageError } from '../../auth/errors';
import { PublicationStatus } from '../../shared/bo-publication-header';
import { ActionList, ActionListItem } from './actions.models';
import { ActionsService } from './actions.service';

type StatusFilter = 'ALL' | PublicationStatus;

const STATUS_LABELS: Record<PublicationStatus, string> = {
  DRAFT: 'Brouillon',
  PUBLISHED: 'Publié',
  PUBLISHED_MODIFIED: 'Modifications non publiées',
  SCHEDULED: 'Programmé', // actualités seulement (SPEC 010)
};

const FORMAT_DATE = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Africa/Nouakchott',
});

/**
 * Liste des actions : `BO-Mobile-Actions` au téléphone (en-tête collé, années à segments avec compteur, lignes dans une
 * carte, aide sous la carte) et colonne de gauche de `BO-PC-Actions` sur ordinateur (SPEC 006.1). Recherche, filtre de
 * statut et lignes réordonnables viennent de la SPEC 006 (absents des planches, voir research.md R-04).
 * Sur ordinateur, l'éditeur s'ouvre à côté (`router-outlet`) ; au téléphone, il remplace la liste.
 */
@Component({
  selector: 'bo-actions-page',
  imports: [
    FormsModule,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    UiBadge,
    UiIcon,
    UiSegmentedTabs,
    UiSortableList,
  ],
  templateUrl: './actions-page.html',
})
export class ActionsPage {
  private readonly service = inject(ActionsService);

  /** Au-delà de 1024 px : liste et éditeur côte à côte (le balisage diffère, voir web/CLAUDE.md). */
  readonly wide = signal(false);
  /** Un éditeur (nouvelle action ou action existante) est ouvert dans le `router-outlet`. */
  readonly editing = signal(false);
  readonly list = signal<ActionList | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly year = signal<string>('');
  readonly status = signal<StatusFilter>('ALL');
  readonly search = signal('');

  protected readonly statusLabels = STATUS_LABELS;
  protected readonly panelOf = () => 'actions-panel';
  protected readonly statusOptions: { value: StatusFilter; label: string }[] = [
    { value: 'ALL', label: 'Tous les statuts' },
    { value: 'DRAFT', label: STATUS_LABELS.DRAFT },
    { value: 'PUBLISHED', label: STATUS_LABELS.PUBLISHED },
    { value: 'PUBLISHED_MODIFIED', label: STATUS_LABELS.PUBLISHED_MODIFIED },
  ];

  /** Années proposées (la plus récente d'abord), avec le nombre d'actions de chacune (FR-005). */
  protected readonly yearTabs = computed<UiTab[]>(() => {
    const list = this.list();
    if (!list) {
      return [];
    }
    return list.schoolYears.map((y) => ({
      value: String(y.start),
      label: `${y.label} · ${list.actions.filter((a) => a.schoolYear === y.start).length}`,
    }));
  });

  /** Actions de l'année choisie, dans l'ordre du site : la mise en avant d'abord, puis la position. */
  protected readonly yearActions = computed(() =>
    (this.list()?.actions ?? [])
      .filter((a) => String(a.schoolYear) === this.year())
      .sort((a, b) => Number(b.featured) - Number(a.featured) || a.position - b.position),
  );

  protected readonly filtered = computed(() => this.yearActions().length !== this.visible().length);

  /** L'ordre peut être changé : aucun filtre actif et au moins deux actions dans l'année. */
  protected readonly reorderable = computed(
    () => !this.filtered() && this.yearActions().length > 1,
  );

  protected readonly visible = computed(() => {
    const words = this.search().trim().toLocaleLowerCase('fr');
    return this.yearActions().filter(
      (a) =>
        (this.status() === 'ALL' || a.status === this.status()) &&
        (words === '' || (a.title ?? '').toLocaleLowerCase('fr').includes(words)),
    );
  });

  constructor() {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const query = window.matchMedia('(min-width: 64rem)');
      const follow = (e: { matches: boolean }) => this.wide.set(e.matches);
      follow(query);
      query.addEventListener('change', follow);
      inject(DestroyRef).onDestroy(() => query.removeEventListener('change', follow));
    }
    // Chargement initial, puis rechargement après chaque changement fait dans l'éditeur.
    effect(() => {
      this.service.changes();
      untracked(() => void this.load());
    });
  }

  protected async load(): Promise<void> {
    this.error.set(null);
    try {
      const list = await this.service.list();
      this.list.set(list);
      if (!list.schoolYears.some((y) => String(y.start) === this.year())) {
        this.year.set(String(list.currentSchoolYear));
      }
    } catch (e) {
      this.error.set(messageError(e));
    } finally {
      this.loading.set(false);
    }
  }

  protected statusOf(item: ActionListItem): string {
    return STATUS_LABELS[item.status];
  }

  protected statusTone(item: ActionListItem): 'success' | 'warning' | 'neutral' {
    return item.status === 'PUBLISHED'
      ? 'success'
      : item.status === 'PUBLISHED_MODIFIED'
        ? 'warning'
        : 'neutral';
  }

  /** « Salou Camara · 9 oct. à 18:40 ». */
  protected modifiedLine(item: ActionListItem): string | null {
    if (!item.updatedAt) {
      return null;
    }
    const when = FORMAT_DATE.format(new Date(item.updatedAt));
    return item.updatedBy ? `${item.updatedBy} · ${when}` : when;
  }

  // --- Ordre (FR-009) -----------------------------------------------------------------------------------------------

  protected readonly actionLabel = (item: ActionListItem) => item.title ?? 'Sans titre';

  /** Enregistre l'ordre proposé par la liste ; en cas d'échec, l'ordre précédent revient. */
  protected async reorderIds(ids: string[]): Promise<void> {
    const list = this.list();
    if (!list) {
      return;
    }
    const previous = list;
    this.list.set({
      ...list,
      actions: list.actions.map((a) =>
        ids.includes(a.id) ? { ...a, position: ids.indexOf(a.id) } : a,
      ),
    });
    this.message.set(null);
    try {
      await this.service.reorder(Number(this.year()), ids);
      this.message.set('Ordre enregistré. Le site le suit dans la minute.');
      await this.load();
    } catch (e) {
      this.list.set(previous);
      this.error.set(`L’ordre n’a pas pu être enregistré : ${messageError(e)}`);
      await this.load();
    }
  }
}
