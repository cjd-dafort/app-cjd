import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  ElementRef,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  Crop,
  CropFrame,
  Media,
  MediaCropPage,
  MediaService,
  imagePlacement,
  messageError as mediaError,
} from 'ui';
import { messageError } from '../../../auth/errors';
import { SessionService } from '../../../auth/session.service';
import { conflictMessage, conflictOf, errorsFields } from '../../../shared/api-errors';
import { MemberSummary } from '../../dues/dues.models';
import { DuesService } from '../../dues/dues.service';
import { BoardMember, BoardMemberInput, MemberStatus, memberInitials } from '../board.models';
import { BoardService } from '../board.service';
import { focusFirstInvalid } from './focus';
import { SidebarState } from '../../../layout/sidebar-state';
import { Done, SHEET, SheetDelete } from './sheet';
import { upload } from './upload';

interface Draft {
  name: string;
  roleFr: string;
  roleAr: string;
  status: MemberStatus;
  termYears: string;
  /** Fiche du registre ; vide : aucune. */
  registry: string;
  portraitId: string | null;
  crop: Crop | null;
}

const DELETE_TEXT =
  'La personne et sa photo disparaissent du site et de l’historique. Pour garder l’historique, passez-la plutôt en « Ancien ». Réservé aux administrateurs, inscrit au journal.';

/**
 * Fiche d'un membre du bureau sur ordinateur (SPEC 033, `BO-PC-Bureau-Membre`), et son recadrage
 * (`BO-PC-Recadrage`). Le cadrage choisi n'est envoyé qu'à « Enregistrer » : le site ne change pas avant.
 */
@Component({
  selector: 'bo-member-panel',
  imports: [MediaCropPage, NgTemplateOutlet, SheetDelete],
  host: { class: 'flex min-h-0 flex-1 flex-col' },
  templateUrl: './member-panel.html',
})
export class MemberPanel implements OnInit {
  private readonly service = inject(BoardService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly mediaService = inject(MediaService);
  private readonly dues = inject(DuesService);
  private readonly session = inject(SessionService);

  /** `null` : nouveau membre. */
  readonly member = input<BoardMember | null>(null);
  /** Membres actifs dans l'ordre du site, pour l'aperçu et « Monter » / « Descendre ». */
  readonly team = input<readonly BoardMember[]>([]);

  readonly saved = output<Done>();
  readonly cancelled = output<void>();
  readonly moved = output<-1 | 1>();
  readonly reload = output<void>();

  private readonly sidebar = inject(SidebarState);

  /** La page de recadrage laisse le menu visible. */
  protected readonly menuWidth = computed(() => (this.sidebar.collapsed() ? 72 : 264));
  protected readonly languages = [
    { key: 'fr', label: 'Français' },
    { key: 'ar', label: 'العربية' },
  ] as const;
  protected readonly screens = [
    { key: 'computer', label: 'Ordinateur' },
    { key: 'phone', label: 'Téléphone' },
  ] as const;
  protected readonly screen = signal<'computer' | 'phone'>('computer');
  protected readonly sheet = SHEET;
  protected readonly isAdmin = this.session.isAdmin;
  protected readonly initialsOf = memberInitials;

  protected readonly draft = signal<Draft>(this.empty());
  private readonly initial = signal<Draft>(this.empty());
  protected readonly media = signal<Media | null>(null);
  protected readonly registry = signal<MemberSummary[]>([]);
  protected readonly busy = signal(false);
  protected readonly confirming = signal(false);
  protected readonly cropping = signal(false);
  protected readonly language = signal<'fr' | 'ar'>('fr');
  protected readonly error = signal<string | null>(null);
  protected readonly conflicted = signal(false);
  protected readonly fields = signal<Record<string, string>>({});

  private readonly cropPage = viewChild(MediaCropPage);
  /** Photo et cadrage à l'ouverture du recadrage, repris par « Annuler ». */
  protected beforeCrop: {
    media: Media | null;
    portraitId: string | null;
    crop: Crop | null;
  } | null = null;
  readonly dirty = computed(
    () =>
      JSON.stringify(this.draft()) !== JSON.stringify(this.initial()) ||
      !!(this.cropping() && this.cropPage()?.changed()),
  );
  /** Nouveau membre saisi comme « Ancien » : il n'aura pas de position sur le site. */
  readonly joiningFormer = computed(() => !this.member() && this.draft().status === 'FORMER');
  protected readonly blocked = computed(() => {
    if (!this.draft().name.trim()) {
      return 'Le nom est obligatoire. Sans photo, le site affiche les initiales.';
    }
    return this.member() && !this.dirty() ? 'Aucune modification à enregistrer.' : null;
  });
  protected readonly position = computed(() =>
    this.team().findIndex((m) => m.id === this.member()?.id),
  );
  protected readonly deleteText = DELETE_TEXT;

  protected readonly frames = computed<CropFrame[]>(() => [
    { id: 'crop', label: 'Portrait · 1:1', ratio: '1:1', initial: this.draft().crop },
  ]);
  /** Portrait tel qu'il apparaîtra avec le cadrage choisi et pas encore enregistré. */
  protected readonly placement = computed(() => {
    const media = this.media();
    const crop = this.draft().crop;
    return media?.previewComplete && crop ? imagePlacement(media.width, media.height, crop) : null;
  });
  protected readonly thumbnail = computed(() => this.media()?.preview ?? null);

  /** « La section entière » : les membres actifs, celui de la fiche avec la saisie en cours. */
  protected readonly section = computed(() => {
    const own = this.member()?.id;
    const arabic = this.language() === 'ar';
    const draft = this.draft();
    const current = {
      id: own ?? 'new',
      name: draft.name.trim() || 'Nouveau membre',
      role: (arabic ? draft.roleAr : draft.roleFr).trim(),
      src: null as string | null,
      current: true,
    };
    const others = this.team().map((m) =>
      m.id === own
        ? current
        : {
            id: m.id,
            name: m.name,
            role: (arabic ? m.role.ar : m.role.fr) ?? '',
            src: m.portraitSrc,
            current: false,
          },
    );
    return others.includes(current) ? others : [...others, current];
  });
  /** « Taille réelle » : le portrait et ses voisins. */
  protected readonly neighbours = computed(() => {
    const section = this.section();
    const index = section.findIndex((m) => m.current);
    const start = Math.max(0, Math.min(index - 1, section.length - 3));
    // Au téléphone, seul le portrait de la fiche est montré en taille réelle.
    return this.screen() === 'phone' ? [section[index]] : section.slice(start, start + 3);
  });

  ngOnInit(): void {
    const draft = this.empty();
    this.draft.set(draft);
    this.initial.set(draft);
    if (this.isAdmin()) {
      void this.loadRegistry();
    }
    if (draft.portraitId) {
      void this.loadPortrait(draft.portraitId);
    }
  }

  private empty(): Draft {
    const m = this.member?.();
    return {
      name: m?.name ?? '',
      roleFr: m?.role.fr ?? '',
      roleAr: m?.role.ar ?? '',
      status: m?.status ?? 'ACTIVE',
      termYears: m?.termYears ?? '',
      registry: m?.registryLink.member?.id ?? '',
      portraitId: m?.portraitId ?? null,
      crop: null,
    };
  }

  private async loadPortrait(id: string): Promise<void> {
    try {
      const media = await this.mediaService.read(id);
      this.media.set(media);
      const crop = media.crop ?? null;
      this.draft.update((d) => ({ ...d, crop }));
      this.initial.update((d) => ({ ...d, crop }));
    } catch {
      // Portrait illisible : il est conservé tel quel, sans « Recadrer ».
    }
  }

  private async loadRegistry(): Promise<void> {
    try {
      const sheets = await this.dues.members();
      this.registry.set(
        sheets.filter((s) => !s.anonymized).sort((a, b) => a.name.localeCompare(b.name, 'fr')),
      );
    } catch (e) {
      this.error.set(messageError(e));
    }
  }

  protected set<K extends keyof Draft>(key: K, event: Event): void {
    const value = (event.target as HTMLInputElement).value as Draft[K];
    this.draft.update((d) => ({ ...d, [key]: value }));
  }

  protected choose(event: Event): void {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    field.value = '';
    if (file) {
      void this.send(file);
    }
  }

  protected async send(file: File): Promise<void> {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    try {
      const media = await upload(this.mediaService, file, 'PORTRAIT');
      this.media.set(media);
      this.draft.update((d) => ({ ...d, portraitId: media.id, crop: media.crop ?? null }));
    } catch (e) {
      this.error.set(e instanceof Error && !('status' in e) ? e.message : mediaError(e));
    } finally {
      this.busy.set(false);
    }
  }

  protected openCrop(): void {
    const { portraitId, crop } = this.draft();
    this.beforeCrop = { media: this.media(), portraitId, crop };
    this.error.set(null);
    this.cropping.set(true);
  }

  /** « Annuler » : la photo remplacée depuis le recadrage est abandonnée aussi. */
  protected cancelCrop(): void {
    const before = this.beforeCrop;
    if (before) {
      this.media.set(before.media);
      this.draft.update((d) => ({ ...d, portraitId: before.portraitId, crop: before.crop }));
    }
    this.error.set(null);
    this.cropping.set(false);
  }

  protected cropped(zones: Record<string, Crop | null>): void {
    this.draft.update((d) => ({ ...d, crop: zones['crop'] ?? null }));
    this.cropping.set(false);
    this.saved.emit({
      message: 'Cadrage prêt : enregistrez la fiche pour le mettre en ligne',
      open: this.member()?.id ?? 'new',
      pending: true,
    });
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    if (this.blocked() || this.busy()) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    this.conflicted.set(false);
    this.fields.set({});
    const d = this.draft();
    const before = this.initial();
    const m = this.member();
    const order = this.team().map((t) => t.id);
    const input: BoardMemberInput = {
      name: d.name,
      role: { fr: d.roleFr, ar: d.roleAr },
      portraitId: d.portraitId,
      termYears: d.termYears,
    };
    if (this.isAdmin() && d.registry !== before.registry) {
      input.registryLink = { memberId: d.registry || null };
    }
    try {
      const media = this.media();
      const cropChanged = !!media && media.id === d.portraitId && !sameCrop(media.crop, d.crop);
      const previousCrop = media?.crop ?? null;
      // La fiche d'abord : refusée (conflit, champ invalide), rien n'est publié, ni elle ni le cadrage.
      const saved = m
        ? await this.service.saveMember(m.id, { ...input, version: m.version, status: d.status })
        : await this.service.createMember(
            d.status === 'FORMER' ? { ...input, status: d.status } : input,
          );
      let cropped: Media | null = null;
      if (media && cropChanged) {
        try {
          cropped = await this.mediaService.modify(media.id, {
            version: media.version,
            crop: d.crop,
          });
          this.media.set(cropped);
        } catch {
          this.done({
            message: 'La fiche est enregistrée, mais pas le cadrage : recadrez à nouveau.',
            open: saved.id,
          });
          return;
        }
      }
      if (!m) {
        if (d.status === 'FORMER') {
          this.done({ message: 'Ajouté aux « Anciens », absent du site', open: null });
          return;
        }
        this.done({ message: 'Ajouté et visible sur le site', open: saved.id });
        return;
      }
      const result = saved;
      const service = this.service;
      const mediaService = this.mediaService;
      const admin = this.isAdmin();
      this.done({
        message: 'Enregistré et visible sur le site',
        open: d.status === m.status ? m.id : null,
        undo: async () => {
          await service.saveMember(m.id, {
            version: result.version,
            name: before.name,
            role: { fr: before.roleFr, ar: before.roleAr },
            portraitId: before.portraitId,
            termYears: before.termYears,
            status: before.status,
            ...(admin && d.registry !== before.registry
              ? { registryLink: { memberId: before.registry || null } }
              : {}),
          });
          if (cropped) {
            await mediaService.modify(cropped.id, { version: cropped.version, crop: previousCrop });
          }
          // Revenu parmi les actifs, le membre reprend sa place.
          if (before.status === 'ACTIVE' && d.status === 'FORMER') {
            await service.reorderMembers(order);
          }
        },
      });
    } catch (e) {
      this.fail(e);
    } finally {
      this.busy.set(false);
    }
  }

  private done(done: Done): void {
    this.initial.set(this.draft());
    this.saved.emit(done);
  }

  /** « Retour » : le focus revient au bouton qui avait ouvert la confirmation. */
  protected keep(): void {
    this.confirming.set(false);
    setTimeout(() => this.host.querySelector<HTMLElement>('#sheet-delete')?.focus());
  }

  protected async delete(): Promise<void> {
    const m = this.member();
    if (!m || this.busy()) {
      return;
    }
    this.busy.set(true);
    try {
      await this.service.deleteMember(m.id);
      this.done({ message: `${m.name} supprimé du site`, open: null });
    } catch (e) {
      this.confirming.set(false);
      this.fail(e);
    } finally {
      this.busy.set(false);
    }
  }

  private fail(e: unknown): void {
    const conflict = conflictOf(e, 'Un autre utilisateur a modifié ce membre.');
    const fields = errorsFields(e);
    if (conflict) {
      this.conflicted.set(true);
      this.error.set(
        `${conflictMessage(conflict, 'Ce membre')} Rechargez pour voir la dernière version.`,
      );
    } else if (Object.keys(fields).length) {
      this.fields.set(fields);
      this.error.set('Certains champs sont invalides ; rien n’a été enregistré.');
      focusFirstInvalid(this.host);
    } else {
      this.error.set(messageError(e));
    }
  }
}

function sameCrop(a: Crop | null, b: Crop | null): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
