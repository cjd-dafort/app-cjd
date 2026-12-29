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
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { UiBadge, UiIcon, UiSegmentedTabs, UiSortableList, UiTab } from 'ui';
import { messageError } from '../../auth/errors';
import { PublicationStatus } from '../../shared/bo-publication-header';
import {
  ActionList,
  ActionListItem,
  STATUS_LABELS,
  inSiteOrder,
  statusTone,
} from './actions.models';
import { ActionsService } from './actions.service';
import { ActionsDesktop } from './desktop/actions-desktop';

type StatusFilter = 'ALL' | PublicationStatus;

const FORMAT_DATE = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Africa/Nouakchott',
});

/** Écrans enfants sans la liste à côté : nouvelle action, éditeur, historique. */
function isFullWidth(url: string): boolean {
  return /\/actions\/(new|[^/]+\/(edit|history))$/.test(url.split(/[?#]/)[0]);
}

function linkedId(url: string): string | null {
  return /\/actions\/([^/]+)$/.exec(url.split(/[?#]/)[0])?.[1]?.replace(/^new$/, '') || null;
}

/**
 * Liste des actions : `BO-Mobile-Actions` au téléphone (en-tête collé, années à segments avec compteur, lignes dans une
 * carte, aide sous la carte) et colonne de gauche de `BO-PC-Actions` sur ordinateur (SPEC 006.1). Recherche, filtre de
 * statut et lignes réordonnables viennent de la SPEC 006 (absents des planches, voir research.md R-04).
 * Sur ordinateur, la fiche s'ouvre à côté (`router-outlet`) ; au téléphone, toucher une action ouvre l'éditeur, qui
 * remplace la liste (SPEC 006.3).
 */
@Component({
  selector: 'bo-actions-page',
  imports: [
    ActionsDesktop,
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
  private readonly router = inject(Router);

  /** L'éditeur et l'historique occupent toute la largeur (BO-PC-Action, BO-PC-Action-Historique) : la liste s'efface. */
  readonly fullWidth = signal(isFullWidth(this.router.url));
  /** Action désignée par l'adresse `/actions/:id`, ouverte dans la liste sur ordinateur. */
  readonly linked = signal(linkedId(this.router.url));

  /** Au-delà de 1024 px : liste et éditeur côte à côte (le balisage diffère, voir web/CLAUDE.md). */
  readonly wide = signal(false);
  /** Une fiche, un éditeur ou un historique est ouvert dans le `router-outlet`. */
  readonly editing = signal(false);
  readonly list = signal<ActionList | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly year = signal<string>('');
  readonly status = signal<StatusFilter>('ALL');
  readonly search = signal('');

  protected readonly statusLabels = STATUS_LABELS;
  /** En-tête collé du téléphone (titre, « Nouvelle », années) ; absent quand l'éditeur le remplace. */
  private readonly stickyHeader = viewChild<ElementRef<HTMLElement>>('stickyHeader');
  protected readonly panelOf = () => 'actions-panel';

  /**
   * WCAG 2.4.11 : le navigateur laisse en place une ligne déjà visible en partie, même si son haut est sous l'en-tête
   * collé. Au clavier, on l'aligne alors sous l'en-tête (`start` tient compte de `scroll-padding-top`). `nearest` ne
   * suffit pas quand la ligne est plus haute que la place restante (petit écran, zoom). Au toucher, rien ne bouge.
   */
  protected revealFocused(event: FocusEvent): void {
    const target = event.target as HTMLElement;
    const page = target.ownerDocument.documentElement;
    const hidden = parseFloat(getComputedStyle(page).scrollPaddingTop) || 0;
    if (target.matches(':focus-visible') && target.getBoundingClientRect().top < hidden) {
      target.scrollIntoView?.({ block: 'start' });
    }
  }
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
    inSiteOrder(this.list()?.actions ?? [], Number(this.year())),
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
    const navigation = this.router.events.subscribe((e) => {
      if (e instanceof NavigationEnd) {
        this.fullWidth.set(isFullWidth(e.urlAfterRedirects));
        this.linked.set(linkedId(e.urlAfterRedirects));
        const notice = typeof history === 'undefined' ? null : history.state?.notice;
        if (typeof notice === 'string') {
          this.message.set(notice);
          history.replaceState({ ...history.state, notice: null }, '');
        }
      }
    });
    inject(DestroyRef).onDestroy(() => navigation.unsubscribe());
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const query = window.matchMedia('(min-width: 64rem)');
      const follow = (e: { matches: boolean }) => this.wide.set(e.matches);
      follow(query);
      query.addEventListener('change', follow);
      inject(DestroyRef).onDestroy(() => query.removeEventListener('change', follow));
    }
    // WCAG 2.4.11 : l'en-tête collé publie sa hauteur (`--sticky-header-h`, lue par `scroll-padding-top` dans
    // styles.css) pour qu'un élément qui reçoit le focus ne se retrouve pas dessous ; 0 quand il n'est plus collé
    // (ordinateur). La hauteur varie : une ou plusieurs lignes d'années, zoom du texte.
    effect((onCleanup) => {
      const header = this.stickyHeader()?.nativeElement;
      const root = header?.ownerDocument.documentElement;
      if (!header || !root || typeof ResizeObserver === 'undefined') {
        return;
      }
      const publish = () => {
        const sticky = getComputedStyle(header).position === 'sticky';
        // + 8 px : l'anneau de focus (3 px, décalé de 2 px) reste lui aussi entièrement visible.
        const height = sticky ? Math.ceil(header.getBoundingClientRect().height) + 8 : 0;
        root.style.setProperty('--sticky-header-h', `${height}px`);
      };
      const observer = new ResizeObserver(publish);
      observer.observe(header);
      publish();
      onCleanup(() => {
        observer.disconnect();
        root.style.removeProperty('--sticky-header-h');
      });
    });
    // Chargement initial, puis rechargement après chaque changement fait dans l'éditeur.
    // Sur ordinateur, la liste est celle de `bo-actions-desktop`, qui charge ses propres lignes.
    effect(() => {
      this.service.changes();
      if (this.wide() && !this.fullWidth()) {
        return;
      }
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

  protected toneOf(item: ActionListItem) {
    return statusTone(item.status);
  }

  /** Fiche à côté de la liste sur ordinateur ; éditeur directement au téléphone (BO-Mobile-Actions). */
  protected linkOf(item: ActionListItem): string[] {
    return this.wide() ? ['/actions', item.id] : ['/actions', item.id, 'edit'];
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
      this.service.notifyChange(); // recharge la liste et la fiche ouverte
    } catch (e) {
      this.list.set(previous);
      this.error.set(`L’ordre n’a pas pu être enregistré : ${messageError(e)}`);
      await this.load();
    }
  }
}
