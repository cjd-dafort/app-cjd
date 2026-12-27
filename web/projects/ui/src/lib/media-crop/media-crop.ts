import { A11yModule } from '@angular/cdk/a11y';
import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  TemplateRef,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { Crop, Ratio } from '../media.models';
import { UiSegmentedTabs, UiTab } from '../segmented-tabs/segmented-tabs';
import {
  WIDTH_SHARP,
  centeredWithin,
  centeredZone,
  computeZone,
  imagePlacement,
  zoomDeZone,
  zoomMaximum,
} from './crop-geometry';

/** Un cadrage à régler : la carte 3:2 d'une action, sa mise en avant 16:9, la bannière d'accueil… (SPEC 003.1). */
export interface CropFrame {
  id: string;
  /** « Bannière d'accueil · 16:9 », « Carte · 3:2 »… : nommé sous la scène et dans les onglets. */
  label: string;
  ratio: Ratio;
  /** Zone enregistrée, ou `null` : recadrage automatique centré. */
  initial: Crop | null;
  /**
   * Identifiant du cadrage dont la zone borne le recadrage automatique de celui-ci (mise en avant d'une action : le
   * 16:9 par défaut est pris dans la carte 3:2). Tant qu'il n'est pas touché, il suit cette zone et part en `null`.
   */
  within?: string;
}

/** État d'un cadrage : zoom (1 à 3) et coin haut-gauche de la zone, en pixels de l'original. */
interface FrameState {
  zoom: number;
  x: number;
  y: number;
}

let counter = 0;

/**
 * Écran de recadrage (SPEC 003.1, planches `BO-Mobile-Recadrage` / `BO-PC-Recadrage` et dialogues des planches Action) :
 * une scène au format de l'emplacement où l'on fait glisser l'image, un zoom de 100 à 300 %, des boutons de direction,
 * « Centrer », « Réinitialiser », deux aperçus en direct. Plein écran sous 1024 px, fenêtre au-delà. Pour une action
 * mise en avant, deux onglets règlent chacun son cadrage. Le résultat est en pixels de l'original redressé.
 */
@Component({
  selector: 'ui-media-crop',
  imports: [A11yModule, NgTemplateOutlet, UiSegmentedTabs],
  templateUrl: './media-crop.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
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
  /** Cadrages à régler (un seul en général ; deux pour une action mise en avant). */
  readonly frames = input.required<readonly CropFrame[]>();
  /** Mention sous les onglets (ex. « Mettez l'action en avant pour régler aussi le grand format »). */
  readonly note = input<string | null>(null);
  /** Rubrique du backoffice d'où vient la photo (« Page d'accueil », « Actions »…), pour le fil d'Ariane PC. */
  readonly breadcrumb = input<string | null>(null);

  /** Cadre rond : portrait carré, affiché en cercle (SPEC 033). */
  readonly round = input(false);
  /** Consigne propre à l'emplacement, à la place de l'aide générale. */
  readonly help = input<string | null>(null);
  /** Aperçu propre à l'écran (le portrait dans sa section), à la place des deux vignettes. */
  readonly previewTemplate = input<TemplateRef<{ $implicit: Record<string, string> }> | null>(null);

  /** Un cadrage par identifiant ; `null` : revenir au recadrage automatique centré. */
  readonly validate = output<Record<string, Crop | null>>();
  readonly cancel = output<void>();

  protected readonly ids = `crop-${++counter}`;
  protected readonly active = signal('');
  /** Les onglets contrôlent tous la même scène (elle montre le cadrage actif). */
  protected readonly panelId = (): string => this.ids + '-panel';
  private readonly states = signal<Record<string, FrameState>>({});
  private dragged: { startX: number; startY: number; x: number; y: number } | null = null;

  protected readonly tabs = computed<UiTab[]>(() =>
    this.frames().map((f) => ({ value: f.id, label: f.label })),
  );
  protected readonly frame = computed(
    () => this.frames().find((f) => f.id === this.active()) ?? this.frames()[0],
  );
  protected readonly ratioCss = computed(() => this.frame().ratio.replace(':', ' / '));
  private readonly state = computed<FrameState>(() => {
    const own = this.states()[this.frame().id];
    if (own) {
      return own;
    }
    const zone = this.zoneOf(this.frame());
    return {
      zoom: zoomDeZone(this.width(), this.height(), this.frame().ratio, zone),
      x: zone.x,
      y: zone.y,
    };
  });
  protected readonly zoomMax = computed(() =>
    zoomMaximum(this.width(), this.height(), this.frame().ratio),
  );
  /** Borne du curseur, multiple du pas de 5 % : le maximum reste atteignable au clavier. */
  protected readonly zoomMaxPercent = computed(() => Math.floor((this.zoomMax() * 100) / 5) * 5);

  /** Zone courante du cadrage actif, en pixels de l'original (toujours valide : dans l'image, au bon format). */
  protected readonly zone = computed(() => this.zoneOf(this.frame()));
  protected readonly zoomPercent = computed(() => Math.round(this.state().zoom * 100));
  protected readonly placement = computed(() =>
    imagePlacement(this.width(), this.height(), this.zone()),
  );
  /** FR-010 : une zone plus étroite que l'image servie par défaut au site (960 px) y sera agrandie. */
  protected readonly tooSmall = computed(() => this.zone().w < WIDTH_SHARP);
  /** Annonce sobre (cadrage actif et zoom) : elle ne change pas à chaque pixel d'un glisser ou d'une flèche. */
  protected readonly announcement = computed(
    () => `${this.frame().label}, zoom ${this.zoomPercent()} %`,
  );

  ngOnInit(): void {
    const states: Record<string, FrameState> = {};
    for (const f of this.frames()) {
      if (f.initial) {
        const zoom = zoomDeZone(this.width(), this.height(), f.ratio, f.initial);
        states[f.id] = { zoom, x: f.initial.x, y: f.initial.y };
      } else if (!f.within) {
        states[f.id] = this.centered(f.ratio, 1);
      }
    }
    this.states.set(states);
    this.active.set(this.frames()[0]?.id ?? '');
  }

  private zoneOf(f: CropFrame): Crop {
    const s = this.states()[f.id];
    const outer = f.within ? this.frames().find((o) => o.id === f.within) : undefined;
    if (!s && outer && outer !== f) {
      return centeredWithin(this.zoneOf(outer), f.ratio); // automatique : suit le cadrage principal
    }
    const st = s ?? { zoom: 1, x: 0, y: 0 };
    return computeZone(this.width(), this.height(), f.ratio, st.zoom, st.x, st.y);
  }

  private centered(ratio: Ratio, zoom: number): FrameState {
    const z = centeredZone(this.width(), this.height(), ratio, zoom);
    return { zoom, x: z.x, y: z.y };
  }

  private update(next: FrameState): void {
    // On garde la position ramenée dans l'image : un glisser au-delà du bord ne « s'accumule » pas.
    const z = computeZone(
      this.width(),
      this.height(),
      this.frame().ratio,
      next.zoom,
      next.x,
      next.y,
    );
    this.states.update((all) => ({
      ...all,
      [this.frame().id]: { zoom: next.zoom, x: z.x, y: z.y },
    }));
  }

  // ------------------------------------------------------------------ zoom

  protected changeZoom(event: Event): void {
    this.applyZoom(Number((event.target as HTMLInputElement).value) / 100);
  }

  /** Le zoom reste entre 100 % et le maximum ; il se fait autour du centre de la zone. */
  private applyZoom(value: number): void {
    const before = this.zone();
    const zoom = Math.min(this.zoomMax(), Math.max(1, Number(value.toFixed(2))));
    const after = computeZone(this.width(), this.height(), this.frame().ratio, zoom, 0, 0);
    this.update({
      zoom,
      x: before.x + before.w / 2 - after.w / 2,
      y: before.y + before.h / 2 - after.h / 2,
    });
  }

  // ------------------------------------------------------------------ déplacement

  /**
   * Déplace **l'image** d'une fraction de l'original (0,01 = 1 %) : l'image qui va à gauche montre ce qui était à
   * droite, la zone avance donc vers la droite.
   */
  protected moveImage(fractionX: number, fractionY: number): void {
    const z = this.zone();
    this.update({
      zoom: this.state().zoom,
      x: z.x - fractionX * this.width(),
      y: z.y - fractionY * this.height(),
    });
  }

  protected key(event: KeyboardEvent): void {
    const step = event.shiftKey ? 0.1 : 0.01;
    const directions: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const direction = directions[event.key];
    if (direction) {
      event.preventDefault();
      this.moveImage(direction[0], direction[1]);
      return;
    }
    // Zoom au clavier (spec 017, WCAG 2.5.7) : + / = agrandit, − / _ réduit ; Maj accélère.
    const zoomStep = event.shiftKey ? 0.5 : 0.1;
    const change = { '+': zoomStep, '=': zoomStep, '-': -zoomStep, _: -zoomStep }[event.key];
    if (change !== undefined) {
      event.preventDefault();
      this.applyZoom(this.state().zoom + change);
    }
  }

  protected startDrag(event: PointerEvent): void {
    const z = this.zone();
    this.dragged = { startX: event.clientX, startY: event.clientY, x: z.x, y: z.y };
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
  }

  /** L'image suit le doigt : glisser vers la droite fait apparaître ce qui était à gauche. */
  protected drag(event: PointerEvent, scene: HTMLElement): void {
    if (!this.dragged) {
      return;
    }
    const box = scene.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) {
      return;
    }
    const z = this.zone();
    const dx = ((event.clientX - this.dragged.startX) / box.width) * z.w;
    const dy = ((event.clientY - this.dragged.startY) / box.height) * z.h;
    this.update({ zoom: this.state().zoom, x: this.dragged.x - dx, y: this.dragged.y - dy });
  }

  protected endDrag(): void {
    this.dragged = null;
  }

  /** « Centrer » : même zoom, zone au milieu de l'image. */
  protected center(): void {
    this.update(this.centered(this.frame().ratio, this.state().zoom));
  }

  /** « Réinitialiser » : zoom 100 %, centré (le recadrage automatique). */
  protected reset(): void {
    this.update(this.centered(this.frame().ratio, 1));
  }

  // ------------------------------------------------------------------ résultat

  /**
   * Un cadrage resté au recadrage automatique (centré, zoom 100 %) part en `null` : il suivra le centrage par défaut,
   * comme avant la SPEC 003.1 ; les autres partent en pixels de l'original.
   */
  protected apply(): void {
    const result: Record<string, Crop | null> = {};
    for (const f of this.frames()) {
      const zone = this.zoneOf(f);
      if (f.within) {
        // Non touché : automatique (`null`, l'API le tire de la zone principale) ; touché : la zone choisie.
        result[f.id] = this.states()[f.id] ? zone : null;
        continue;
      }
      const automatic = centeredZone(this.width(), this.height(), f.ratio, 1);
      const same =
        zone.x === automatic.x &&
        zone.y === automatic.y &&
        zone.w === automatic.w &&
        zone.h === automatic.h;
      result[f.id] = same ? null : zone;
    }
    this.validate.emit(result);
  }
}
