import { DOCUMENT } from '@angular/common';
import {
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { MediaCrop, UiDueStatusPill, UiIcon, UiMembershipCard, UiSegmentedTabs, UiTab } from 'ui';
import { cashError } from '../cash/cash.service';
import { CardStateBadge } from './card-state';
import {
  CardState,
  MemberCard,
  cardState,
  holderOf,
  longDate,
  verificationCount,
} from './cards.models';
import { CardsService, saveBlob } from './cards.service';

interface PendingPhoto {
  url: string;
  file: File;
  width: number;
  height: number;
}

/**
 * Carte d'un membre (US1) : aperçu recto / verso, génération ou raison du refus, téléchargements PDF et image, photo.
 * Plein écran au téléphone (`BO-Mobile-Carte`), panneau droit sur ordinateur (`BO-PC-Cartes`).
 */
@Component({
  selector: 'bo-card-panel',
  imports: [
    RouterLink,
    MediaCrop,
    UiDueStatusPill,
    UiIcon,
    UiMembershipCard,
    UiSegmentedTabs,
    CardStateBadge,
  ],
  templateUrl: './card-panel.html',
})
export class CardPanel {
  private readonly service = inject(CardsService);
  private readonly document = inject(DOCUMENT);

  readonly memberId = input.required<string>();
  /** Titre de niveau 2 (panneau) ou caché (l'écran mobile a son propre titre). */
  readonly showTitle = input(true);
  /** Une carte a été générée ou la photo a changé : la liste se met à jour. */
  readonly changed = output<void>();

  readonly view = signal<MemberCard | null>(null);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly face = signal<'recto' | 'verso'>('recto');
  readonly pending = signal<PendingPhoto | null>(null);
  /** Change à chaque photo enregistrée : l'image n'est pas reprise du cache. */
  private readonly photoVersion = signal(0);

  protected readonly faces: UiTab[] = [
    { value: 'recto', label: 'Recto' },
    { value: 'verso', label: 'Verso' },
  ];
  protected readonly panelFor = () => 'card-face-panel';
  protected readonly longDate = longDate;
  protected readonly verificationCount = verificationCount;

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

  constructor() {
    effect(() => {
      const id = this.memberId();
      untracked(() => this.load(id));
    });
  }

  async load(id = this.memberId()): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.view.set(await this.service.memberCard(id));
    } catch (error) {
      this.error.set(cashError(error));
    } finally {
      this.loading.set(false);
    }
  }

  async generate(): Promise<void> {
    await this.run(async () => {
      await this.service.generate(this.memberId());
      this.message.set('Carte générée. Vous pouvez la télécharger.');
      await this.load();
      this.changed.emit();
    });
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
          ? 'Photo enregistrée. Elle figurera sur la prochaine carte imprimée.'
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
      this.error.set(cashError(error));
    } finally {
      this.busy.set(false);
    }
  }
}
