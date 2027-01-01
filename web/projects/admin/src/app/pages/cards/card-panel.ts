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
  CropFrame,
  MediaCrop,
  UiChoice,
  UiChoiceChips,
  UiDueStatusPill,
  UiIcon,
  UiMembershipCard,
  UiSegmentedTabs,
  UiTab,
  dueStatusLabel,
} from 'ui';
import { BoConfirmDialog } from '../../shared/bo-confirm-dialog';
import { UndoToast } from '../../shared/undo-toast';
import { wideScreen } from '../../shared/wide-screen';
import { cashError } from '../cash/cash.service';
import { CardStateBadge } from './card-state';
import {
  Card,
  CardState,
  MemberCard,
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

interface PendingPhoto {
  url: string;
  file: File;
  width: number;
  height: number;
}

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
    MediaCrop,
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
  /** Cadrage carré de la photo du membre (`ui-media-crop` à cadrages multiples depuis la SPEC 003.1). */
  protected readonly photoFrames: readonly CropFrame[] = [
    { id: 'photo', label: 'Photo du membre · 1:1', ratio: '1:1', initial: null },
  ];

  readonly pending = signal<PendingPhoto | null>(null);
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
    inject(DestroyRef).onDestroy(() => (this.destroyed = true));
    effect(() => {
      const id = this.memberId();
      untracked(() => {
        this.confirming.set(null);
        this.view.set(null);
        this.face.set('recto');
        this.message.set(null);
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

  /** Photo choisie : on lit ses dimensions puis on ouvre le recadrage carré. */
  choosePhoto(event: Event): void {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    field.value = '';
    if (!file) {
      return;
    }
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () =>
      this.pending.set({ url, file, width: image.naturalWidth, height: image.naturalHeight });
    image.onerror = () => {
      URL.revokeObjectURL(url);
      this.error.set('Cette image ne peut pas être lue. Choisissez une photo JPEG ou PNG.');
    };
    image.src = url;
  }

  async savePhoto(crop: { x: number; y: number; w: number; h: number } | null): Promise<void> {
    const photo = this.pending();
    if (!photo) {
      return;
    }
    const size = crop ? Math.min(crop.w, crop.h) : Math.min(photo.width, photo.height);
    const square = crop
      ? { x: crop.x, y: crop.y, size }
      : { x: (photo.width - size) / 2, y: (photo.height - size) / 2, size };
    this.closeCrop();
    await this.run(async () => {
      await this.service.uploadPhoto(this.memberId(), photo.file, square);
      this.photoVersion.update((v) => v + 1);
      this.message.set(
        this.view()?.activeCard
          ? 'Photo enregistrée. Le code reste le même : téléchargez à nouveau la carte pour l’imprimer.'
          : 'Photo enregistrée.',
      );
      await this.load();
      this.changed.emit();
    });
  }

  closeCrop(): void {
    const photo = this.pending();
    if (photo) {
      URL.revokeObjectURL(photo.url);
    }
    this.pending.set(null);
  }

  async removePhoto(): Promise<void> {
    await this.run(async () => {
      await this.service.removePhoto(this.memberId());
      this.message.set('Photo retirée : la carte affichera les initiales.');
      await this.load();
      this.changed.emit();
    });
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
