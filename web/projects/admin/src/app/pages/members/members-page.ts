import {
  Component,
  DOCUMENT,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { UiAvatar, UiChoiceChips, UiDueStatusPill, UiIcon } from 'ui';
import { SessionService } from '../../auth/session.service';
import { cashError } from '../cash/cash.service';
import {
  CATEGORY_LABELS,
  MemberStatus,
  MemberSummary,
  STATUS_TONES,
  formatPhone,
  initials,
  matches,
} from '../dues/dues.models';
import { DuesService } from '../dues/dues.service';
import { MembersDesktop } from './members-desktop';
import { membersList } from './members-list';
import { MembersView } from './members-view';
import { saveBlob } from '../../shared/save-blob';

/**
 * Registre des membres (SPEC 014, US1 ; SPEC 014.1, planches BO-Mobile-Registre et BO-PC-Registre) : liste chargée
 * une fois et filtrée sur place, sur ordinateur par la liste commune. La fiche s'ouvre à droite de la liste (1280 px et
 * plus) ou à sa place.
 */
@Component({
  selector: 'bo-members-page',
  imports: [
    NgTemplateOutlet,
    MembersDesktop,
    RouterLink,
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
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly router = inject(Router);
  protected readonly view = inject(MembersView);
  protected readonly isAdmin = inject(SessionService).isAdmin;

  /** À partir de 1024 px : la liste commune et l'export (planche PC). */
  readonly wide = signal(false);
  /** Une fiche ou un ajout est ouvert dans le `router-outlet`. */
  readonly child = signal(false);
  private openedId: string | null = null;
  /** Ligne de la fiche affichée à côté de la liste. */
  protected readonly current = signal<string | null>(null);

  readonly members = signal<MemberSummary[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  /** Échec de l'export, propre à l'ordinateur : l'échec de lecture, lui, est montré par la liste. */
  readonly exportError = signal<string | null>(null);
  readonly query = signal('');
  readonly status = signal<MemberStatus>('ACTIVE');

  /** Lecture en cours ou faite du registre : la liste de l'ordinateur l'attend. */
  private pending: Promise<unknown> = Promise.resolve();
  protected readonly list = membersList(async () => {
    await this.pending;
    return this.members();
  });

  protected readonly initials = initials;
  protected readonly formatPhone = formatPhone;
  protected readonly categoryLabels = CATEGORY_LABELS;

  private readonly inStatus = computed(() =>
    this.members().filter((m) => m.status === this.status()),
  );

  readonly visible = computed(() => this.inStatus().filter((m) => matches(m, this.query())));

  protected readonly statuses = computed(() => {
    const active = this.members().filter((m) => m.status === 'ACTIVE').length;
    return [
      { value: 'ACTIVE', name: 'Actifs', count: active },
      { value: 'FORMER', name: 'Anciens', count: this.members().length - active },
    ].map((s) => ({ ...s, label: `${s.name} · ${s.count}` }));
  });

  /** La sélection, sinon le résultat filtré : ce que le menu annonce. */
  protected async exportList(): Promise<void> {
    this.exportError.set(null);
    try {
      const blob = await this.service.registryExport(await this.list.exportIds());
      saveBlob(blob, 'registre-membres.xlsx', this.document);
    } catch (error) {
      this.exportError.set(cashError(error));
    }
  }

  constructor() {
    this.follow('(min-width: 64rem)', this.wide.set.bind(this.wide));
    this.follow('(min-width: 80rem)', this.view.split.set.bind(this.view.split));
    this.view.changed = () => void this.load();
    this.view.hasPrevious = this.list.hasPrevious;
    this.view.hasNext = this.list.hasNext;
    this.view.step = (way) => this.step(way);
    this.view.show = (id) => {
      this.opened(id);
      this.list.open(id);
    };
    this.view.forget = () => {
      this.openedId = null;
      this.current.set(null);
    };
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

  protected async load(): Promise<void> {
    const request = this.service.members().then((members) => this.members.set(members));
    this.pending = request;
    try {
      await request;
      this.error.set(null);
    } catch (error) {
      this.error.set(cashError(error));
      // La liste montre l'échec avec « Réessayer ».
      await this.list.reload();
    } finally {
      this.loading.set(false);
    }
  }

  protected async retry(): Promise<void> {
    await this.load();
    await this.list.reload();
  }

  protected setStatus(value: string | null): void {
    this.status.set((value as MemberStatus | null) ?? 'ACTIVE');
  }

  /** Couleur de la pastille à initiales : statut de cotisation, comme sur l'écran Cotisations. */
  protected tone(member: MemberSummary) {
    return member.dueStatus ? STATUS_TONES[member.dueStatus] : 'neutral';
  }

  private async step(way: -1 | 1): Promise<void> {
    const from = this.list.openId();
    await this.list.step(way);
    const to = this.list.openId();
    if (!to || to === from) {
      return;
    }
    this.view.stepped = true;
    // Saisie protégée et gardée : la liste revient sur la fiche à l'écran.
    if ((await this.router.navigate(['/members', to])) === false && from) {
      this.view.stepped = false;
      this.list.open(from);
    }
  }

  protected opened(id: string): void {
    this.openedId = id;
    this.current.set(id);
  }

  /**
   * Fiche fermée, à côté de la liste ou à sa place : le focus revient sur la ligne ouverte, à défaut sur la
   * recherche (fiche supprimée, ligne filtrée, ajout).
   */
  protected childClosed(): void {
    this.child.set(false);
    const id = this.openedId;
    this.openedId = null;
    this.current.set(null);
    afterNextRender(
      () => {
        // Un autre écran a pris la place (ajout puis fiche) : il gère son propre focus.
        if (!this.child()) {
          const row = id
            ? document.getElementById(`${this.wide() ? 'row' : 'member-row'}-${id}`)
            : null;
          (
            row ??
            document.getElementById('members-search') ??
            document.querySelector<HTMLElement>('bo-members-desktop input[type=search]')
          )?.focus();
        }
      },
      { injector: this.injector },
    );
  }
}
