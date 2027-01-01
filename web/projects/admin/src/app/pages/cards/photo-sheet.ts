import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  OnInit,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  Crop,
  UiIcon,
  centeredZone,
  computeZone,
  imagePlacement,
  zoneMaximum,
  zoomDeZone,
  zoomMaximum,
} from 'ui';
import { cashError } from '../cash/cash.service';
import { CardsService } from './cards.service';
import { PHOTO_TYPES, PhotoRefusal, readPhoto } from './photo-file';

const REFUSALS: Record<PhotoRefusal, string> = {
  type: 'Ce fichier n’est pas une photo JPG, PNG ou WebP. Choisissez-en un autre.',
  size: 'Cette photo dépasse 5 Mo. Choisissez une photo plus légère.',
  unreadable: 'La photo n’a pas pu être lue. Réessayez.',
};
/** Largeur du cadre 4:5 à l'écran (planche `PhotoMembre`), pour suivre le doigt. */
const FRAME_WIDTH = 192;
const MIN_CROP_WIDTH = 64;

interface Picture {
  url: string;
  /** Nul : la photo déjà enregistrée, qu'on recadre sans la renvoyer. */
  file: File | null;
  width: number;
  height: number;
}

type Step = 'loading' | 'choose' | 'crop' | 'remove';

/**
 * Photo d'un membre au téléphone (SPEC 021.2, planche `PhotoMembre`) : choix du fichier, recadrage 4:5, suppression.
 * Feuille en bas d'écran ; `<dialog>` natif, donc focus piégé et Échap qui ferme.
 */
@Component({
  selector: 'bo-photo-sheet',
  imports: [UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './photo-sheet.html',
  styles: `
    .choice {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      min-block-size: 44px;
      padding-inline: 16px;
      border-radius: 12px;
      border: 1.5px solid var(--color-line-strong);
      background: var(--color-white);
      color: var(--color-navy);
      font-size: 15px;
      font-weight: 500;
      cursor: pointer;
    }
    .choice:focus-within {
      outline: 3px solid var(--color-gold);
      outline-offset: 2px;
      box-shadow: 0 0 0 2px var(--color-navy);
    }
  `,
})
export class PhotoSheet implements OnInit {
  private readonly service = inject(CardsService);
  private readonly injector = inject(Injector);

  readonly memberId = input.required<string>();
  /** « Salou Camara · CJD-0003 ». */
  readonly subtitle = input.required<string>();
  readonly initials = input.required<string>();
  readonly hasPhoto = input.required<boolean>();
  readonly cardActive = input.required<boolean>();

  /** Enregistrée ou supprimée. */
  readonly done = output<'saved' | 'removed'>();
  readonly closed = output<void>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  protected readonly types = PHOTO_TYPES;
  protected readonly Math = Math;
  readonly step = signal<Step>('loading');
  readonly error = signal<string | null>(null);
  readonly busy = signal(false);
  protected readonly picture = signal<Picture | null>(null);
  protected readonly zoom = signal(1);
  private readonly position = signal({ x: 0, y: 0 });
  private drag: { x: number; y: number; left: number; top: number } | null = null;

  protected readonly title = computed(() => {
    if (this.step() === 'remove') {
      return 'Supprimer la photo ?';
    }
    return this.hasPhoto() ? 'Modifier la photo' : 'Ajouter une photo';
  });

  readonly zone = computed<Crop | null>(() => {
    const p = this.picture();
    const { x, y } = this.position();
    return p ? computeZone(p.width, p.height, '4:5', this.zoom(), x, y) : null;
  });

  protected readonly placement = computed(() => {
    const p = this.picture();
    const zone = this.zone();
    return p && zone ? imagePlacement(p.width, p.height, zone) : {};
  });

  protected readonly zoomMax = computed(() => {
    const p = this.picture();
    if (!p) {
      return 100;
    }
    const widest = zoneMaximum(p.width, p.height, '4:5').w / MIN_CROP_WIDTH;
    return Math.floor(Math.max(1, Math.min(zoomMaximum(p.width, p.height, '4:5'), widest)) * 100);
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.release());
    afterNextRender(() => {
      const dialog = this.dialog().nativeElement;
      typeof dialog.showModal === 'function' ? dialog.showModal() : dialog.setAttribute('open', '');
    });
  }

  ngOnInit(): void {
    if (this.hasPhoto()) {
      void this.openSaved();
    } else {
      this.step.set('choose');
    }
  }

  private async openSaved(): Promise<void> {
    try {
      const framing = await this.service.framing(this.memberId());
      const { width, height } = framing;
      const url = `${this.service.originalPhotoUrl(this.memberId())}?v=${framing.revision}`;
      const zone = framing.crop ?? centeredZone(width, height, '4:5', 1);
      this.show({ url, file: null, width, height }, zone);
    } catch (error) {
      this.error.set(cashError(error));
      // La suppression reste possible même si l'original ne se relit pas.
      this.step.set('choose');
    }
  }

  protected async pick(event: Event): Promise<void> {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    field.value = '';
    if (!file) {
      return;
    }
    this.error.set(null);
    try {
      const picked = await readPhoto(file);
      this.show(picked, centeredZone(picked.width, picked.height, '4:5', 1));
    } catch (refusal) {
      this.error.set(REFUSALS[refusal as PhotoRefusal]);
    }
  }

  private show(picture: Picture, zone: Crop): void {
    this.release();
    this.picture.set(picture);
    this.zoom.set(zoomDeZone(picture.width, picture.height, '4:5', zone));
    this.position.set({ x: zone.x, y: zone.y });
    this.go('crop');
  }

  protected go(step: Step): void {
    this.step.set(step);
    this.focus(step === 'remove' ? 'photo-remove-cancel' : null);
  }

  /** Retour de la confirmation : au recadrage, ou au choix si la photo ne s'était pas chargée. */
  protected keep(): void {
    this.step.set(this.picture() ? 'crop' : 'choose');
    this.focus('photo-delete');
  }

  private focus(id: string | null): void {
    afterNextRender(
      () => (id ? document.getElementById(id) : this.heading().nativeElement)?.focus(),
      { injector: this.injector },
    );
  }

  /** Le zoom se fait autour du centre du cadre. */
  protected applyZoom(event: Event): void {
    const p = this.picture()!;
    const before = this.zone()!;
    const zoom = Number((event.target as HTMLInputElement).value) / 100;
    const after = computeZone(p.width, p.height, '4:5', zoom, 0, 0);
    this.zoom.set(zoom);
    this.place(before.x + (before.w - after.w) / 2, before.y + (before.h - after.h) / 2);
  }

  /** Déplace l'image d'une fraction du cadre (`1` = une largeur ou une hauteur entière). */
  move(right: number, down: number): void {
    const zone = this.zone()!;
    this.place(zone.x - right * zone.w, zone.y - down * zone.h);
  }

  /** Position ramenée dans l'image, pour qu'un glisser au-delà du bord ne s'accumule pas. */
  private place(x: number, y: number): void {
    const p = this.picture()!;
    const zone = computeZone(p.width, p.height, '4:5', this.zoom(), x, y);
    this.position.set({ x: zone.x, y: zone.y });
  }

  protected startDrag(event: PointerEvent): void {
    const zone = this.zone()!;
    // Depuis le point de départ : un glissement lent ne se perd pas dans les arrondis.
    this.drag = { x: event.clientX, y: event.clientY, left: zone.x, top: zone.y };
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
  }

  protected dragged(event: PointerEvent): void {
    if (!this.drag) {
      return;
    }
    const zone = this.zone()!;
    const dx = (event.clientX - this.drag.x) / FRAME_WIDTH;
    const dy = (event.clientY - this.drag.y) / (FRAME_WIDTH * 1.25);
    this.place(this.drag.left - dx * zone.w, this.drag.top - dy * zone.h);
  }

  protected endDrag(): void {
    this.drag = null;
  }

  async save(): Promise<void> {
    const picture = this.picture();
    const zone = this.zone();
    if (!picture || !zone) {
      return;
    }
    await this.send(
      () =>
        picture.file
          ? this.service.uploadPhoto(this.memberId(), picture.file, zone)
          : this.service.reframePhoto(this.memberId(), zone),
      'saved',
    );
  }

  async remove(): Promise<void> {
    await this.send(() => this.service.removePhoto(this.memberId()), 'removed');
  }

  private async send(request: () => Promise<unknown>, result: 'saved' | 'removed'): Promise<void> {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    try {
      await request();
      this.done.emit(result);
    } catch (error) {
      const status = (error as { status?: number }).status;
      this.error.set(
        status === 413 ? REFUSALS.size : status === 415 ? REFUSALS.type : cashError(error),
      );
    } finally {
      this.busy.set(false);
    }
  }

  protected close(event?: Event): void {
    event?.preventDefault();
    if (!this.busy()) {
      this.closed.emit();
    }
  }

  /** Fermeture imposée par le navigateur (second Échap) : l'écran suit. */
  protected dismissed(): void {
    if (this.busy()) {
      this.dialog().nativeElement.showModal?.();
    } else {
      this.closed.emit();
    }
  }

  private release(): void {
    const picture = this.picture();
    if (picture?.file) {
      URL.revokeObjectURL(picture.url);
    }
  }
}
