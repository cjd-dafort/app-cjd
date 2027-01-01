import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  Crop,
  CropFrame,
  MediaCropPage,
  UiCardHolder,
  UiChoice,
  UiChoiceChips,
  UiDueStatusPill,
  UiIcon,
  UiMembershipCard,
  UiSegmentedTabs,
  UiTab,
  centeredZone,
  dueStatusLabel,
} from 'ui';
import { initials } from '../dues/dues.models';
import { BoConfirmDialog } from '../../shared/bo-confirm-dialog';
import { SidebarState } from '../../layout/sidebar-state';
import { UndoToast } from '../../shared/undo-toast';
import { wideScreen } from '../../shared/wide-screen';
import { cashError } from '../cash/cash.service';
import { CardStateBadge } from './card-state';
import { PHOTO_TYPES, PhotoRefusal, readPhoto } from './photo-file';
import { PhotoSheet } from './photo-sheet';
import {
  Card,
  CardState,
  MemberCard,
  PhotoStatus,
  REVOCATION_REASON_LABELS,
  RevocationReason,
  cardState,
  fiscalYearEnd,
  fullDate,
  holderOf,
  longDate,
  verificationCount,
} from './cards.models';
import { saveBlob } from '../../shared/save-blob';
import { CardsService, whatsappUrl } from './cards.service';
import { SessionService } from '../../auth/session.service';

/** Recadrage ouvert sur ordinateur : nouveau fichier, ou original déjà enregistré (`file` nul). */
interface CropSession {
  key: number;
  /** Le membre dont on recadre la photo : la fiche peut avoir changé depuis. */
  memberId: string;
  url: string;
  file: File | null;
  width: number;
  height: number;
  frames: readonly CropFrame[];
}

const REFUSALS: Record<PhotoRefusal, string> = {
  type: 'Choisissez une image JPG, PNG ou WebP',
  unreadable: 'Cette image ne s’ouvre pas. Essayez-en une autre.',
  size: 'Cette image dépasse 5 Mo. Choisissez une image plus légère.',
};

const SHARED = 'Carte prête dans WhatsApp : à vous de l’envoyer';

type Confirm = 'revoke' | 'reissue' | 'renew';

/**
 * Carte d'un membre (SPEC 021, US1 ; SPEC 021.1) : carte, état, remise, réémission et révocation, photo. Plein écran au
 * téléphone (`BO-Mobile-Carte`), fiche à droite de la liste sur ordinateur (`BO-PC-Cartes`).
 */
@Component({
  selector: 'bo-card-panel',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    MediaCropPage,
    PhotoSheet,
    BoConfirmDialog,
    UiDueStatusPill,
    UiIcon,
    UiChoiceChips,
    UiMembershipCard,
    UiSegmentedTabs,
    CardStateBadge,
  ],
  host: { class: 'flex flex-col lg:min-h-0 lg:flex-1' },
  templateUrl: './card-panel.html',
  styleUrl: './card-panel.css',
})
export class CardPanel {
  private readonly service = inject(CardsService);
  private readonly document = inject(DOCUMENT);

  readonly memberId = input.required<string>();
  /** Une carte a été générée ou la photo a changé : la liste se met à jour. */
  readonly changed = output<void>();

  private readonly toast = inject(UndoToast);
  private readonly injector = inject(Injector);
  private destroyed = false;
  private readonly sheet = viewChild(BoConfirmDialog);
  private readonly heading = viewChild<ElementRef<HTMLElement>>('confirmHeading');
  protected readonly wide = wideScreen();

  readonly view = signal<MemberCard | null>(null);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly face = signal<'recto' | 'verso'>('recto');
  /** Langue du message WhatsApp, choisie au moment de l'envoi (français par défaut, SPEC 021 FR-015). */
  readonly shareLanguage = signal<'fr' | 'ar'>('fr');
  readonly confirming = signal<Confirm | null>(null);
  /** Premier motif présélectionné, comme les planches. */
  readonly revokeReason = signal<RevocationReason>('LOST');
  readonly revokeNote = signal('');
  /** Révocation réservée à l'administrateur ; la réémission est ouverte au trésorier. */
  protected readonly isAdmin = inject(SessionService).isAdmin;
  protected readonly revocationReasons: UiChoice[] = Object.entries(REVOCATION_REASON_LABELS).map(
    ([value, label]) => ({ value, label }),
  );
  protected readonly fullDate = fullDate;
  /** Recadrage sur ordinateur (planche `BO-PC-Cartes`) ; au téléphone, la feuille `bo-photo-sheet`. */
  readonly cropping = signal<CropSession | null>(null);
  readonly cropError = signal<string | null>(null);
  readonly sheetOpen = signal(false);
  private readonly sidebar = inject(SidebarState);
  protected readonly menuWidth = computed(() => (this.sidebar.collapsed() ? 72 : 264));
  protected readonly photoTypes = PHOTO_TYPES;
  private cropKey = 0;
  /** Change à chaque photo enregistrée : l'image n'est pas reprise du cache. */
  private readonly photoVersion = signal(0);

  protected readonly shareLanguages: UiChoice[] = [
    { value: 'fr', label: 'Français' },
    { value: 'ar', label: 'Arabe' },
  ];
  protected readonly faces: UiTab[] = [
    { value: 'recto', label: 'Recto' },
    { value: 'verso', label: 'Verso' },
  ];
  protected readonly panelFor = () => 'card-face-panel';
  protected readonly longDate = longDate;
  protected readonly verificationCount = verificationCount;
  protected readonly fiscalYearEnd = fiscalYearEnd;
  protected readonly dueLabel = dueStatusLabel;

  protected reasonLabel(card: Card): string {
    return card.revocationReason
      ? REVOCATION_REASON_LABELS[card.revocationReason]
      : '[À CONFIRMER]';
  }

  /** « Carte perdue ou volée · révoquée à l’instant. … » (planche BO-Mobile-Carte). */
  protected revokedSentence(card: Card): string {
    const at = card.revokedAt;
    const when =
      at && Date.now() - Date.parse(at) < 60_000
        ? 'à l’instant'
        : at
          ? `le ${fullDate(at)}`
          : 'à une date [À CONFIRMER]';
    return `${this.reasonLabel(card)} · révoquée ${when}. Un scan affiche désormais « Carte révoquée ».`;
  }

  protected readonly state = computed<CardState | null>(() => {
    const view = this.view();
    if (!view) {
      return null;
    }
    return cardState(
      view.activeCard
        ? [view.activeCard]
        : view.history.filter((c) => c.fiscalYear === view.eligibility.fiscalYear),
      view.eligibility.dueStatus,
    );
  });

  protected readonly holder = computed(() => {
    const view = this.view();
    if (!view) {
      return null;
    }
    const photo = view.member.hasPhoto
      ? `${this.service.photoUrl(view.member.id)}?v=${this.photoVersion()}`
      : null;
    return holderOf(view, photo);
  });

  protected readonly revoked = computed(() => {
    const view = this.view();
    return (
      view?.history.find(
        (c) => c.fiscalYear === view.eligibility.fiscalYear && c.status === 'REVOKED',
      ) ?? null
    );
  });

  protected readonly confirmTitle = computed(() => {
    const name = this.view()?.member.name ?? '';
    return this.confirming() === 'revoke'
      ? `Révoquer la carte de ${name} ?`
      : `Réémettre la carte de ${name} ?`;
  });

  protected readonly flipLabel = computed(() =>
    this.face() === 'recto' ? 'Voir le verso de la carte' : 'Voir le recto de la carte',
  );
  protected readonly flipHelp = computed(() => {
    if (this.face() === 'verso') {
      return 'Touchez la carte pour revenir au recto';
    }
    return this.view()?.member.hasPhoto && this.view()?.member.active
      ? 'Touchez la carte pour voir le verso, la photo pour la modifier'
      : 'Touchez la carte pour voir le verso';
  });

  private refocus = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.releaseCrop();
    });
    effect(() => {
      const id = this.memberId();
      untracked(() => {
        this.confirming.set(null);
        this.view.set(null);
        this.face.set('recto');
        this.message.set(null);
        this.sheetOpen.set(false);
        this.releaseCrop();
        this.cropping.set(null);
        void this.load(id);
      });
    });
  }

  async load(id = this.memberId()): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const view = await this.service.memberCard(id);
      if (id === this.memberId()) {
        this.view.set(view);
      }
    } catch (error) {
      this.error.set(cashError(error));
    } finally {
      this.loading.set(false);
    }
  }

  flip(): void {
    this.face.update((face) => (face === 'recto' ? 'verso' : 'recto'));
  }

  async generate(): Promise<void> {
    const name = this.view()?.member.name;
    await this.run(async () => {
      const card = await this.service.generate(this.memberId());
      this.toast.show(`Carte générée pour ${name}`, () => void this.undoGeneration(card.id));
      await this.reload();
      this.refocus = true;
    });
  }

  private async undoGeneration(cardId: string): Promise<void> {
    try {
      await this.service.cancelGeneration(cardId);
      this.toast.show('Génération annulée');
    } catch (error) {
      this.toast.fail(cashError(error));
    }
    if (!this.destroyed) {
      await this.load();
    }
  }

  /** Confirmation : feuille au téléphone, dans la fiche sur ordinateur (planches). */
  ask(action: Confirm): void {
    this.revokeReason.set('LOST');
    this.revokeNote.set('');
    this.error.set(null);
    this.confirming.set(action);
    afterNextRender(
      () => (this.wide() ? this.heading()?.nativeElement.focus() : this.sheet()?.open()),
      { injector: this.injector },
    );
  }

  cancelConfirm(event?: Event): void {
    const action = this.confirming();
    if (!action) {
      return;
    }
    // Échap ne doit pas remonter à la fiche, même quand la demande est déjà partie.
    event?.stopPropagation();
    if (this.busy()) {
      return;
    }
    this.confirming.set(null);
    const opener = { revoke: 'card-revoke', reissue: 'card-reissue', renew: 'card-renew' }[action];
    afterNextRender(() => this.document.getElementById(opener)?.focus(), {
      injector: this.injector,
    });
  }

  confirm(): void {
    const action = this.confirming();
    void (action === 'revoke'
      ? this.revoke()
      : action === 'reissue'
        ? this.reissue()
        : this.renew());
  }

  chooseReason(value: string | null): void {
    if (value && value in REVOCATION_REASON_LABELS) {
      this.revokeReason.set(value as RevocationReason);
    }
  }

  private async reissue(): Promise<void> {
    const card = this.view()?.activeCard;
    if (card) {
      await this.replace(() => this.service.reissue(card.id));
    }
  }

  /** Après une révocation : nouvelle carte, même numéro, sans « Annuler » (FR-002). */
  private async renew(): Promise<void> {
    await this.replace(() => this.service.generate(this.memberId()));
  }

  private async replace(issue: () => Promise<unknown>): Promise<void> {
    const name = this.view()?.member.name;
    await this.run(async () => {
      await issue();
      this.closeConfirm();
      this.toast.show(`Nouvelle carte émise pour ${name}`);
      await this.reload();
    });
  }

  private async revoke(): Promise<void> {
    const card = this.view()?.activeCard;
    if (!card) {
      return;
    }
    await this.run(async () => {
      await this.service.revoke(card.id, this.revokeReason(), this.revokeNote());
      this.closeConfirm();
      this.toast.show('Carte révoquée, action inscrite au journal');
      await this.reload();
    });
  }

  /** Le bouton qui avait le focus a disparu : il va à l'action principale du nouvel état. */
  private focusState(): void {
    afterNextRender(
      () =>
        ['card-whatsapp', 'card-renew', 'card-reissue', 'card-generate']
          .map((id) => this.document.getElementById(id) as HTMLButtonElement | null)
          .find((button) => button && !button.disabled)
          ?.focus(),
      { injector: this.injector },
    );
  }

  private closeConfirm(): void {
    this.refocus = true;
    this.sheet()?.close();
    this.confirming.set(null);
  }

  private async reload(): Promise<void> {
    await this.load();
    if (!this.destroyed) {
      this.changed.emit();
    }
  }

  async download(kind: 'pdf' | 'png'): Promise<void> {
    const card = this.view()?.activeCard;
    if (!card) {
      return;
    }
    await this.run(async () => {
      const blob =
        kind === 'pdf' ? await this.service.pdf(card.id) : await this.service.png(card.id);
      saveBlob(blob, `carte-${card.memberNumber}.${kind}`, this.document);
      this.toast.show(kind === 'pdf' ? 'Carte PDF prête' : 'Image PNG prête');
    });
  }

  /**
   * « Envoyer sur WhatsApp » (US2) : au téléphone, partage natif de l'image avec le message ; sinon l'image est
   * téléchargée et WhatsApp s'ouvre sur la conversation du membre (ou sans destinataire) avec le message.
   */
  async share(): Promise<void> {
    const card = this.view()?.activeCard;
    if (!card) {
      return;
    }
    const view = this.document.defaultView;
    const nav = view?.navigator;
    const probe = new File([], 'carte.png', { type: 'image/png' });
    const native = !!nav?.canShare?.({ files: [probe] });
    // Sans partage natif : fenêtre ouverte dans le geste de l'utilisateur (sinon bloquée), adresse posée ensuite.
    const popup = native ? null : (view?.open('', '_blank') ?? null);
    if (popup) {
      popup.opener = null;
    }
    await this.run(async () => {
      try {
        const [message, png] = await Promise.all([
          this.service.shareMessage(card.id, this.shareLanguage()),
          this.service.png(card.id),
        ]);
        const file = new File([png], `carte-${card.memberNumber}.png`, { type: 'image/png' });
        if (native && nav) {
          try {
            await nav.share({ files: [file], text: message.text });
            this.toast.show(SHARED);
          } catch (error) {
            if ((error as DOMException)?.name !== 'AbortError') {
              throw error;
            }
          }
          return;
        }
        saveBlob(png, file.name, this.document);
        if (popup) {
          popup.location.href = whatsappUrl(message);
        } else {
          view?.open(whatsappUrl(message), '_blank', 'noopener');
        }
        this.toast.show(SHARED);
      } catch (error) {
        popup?.close();
        throw error;
      }
    });
  }

  /** Touche la photo : feuille au téléphone ; sur ordinateur, recadrage ou choix d'un fichier. */
  editPhoto(input: HTMLInputElement): void {
    if (!this.wide()) {
      this.sheetOpen.set(true);
    } else if (this.view()?.member.hasPhoto) {
      void this.reframeSaved();
    } else {
      input.click();
    }
  }

  private async reframeSaved(): Promise<void> {
    const memberId = this.memberId();
    await this.run(async () => {
      const framing = await this.service.framing(memberId);
      if (memberId !== this.memberId() || this.destroyed) {
        return;
      }
      const url = `${this.service.originalPhotoUrl(memberId)}?v=${framing.revision}`;
      this.openCrop(url, null, framing.width, framing.height, framing.crop);
    });
  }

  /** Fichier choisi sur ordinateur, à l'ouverture ou par « Remplacer ». */
  async choosePhoto(file: File | undefined): Promise<void> {
    if (!file) {
      return;
    }
    this.cropError.set(null);
    const memberId = this.memberId();
    try {
      const picked = await readPhoto(file);
      if (memberId !== this.memberId() || this.destroyed) {
        return;
      }
      this.openCrop(picked.url, picked.file, picked.width, picked.height, null);
    } catch (refusal) {
      const message = REFUSALS[refusal as PhotoRefusal];
      this.cropping() ? this.cropError.set(message) : this.toast.fail(message);
    }
  }

  private openCrop(
    url: string,
    file: File | null,
    width: number,
    height: number,
    initial: Crop | null,
  ): void {
    this.releaseCrop();
    this.error.set(null);
    const frames: CropFrame[] = [{ id: 'photo', label: 'Photo du membre', ratio: '4:5', initial }];
    this.cropping.set({
      key: ++this.cropKey,
      memberId: this.memberId(),
      url,
      file,
      width,
      height,
      frames,
    });
  }

  /** Aperçu en direct : la carte, avec le cadrage en cours. */
  protected previewHolder(holder: UiCardHolder, photoStyle: Record<string, string>): UiCardHolder {
    return { ...holder, photoUrl: this.cropping()?.url ?? null, photoStyle };
  }

  closeCrop(): void {
    this.releaseCrop();
    this.cropping.set(null);
    this.cropError.set(null);
    this.focusPhoto();
  }

  private releaseCrop(): void {
    const session = this.cropping();
    if (session?.file) {
      URL.revokeObjectURL(session.url);
    }
  }

  async savePhoto(crop: Crop | null): Promise<void> {
    const session = this.cropping();
    if (!session || this.busy()) {
      return;
    }
    // `null` : cadrage automatique laissé tel quel.
    const zone = crop ?? centeredZone(session.width, session.height, '4:5', 1);
    const memberId = session.memberId;
    const active = !!this.view()?.activeCard;
    await this.run(async () => {
      let status: PhotoStatus;
      try {
        status = session.file
          ? await this.service.uploadPhoto(memberId, session.file, zone)
          : await this.service.reframePhoto(memberId, zone);
      } catch (error) {
        const code = (error as { status?: number }).status;
        if (code === 413 || code === 415) {
          this.cropError.set(REFUSALS[code === 413 ? 'size' : 'type']);
          return;
        }
        throw error;
      }
      this.closeCrop();
      this.toast.show(
        active
          ? 'Photo enregistrée : téléchargez à nouveau la carte pour l’imprimer'
          : 'Photo enregistrée',
        () => void this.undoPhoto(memberId, status.revision),
      );
      await this.photoChanged();
    });
  }

  async removePhoto(): Promise<void> {
    const memberId = this.memberId();
    await this.run(async () => {
      const status = await this.service.removePhoto(memberId);
      this.toast.show(
        'Photo retirée : la carte affichera les initiales',
        () => void this.undoPhoto(memberId, status.revision),
      );
      await this.photoChanged();
      // « Retirer » a disparu avec la photo : le focus revient sur l'emplacement.
      this.focusPhoto();
    });
  }

  private async undoPhoto(memberId: string, revision: number): Promise<void> {
    try {
      await this.service.undoPhoto(memberId, revision);
    } catch (error) {
      this.toast.fail(cashError(error));
    }
    // La fiche a pu se fermer ou changer de membre pendant le message.
    this.service.undone.update((n) => n + 1);
    if (!this.destroyed) {
      this.photoVersion.update((v) => v + 1);
      await this.load();
    }
  }

  /** Feuille du téléphone : enregistrée ou supprimée. */
  protected async sheetDone(result: 'saved' | 'removed'): Promise<void> {
    this.sheetOpen.set(false);
    const done = result === 'saved' ? 'Photo enregistrée.' : 'Photo supprimée.';
    this.message.set(
      this.view()?.activeCard
        ? `${done} Le code reste le même : téléchargez à nouveau la carte pour l’imprimer.`
        : done,
    );
    await this.photoChanged();
    this.focusPhoto();
  }

  protected closeSheet(): void {
    this.sheetOpen.set(false);
    this.focusPhoto();
  }

  private focusPhoto(): void {
    afterNextRender(() => this.document.getElementById('card-photo')?.focus(), {
      injector: this.injector,
    });
  }

  private async photoChanged(): Promise<void> {
    this.photoVersion.update((v) => v + 1);
    await this.reload();
  }

  protected initialsOf(name: string): string {
    return initials(name);
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    this.message.set(null);
    try {
      await action();
    } catch (error) {
      const failure = cashError(error);
      // Carte changée entre-temps par quelqu'un d'autre : la vue se recharge, le message reste.
      if ((error as { status?: number })?.status === 409) {
        this.closeConfirm();
        await this.reload();
      }
      this.error.set(failure);
    } finally {
      this.busy.set(false);
      if (this.refocus && !this.destroyed) {
        this.refocus = false;
        this.focusState();
      }
    }
  }
}
