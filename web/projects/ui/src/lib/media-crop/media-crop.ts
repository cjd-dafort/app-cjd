import { A11yModule } from '@angular/cdk/a11y';
import { DOCUMENT } from '@angular/common';
import {
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { Crop } from '../media.models';
import { computeZone, zoneMaximum, zoomDeZone } from './crop-geometry';

/**
 * Fenêtre de recadrage (R-12) : la photo entière avec un cadre au ratio imposé par l'emplacement. On le déplace au doigt
 * ou à la souris, au clavier (flèches, Maj = pas de 10 %) ou avec les boutons de direction, et on le redimensionne avec
 * le curseur de zoom. Le résultat est en pixels de l'original redressé, indépendant de l'affichage.
 */
@Component({
  selector: 'ui-media-crop',
  imports: [A11yModule],
  templateUrl: './media-crop.html',
})
export class MediaCrop implements OnInit {
  private readonly document = inject(DOCUMENT);

  constructor() {
    // La fenêtre est modale : le fond ne défile plus tant qu'elle est ouverte.
    const body = this.document.body;
    const before = body.style.overflow;
    body.style.overflow = 'hidden';
    inject(DestroyRef).onDestroy(() => (body.style.overflow = before));
  }

  /** Photo entière servie par l'API (aperçu complet de 960 px). */
  readonly source = input.required<string>();
  /** Dimensions de l'original redressé, en pixels : toutes les coordonnées sont dans ce repère. */
  readonly width = input.required<number>();
  readonly height = input.required<number>();
  readonly ratio = input.required<'3:2' | '1:1'>();
  /** Zone déjà enregistrée, ou `null` : recadrage automatique centré. */
  readonly zoneInitial = input<Crop | null>(null);
  readonly alt = input('Photo entière');

  /** `null` : revenir au recadrage automatique. */
  readonly validate = output<Crop | null>();
  readonly cancel = output<void>();

  protected readonly zoom = signal(1);
  private readonly origin = signal({ x: 0, y: 0 });
  private dragged: { startX: number; startY: number; x: number; y: number } | null = null;

  /** Zone courante en pixels de l'original (toujours valide : dans l'image, au bon ratio). */
  protected readonly zone = computed(() =>
    computeZone(
      this.width(),
      this.height(),
      this.ratio(),
      this.zoom(),
      this.origin().x,
      this.origin().y,
    ),
  );
  protected readonly zoomMax = computed(() => {
    const max = zoneMaximum(this.width(), this.height(), this.ratio());
    return Math.max(1, Math.min(4, max.w / 32));
  });

  /** Position du cadre en pourcentages de l'image, pour l'affichage. */
  protected readonly style = computed(() => {
    const z = this.zone();
    return {
      'inset-inline-start': `${(z.x / this.width()) * 100}%`,
      top: `${(z.y / this.height()) * 100}%`,
      width: `${(z.w / this.width()) * 100}%`,
      height: `${(z.h / this.height()) * 100}%`,
    };
  });
  protected readonly dimensionsDisplayed = computed(() => `${this.zone().w} × ${this.zone().h} px`);

  ngOnInit(): void {
    const initial = this.zoneInitial();
    if (initial) {
      this.zoom.set(zoomDeZone(this.width(), this.height(), this.ratio(), initial));
      this.origin.set({ x: initial.x, y: initial.y });
    } else {
      this.center();
    }
  }

  private center(): void {
    const z = computeZone(this.width(), this.height(), this.ratio(), this.zoom(), 0, 0);
    this.origin.set({
      x: (this.width() - z.w) / 2,
      y: (this.height() - z.h) / 2,
    });
  }

  // ------------------------------------------------------------------ zoom

  protected changeZoom(event: Event): void {
    this.applyZoom(Number((event.target as HTMLInputElement).value));
  }

  /** Le zoom reste entre 1 et le maximum de l'image, quelle que soit la commande (curseur ou clavier). */
  private applyZoom(value: number): void {
    const before = this.zone();
    const centerX = before.x + before.w / 2;
    const centerY = before.y + before.h / 2;
    this.zoom.set(Math.min(this.zoomMax(), Math.max(1, Number(value.toFixed(2)))));
    const after = computeZone(this.width(), this.height(), this.ratio(), this.zoom(), 0, 0);
    // Le zoom se fait autour du centre du cadre.
    this.origin.set({ x: centerX - after.w / 2, y: centerY - after.h / 2 });
  }

  // ------------------------------------------------------------------ déplacement

  /** Déplace le cadre d'une fraction de l'image (0,01 = 1 %). */
  protected move(fractionX: number, fractionY: number): void {
    const z = this.zone();
    this.origin.set({
      x: z.x + fractionX * this.width(),
      y: z.y + fractionY * this.height(),
    });
  }

  protected key(event: KeyboardEvent): void {
    const pas = event.shiftKey ? 0.1 : 0.01;
    const directions: Record<string, [number, number]> = {
      ArrowLeft: [-pas, 0],
      ArrowRight: [pas, 0],
      ArrowUp: [0, -pas],
      ArrowDown: [0, pas],
    };
    const direction = directions[event.key];
    if (direction) {
      event.preventDefault();
      this.move(direction[0], direction[1]);
      return;
    }
    // Zoom au clavier (spec 017, WCAG 2.5.7) : + / = agrandit, − / _ réduit ; Maj accélère, comme pour le déplacement.
    const step = event.shiftKey ? 0.5 : 0.1;
    const zoomStep = { '+': step, '=': step, '-': -step, _: -step }[event.key];
    if (zoomStep !== undefined) {
      event.preventDefault();
      this.applyZoom(this.zoom() + zoomStep);
    }
  }

  protected startDrag(event: PointerEvent): void {
    const z = this.zone();
    this.dragged = { startX: event.clientX, startY: event.clientY, x: z.x, y: z.y };
    (event.target as HTMLElement).setPointerCapture?.(event.pointerId);
  }

  protected drag(event: PointerEvent, scene: HTMLElement): void {
    if (!this.dragged) {
      return;
    }
    const box = scene.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) {
      return;
    }
    const dx = ((event.clientX - this.dragged.startX) / box.width) * this.width();
    const dy = ((event.clientY - this.dragged.startY) / box.height) * this.height();
    this.origin.set({ x: this.dragged.x + dx, y: this.dragged.y + dy });
  }

  protected endDrag(): void {
    this.dragged = null;
  }

  // ------------------------------------------------------------------ résultat

  protected save(): void {
    this.validate.emit(this.zone());
  }

  protected automatic(): void {
    this.validate.emit(null);
  }
}
