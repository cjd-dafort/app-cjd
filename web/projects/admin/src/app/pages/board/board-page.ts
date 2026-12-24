import {
  Component,
  DestroyRef,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { UiAvatar, UiBadge, UiIcon, UiSegmentedTabs, UiSortableList, UiTab } from 'ui';
import { messageError } from '../../auth/errors';
import { SessionService } from '../../auth/session.service';
import { BoConfirmDialog } from '../../shared/bo-confirm-dialog';
import { BoFormDialog } from '../../shared/bo-form-dialog';
import { AudienceForm } from './audience-form';
import { AUDIENCE_LABELS, Audience, BoardMember, Partner } from './board.models';
import { BoardService } from './board.service';
import { MemberForm } from './member-form';

/**
 * Bureau et partenaires (maquettes `BO-Mobile-Bureau` et `BO-PC-Bureau`) : au téléphone, onglets Bureau / Partenaires /
 * Textes ; sur ordinateur, les trois cartes ensemble. Les changements sont publiés immédiatement (FR-002). Membres et
 * publics en feuille (`bo-form-dialog`) ; un partenaire a sa page (SPEC 007.2).
 */
@Component({
  selector: 'bo-board-page',
  imports: [
    RouterLink,
    UiAvatar,
    UiBadge,
    UiIcon,
    UiSegmentedTabs,
    UiSortableList,
    BoConfirmDialog,
    BoFormDialog,
    MemberForm,
    AudienceForm,
  ],
  templateUrl: './board-page.html',
})
export class BoardPage {
  private readonly service = inject(BoardService);
  private readonly session = inject(SessionService);

  protected readonly confirmDeletion = viewChild.required<BoConfirmDialog>('confirmDeletion');

  /** Au-delà de 1024 px : les trois cartes ensemble ; en dessous : onglets (le balisage diffère). */
  readonly wide = signal(false);
  /** Onglet affiché au téléphone : `board`, `partners` ou `audiences`. */
  readonly tab = signal<string>('board');
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly members = signal<BoardMember[]>([]);
  readonly former = signal<BoardMember[]>([]);
  readonly partners = signal<Partner[]>([]);
  readonly audiences = signal<Audience[]>([]);
  readonly showFormer = signal(false);

  /** Ce qui est en cours d'édition : `'new'` pour un ajout, l'élément sinon, `null` fenêtre fermée. */
  readonly editingMember = signal<BoardMember | 'new' | null>(null);
  readonly editingAudience = signal<Audience | null>(null);
  protected readonly pendingDeletion = signal<BoardMember | null>(null);

  protected readonly isAdmin = this.session.isAdmin;
  protected readonly audienceLabels = AUDIENCE_LABELS;
  protected readonly panelOf = () => 'board-panel';
  protected readonly tabs = computed<UiTab[]>(() => [
    { value: 'board', label: `Bureau · ${this.members().length}` },
    { value: 'partners', label: `Partenaires · ${this.partners().length}` },
    { value: 'audiences', label: 'Textes' },
  ]);
  protected readonly memberLabel = (m: BoardMember) => m.name;
  protected readonly partnerLabel = (p: Partner) => p.name;

  constructor() {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const query = window.matchMedia('(min-width: 64rem)');
      const follow = (e: { matches: boolean }) => this.wide.set(e.matches);
      follow(query);
      query.addEventListener('change', follow);
      inject(DestroyRef).onDestroy(() => query.removeEventListener('change', follow));
    }
    // Retour de la page d'un partenaire : son message, sur l'onglet « Partenaires ».
    // Posé après le premier rendu : la région role="status" existe déjà, le message est donc annoncé.
    const notice = this.service.notice();
    this.service.notice.set(null);
    if (notice) {
      afterNextRender(() => this.message.set(notice));
    }
    inject(ActivatedRoute)
      .fragment.pipe(takeUntilDestroyed())
      .subscribe((fragment) => {
        if (fragment === 'partners') {
          this.tab.set('partners');
        }
      });
    effect(() => {
      this.service.changes();
      untracked(() => void this.load());
    });
  }

  protected async load(): Promise<void> {
    // Après un ordre refusé, le rechargement garde le message : l'ordre précédent revient sans effacer la cause.
    if (!this.keepError) {
      this.error.set(null);
    }
    this.keepError = false;
    try {
      const [members, former, partners, audiences] = await Promise.all([
        this.service.members('ACTIVE'),
        this.service.members('FORMER'),
        this.service.partners(),
        this.service.audiences(),
      ]);
      this.members.set(members);
      this.former.set(former);
      this.partners.set(partners);
      this.audiences.set(audiences);
    } catch (e) {
      this.error.set(messageError(e));
    } finally {
      this.loading.set(false);
    }
  }

  protected saved(text: string): void {
    this.editingMember.set(null);
    this.editingAudience.set(null);
    this.message.set(`${text} Le site est à jour dans la minute.`);
  }

  /** Après un conflit de version : ferme la fenêtre et relit les listes. */
  protected reloadAfterConflict(): void {
    this.editingMember.set(null);
    this.editingAudience.set(null);
    this.service.changes.update((n) => n + 1);
  }

  protected memberFormValue(): BoardMember | null {
    const m = this.editingMember();
    return m === 'new' ? null : m;
  }

  // --- Ordre (FR-006) -----------------------------------------------------------------------------------------------

  protected async reorderMembers(ids: string[]): Promise<void> {
    const previous = this.members();
    this.members.set(ids.map((id) => previous.find((m) => m.id === id)!));
    await this.persistOrder(
      () => this.service.reorderMembers(ids),
      () => this.members.set(previous),
    );
  }

  protected async reorderPartners(ids: string[]): Promise<void> {
    const previous = this.partners();
    this.partners.set(ids.map((id) => previous.find((p) => p.id === id)!));
    await this.persistOrder(
      () => this.service.reorderPartners(ids),
      () => this.partners.set(previous),
    );
  }

  private keepError = false;

  private async persistOrder(save: () => Promise<void>, undo: () => void): Promise<void> {
    this.message.set(null);
    this.error.set(null);
    try {
      await save();
      this.message.set('Ordre enregistré. Le site le suit dans la minute.');
      // L'ordre change la version de chaque élément déplacé : on relit les listes, sinon la modification suivante
      // (statut, nom…) enverrait une version périmée et serait refusée en conflit (409).
      this.service.changes.update((n) => n + 1);
    } catch (e) {
      undo();
      this.error.set(`L’ordre n’a pas pu être enregistré : ${messageError(e)}`);
      this.keepError = true;
      this.service.changes.update((n) => n + 1);
    }
  }

  // --- Suppression (administrateurs, FR-015) ------------------------------------------------------------------------

  protected askDeletion(member: BoardMember): void {
    this.editingMember.set(null);
    this.pendingDeletion.set(member);
    this.confirmDeletion().open();
  }

  protected deletionName(): string {
    return this.pendingDeletion()?.name ?? '';
  }

  protected cancelDeletion(): void {
    this.confirmDeletion().close();
    this.pendingDeletion.set(null);
  }

  protected async confirmDeletionNow(): Promise<void> {
    const member = this.pendingDeletion();
    if (!member) {
      return;
    }
    this.confirmDeletion().close();
    try {
      await this.service.deleteMember(member.id);
      this.message.set(`« ${member.name} » est supprimé.`);
      this.service.changes.update((n) => n + 1);
    } catch (e) {
      this.error.set(messageError(e));
    } finally {
      this.pendingDeletion.set(null);
    }
  }

  /** Avancement d'un public au téléphone (planche `BO-Mobile-Bureau`). */
  protected audienceStatus(a: Audience): string {
    if (!a.title.fr || !a.text.fr) {
      return 'Texte à renseigner [À CONFIRMER]';
    }
    return a.missingArabicFields > 0 ? 'AR incomplet' : 'FR et AR renseignés';
  }

  protected initials(name: string): string {
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w.charAt(0).toLocaleUpperCase('fr'))
      .join('');
  }
}
