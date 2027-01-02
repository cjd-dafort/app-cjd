import {
  DestroyRef,
  Component,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, RouterLink, RouterOutlet } from '@angular/router';
import { UiIcon, formatMru } from 'ui';
import { SessionService } from '../../auth/session.service';
import { AccountsDialog } from './accounts-dialog';
import { CategoriesDialog } from './categories-dialog';
import { HasUnsavedChanges } from '../../shared/unsaved-changes';
import { CashJournalDesktop } from './cash-journal-desktop';
import { CashJournalMobile, CashMobileState } from './cash-journal-mobile';
import { CashListState } from './cash-list-state';
import { AccountList, CashCount, Category, DATE_PENDING, fiscalYearLabel } from './cash.models';
import { CashService, cashError } from './cash.service';
import { monthName, today } from './dates';

/**
 * Caisse (SPEC 013, planches BO-Mobile-Caisse et BO-PC-Caisse) : comptes, total disponible et opérations. Au téléphone,
 * cartes et journal filtré ; sur ordinateur, la liste commune et sa fiche à droite (SPEC 011.2). La saisie et la page
 * entière d'une opération remplacent la liste (FR-017).
 */
@Component({
  selector: 'bo-cash-page',
  imports: [
    RouterLink,
    RouterOutlet,
    UiIcon,
    AccountsDialog,
    CashJournalDesktop,
    CashJournalMobile,
    CategoriesDialog,
  ],
  providers: [CashMobileState, CashListState],
  templateUrl: './cash-page.html',
})
export class CashPage implements HasUnsavedChanges {
  private readonly journal = viewChild(CashJournalDesktop);
  private readonly service = inject(CashService);
  protected readonly isAdmin = inject(SessionService).isAdmin;

  protected readonly mobile = inject(CashMobileState);
  protected readonly list = inject(CashListState);

  /** Au-delà de 1024 px : liste commune et fiche à droite ; en dessous, cartes (le balisage diffère). */
  readonly wide = signal(false);
  /** Une saisie ou un détail est ouvert dans le `router-outlet`. */
  readonly child = signal(false);
  private readonly injector = inject(Injector);
  private readonly route = inject(ActivatedRoute);
  /** Opération ouverte à la place du journal, pour y rendre le focus au retour. */
  private openedId: string | null = null;
  /** Élément qui a ouvert l'écran (ligne du journal, lien du panneau), rendu au retour en priorité. */
  private opener: string | null = null;

  readonly overview = signal<AccountList | null>(null);
  readonly categories = signal<Category[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  /** Bandeau « {mois} à clôturer » (BO-PC-Caisse) ; absent si aucun mois n'est à clôturer. */
  /** Derniers contrôles des comptes Espèces : bandeau et « Compté le … » (ordinateur). */
  readonly counts = signal<CashCount[] | null>(null);

  readonly toClose = signal<{ title: string; text: string } | null>(null);

  readonly accountsOpen = signal(false);
  readonly categoriesOpen = signal(false);

  /**
   * Exercice affiché dès le premier rendu (calculé sur la date du jour de l'appareil, bascule au 1er septembre) puis
   * celui de l'API, qui fait foi : l'en-tête n'attend pas le réseau (LCP mobile, T061). Seul un appareil hors du
   * fuseau de Nouakchott (UTC+0) peut différer, la nuit du 31 août, jusqu'à la réponse de l'API.
   */
  protected readonly fiscalYear = computed(() => {
    const o = this.overview();
    if (o) {
      return fiscalYearLabel(o.fiscalYear);
    }
    const [year, month] = today().split('-').map(Number);
    return fiscalYearLabel(month >= 9 ? year : year - 1);
  });

  /** Un seul bouton doré à l'écran : celui de la fiche quand elle est ouverte (SPEC 011.2, FR-005). */
  protected readonly detailOpen = computed(() => this.list.openId() !== null);

  constructor() {
    // Lien « À faire » du tableau de bord (SPEC 011) : `?status=PENDING` ou `REJECTED`, toutes périodes.
    const fromLink = this.route.snapshot.queryParamMap.get('status');
    if (fromLink === 'PENDING' || fromLink === 'REJECTED' || fromLink === DATE_PENDING) {
      this.mobile.showStatus(fromLink);
      this.list.showStatus(fromLink);
    }
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const query = window.matchMedia('(min-width: 64rem)');
      const follow = (e: { matches: boolean }) => this.wide.set(e.matches);
      follow(query);
      query.addEventListener('change', follow);
      inject(DestroyRef).onDestroy(() => query.removeEventListener('change', follow));
    }
    // Comptes et catégories : au chargement et après chaque changement.
    effect(() => {
      this.service.changes();
      untracked(() => void this.loadOverview());
    });
    effect(() => {
      this.service.changes();
      if (this.wide()) {
        untracked(() => void this.loadClosing());
      }
    });
    // Journal du téléphone : à chaque filtre, page ou changement, sans attendre les comptes (LCP mobile).
    effect(() => {
      if (this.wide()) {
        return;
      }
      this.mobile.filter();
      this.mobile.page();
      this.service.changes();
      untracked(() => void this.mobile.load());
    });
  }

  protected async loadOverview(): Promise<void> {
    try {
      const [overview, categories] = await Promise.all([
        this.service.accounts(),
        this.service.categories(),
      ]);
      this.overview.set(overview);
      this.categories.set(categories);
      this.error.set(null);
    } catch (error) {
      this.error.set(cashError(error));
    } finally {
      this.loading.set(false);
    }
  }

  /** Le bandeau est un rappel : en cas d'échec, la caisse reste utilisable et le lien d'en-tête revient. */
  private async loadClosing(): Promise<void> {
    try {
      const [{ nextMonth }, counts] = await Promise.all([
        this.service.closings(),
        this.service.counts(),
      ]);
      this.counts.set(counts);
      if (!nextMonth) {
        this.toClose.set(null);
        return;
      }
      const checks = await this.service.closingChecks(nextMonth);
      const gap = counts.reduce((sum, c) => sum + (c.last?.gap ?? 0), 0);
      const cash = counts.reduce((sum, c) => sum + c.balance, 0);
      const month = monthName(nextMonth).split(' ')[0];
      this.toClose.set({
        title: `${month.charAt(0).toUpperCase()}${month.slice(1)} à clôturer`,
        text:
          `${checks.operationCount} opération${checks.operationCount > 1 ? 's' : ''} validée${checks.operationCount > 1 ? 's' : ''}, ` +
          `écart de caisse ${formatMru(gap)} MRU. Espèces attendues aujourd’hui : ${formatMru(cash)} MRU.`,
      });
    } catch {
      this.toClose.set(null);
    }
  }

  /**
   * La saisie ou le détail remplace le journal (téléphone et ordinateur, FR-017) : le focus passe à son titre, sinon
   * il tomberait sur la page (WCAG 2.4.3).
   */
  hasUnsavedChanges(): boolean {
    return this.journal()?.hasUnsavedChanges() ?? false;
  }

  protected childOpened(): void {
    this.child.set(true);
    this.openedId = this.route.firstChild?.snapshot.paramMap.get('id') ?? null;
    // Au moment de l'activation, le lien cliqué a encore le focus.
    const active = typeof document !== 'undefined' ? document.activeElement?.id : undefined;
    this.opener = active && /^row-/.test(active) ? active : null;
    afterNextRender(
      () => {
        // La page entière change : on repart du haut, sinon le titre focalisé resterait hors de l'écran.
        window.scrollTo?.({ top: 0 });
        (
          document.getElementById('transaction-title') ?? document.getElementById('detail-title')
        )?.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }

  /**
   * Au retour au journal, le focus revient sur l'élément qui a ouvert l'écran (ligne de la liste), sinon sur la
   * ligne de l'opération, sinon sur le titre du journal.
   */
  protected childClosed(): void {
    this.child.set(false);
    const id = this.openedId;
    const opener = this.opener;
    this.openedId = null;
    this.opener = null;
    afterNextRender(
      () =>
        (
          (opener && document.getElementById(opener)) ||
          (id && document.getElementById(`row-${id}`)) ||
          document.getElementById('journal-heading') ||
          document.querySelector<HTMLElement>('ui-data-list section')
        )?.focus(),
      { injector: this.injector },
    );
  }
}
