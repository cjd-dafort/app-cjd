import {
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { UiAvatar, UiChoiceChips, UiDueStatusPill, UiIcon } from 'ui';
import { SessionService } from '../../auth/session.service';
import { cashError } from '../cash/cash.service';
import {
  CATEGORY_LABELS,
  MemberCategory,
  MemberStatus,
  MemberSummary,
  STATUS_TONES,
  formatPhone,
  initials,
  matches,
} from '../dues/dues.models';
import { DuesService } from '../dues/dues.service';
import { MembersView } from './members-view';

/**
 * Registre des membres (SPEC 014, US1 ; SPEC 014.1, planches BO-Mobile-Registre et BO-PC-Registre) : liste chargée
 * une fois et filtrée sur place. La fiche s'ouvre à droite de la liste (1280 px et plus) ou à sa place.
 */
@Component({
  selector: 'bo-members-page',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    UiAvatar,
    UiChoiceChips,
    UiDueStatusPill,
    UiIcon,
  ],
  providers: [MembersView],
  templateUrl: './members-page.html',
})
export class MembersPage {
  private readonly service = inject(DuesService);
  private readonly injector = inject(Injector);
  protected readonly view = inject(MembersView);
  protected readonly isAdmin = inject(SessionService).isAdmin;

  /** À partir de 1024 px : tableau, filtre par catégorie et export (planche PC). */
  readonly wide = signal(false);
  /** Une fiche ou un ajout est ouvert dans le `router-outlet`. */
  readonly child = signal(false);
  private openedId: string | null = null;

  readonly members = signal<MemberSummary[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly query = signal('');
  readonly status = signal<MemberStatus>('ACTIVE');
  readonly category = signal<MemberCategory | null>(null);

  protected readonly initials = initials;
  protected readonly formatPhone = formatPhone;
  protected readonly categoryLabels = CATEGORY_LABELS;
  protected readonly categories = Object.keys(CATEGORY_LABELS) as MemberCategory[];

  private readonly inStatus = computed(() =>
    this.members().filter((m) => m.status === this.status()),
  );

  readonly visible = computed(() =>
    this.inStatus().filter(
      (m) =>
        (!this.wide() || this.category() === null || m.category === this.category()) &&
        matches(m, this.query()),
    ),
  );

  protected readonly total = computed(() => this.inStatus().length);

  protected readonly statuses = computed(() => {
    const active = this.members().filter((m) => m.status === 'ACTIVE').length;
    return [
      { value: 'ACTIVE', name: 'Actifs', count: active },
      { value: 'FORMER', name: 'Anciens', count: this.members().length - active },
    ].map((s) => ({ ...s, label: `${s.name} · ${s.count}` }));
  });

  protected readonly exportUrl = computed(() =>
    this.service.registryExportUrl(this.status(), this.category()),
  );

  constructor() {
    this.follow('(min-width: 64rem)', this.wide.set.bind(this.wide));
    this.follow('(min-width: 80rem)', this.view.split.set.bind(this.view.split));
    this.view.changed = () => void this.load();
    this.view.forget = () => (this.openedId = null);
    void this.load();
  }

  private follow(media: string, apply: (matches: boolean) => void): void {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const query = window.matchMedia(media);
    const update = () => apply(query.matches);
    update();
    query.addEventListener('change', update);
    inject(DestroyRef).onDestroy(() => query.removeEventListener('change', update));
  }

  private async load(): Promise<void> {
    try {
      this.members.set(await this.service.members());
      this.error.set(null);
    } catch (error) {
      this.error.set(cashError(error));
    } finally {
      this.loading.set(false);
    }
  }

  protected setStatus(value: string | null): void {
    this.status.set((value as MemberStatus | null) ?? 'ACTIVE');
  }

  protected setCategory(value: string): void {
    this.category.set((value || null) as MemberCategory | null);
  }

  /** Couleur de la pastille à initiales : statut de cotisation, comme sur l'écran Cotisations. */
  protected tone(member: MemberSummary) {
    return member.dueStatus ? STATUS_TONES[member.dueStatus] : 'neutral';
  }

  protected opened(id: string): void {
    this.openedId = id;
  }

  /**
   * Fiche fermée, à côté de la liste ou à sa place : le focus revient sur la ligne ouverte, à défaut sur la
   * recherche (fiche supprimée, ligne filtrée, ajout).
   */
  protected childClosed(): void {
    this.child.set(false);
    const id = this.openedId;
    this.openedId = null;
    afterNextRender(
      () => {
        // Un autre écran a pris la place (ajout puis fiche) : il gère son propre focus.
        if (!this.child()) {
          const row = id ? document.getElementById(`member-row-${id}`) : null;
          (row ?? document.getElementById('members-search'))?.focus();
        }
      },
      { injector: this.injector },
    );
  }
}
