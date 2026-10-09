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
import { Recadrage } from '../media.models';
import { calculerZone, zoneMaximale, zoomDeZone } from './recadrage-geometrie';

/**
 * Fenêtre de recadrage (R-12) : la photo entière avec un cadre au ratio imposé par l'emplacement. On le déplace au doigt
 * ou à la souris, au clavier (flèches, Maj = pas de 10 %) ou avec les boutons de direction, et on le redimensionne avec
 * le curseur de zoom. Le résultat est en pixels de l'original redressé, indépendant de l'affichage.
 */
@Component({
  selector: 'cjd-media-recadrage',
  imports: [A11yModule],
  templateUrl: './media-recadrage.html',
})
export class MediaRecadrage implements OnInit {
  private readonly document = inject(DOCUMENT);

  constructor() {
    // La fenêtre est modale : le fond ne défile plus tant qu'elle est ouverte.
    const corps = this.document.body;
    const avant = corps.style.overflow;
    corps.style.overflow = 'hidden';
    inject(DestroyRef).onDestroy(() => (corps.style.overflow = avant));
  }

  /** Photo entière servie par l'API (aperçu complet de 960 px). */
  readonly source = input.required<string>();
  /** Dimensions de l'original redressé, en pixels : toutes les coordonnées sont dans ce repère. */
  readonly largeur = input.required<number>();
  readonly hauteur = input.required<number>();
  readonly ratio = input.required<'3:2' | '1:1'>();
  /** Zone déjà enregistrée, ou `null` : recadrage automatique centré. */
  readonly zoneInitiale = input<Recadrage | null>(null);
  readonly alt = input('Photo entière');

  /** `null` : revenir au recadrage automatique. */
  readonly valider = output<Recadrage | null>();
  readonly annuler = output<void>();

  protected readonly zoom = signal(1);
  private readonly origine = signal({ x: 0, y: 0 });
  private glisse: { departX: number; departY: number; x: number; y: number } | null = null;

  /** Zone courante en pixels de l'original (toujours valide : dans l'image, au bon ratio). */
  protected readonly zone = computed(() =>
    calculerZone(
      this.largeur(),
      this.hauteur(),
      this.ratio(),
      this.zoom(),
      this.origine().x,
      this.origine().y,
    ),
  );
  protected readonly zoomMax = computed(() => {
    const max = zoneMaximale(this.largeur(), this.hauteur(), this.ratio());
    return Math.max(1, Math.min(4, max.l / 32));
  });

  /** Position du cadre en pourcentages de l'image, pour l'affichage. */
  protected readonly style = computed(() => {
    const z = this.zone();
    return {
      'inset-inline-start': `${(z.x / this.largeur()) * 100}%`,
      top: `${(z.y / this.hauteur()) * 100}%`,
      width: `${(z.l / this.largeur()) * 100}%`,
      height: `${(z.h / this.hauteur()) * 100}%`,
    };
  });
  protected readonly dimensionsAffichees = computed(() => `${this.zone().l} × ${this.zone().h} px`);

  ngOnInit(): void {
    const initiale = this.zoneInitiale();
    if (initiale) {
      this.zoom.set(zoomDeZone(this.largeur(), this.hauteur(), this.ratio(), initiale));
      this.origine.set({ x: initiale.x, y: initiale.y });
    } else {
      this.centrer();
    }
  }

  private centrer(): void {
    const z = calculerZone(this.largeur(), this.hauteur(), this.ratio(), this.zoom(), 0, 0);
    this.origine.set({
      x: (this.largeur() - z.l) / 2,
      y: (this.hauteur() - z.h) / 2,
    });
  }

  // ------------------------------------------------------------------ zoom

  protected changerZoom(evenement: Event): void {
    const avant = this.zone();
    const centreX = avant.x + avant.l / 2;
    const centreY = avant.y + avant.h / 2;
    this.zoom.set(Number((evenement.target as HTMLInputElement).value));
    const apres = calculerZone(this.largeur(), this.hauteur(), this.ratio(), this.zoom(), 0, 0);
    // Le zoom se fait autour du centre du cadre.
    this.origine.set({ x: centreX - apres.l / 2, y: centreY - apres.h / 2 });
  }

  // ------------------------------------------------------------------ déplacement

  /** Déplace le cadre d'une fraction de l'image (0,01 = 1 %). */
  protected deplacer(fractionX: number, fractionY: number): void {
    const z = this.zone();
    this.origine.set({
      x: z.x + fractionX * this.largeur(),
      y: z.y + fractionY * this.hauteur(),
    });
  }

  protected touche(evenement: KeyboardEvent): void {
    const pas = evenement.shiftKey ? 0.1 : 0.01;
    const directions: Record<string, [number, number]> = {
      ArrowLeft: [-pas, 0],
      ArrowRight: [pas, 0],
      ArrowUp: [0, -pas],
      ArrowDown: [0, pas],
    };
    const direction = directions[evenement.key];
    if (direction) {
      evenement.preventDefault();
      this.deplacer(direction[0], direction[1]);
    }
  }

  protected debutGlisser(evenement: PointerEvent): void {
    const z = this.zone();
    this.glisse = { departX: evenement.clientX, departY: evenement.clientY, x: z.x, y: z.y };
    (evenement.target as HTMLElement).setPointerCapture?.(evenement.pointerId);
  }

  protected glisser(evenement: PointerEvent, scene: HTMLElement): void {
    if (!this.glisse) {
      return;
    }
    const boite = scene.getBoundingClientRect();
    if (boite.width === 0 || boite.height === 0) {
      return;
    }
    const dx = ((evenement.clientX - this.glisse.departX) / boite.width) * this.largeur();
    const dy = ((evenement.clientY - this.glisse.departY) / boite.height) * this.hauteur();
    this.origine.set({ x: this.glisse.x + dx, y: this.glisse.y + dy });
  }

  protected finGlisser(): void {
    this.glisse = null;
  }

  // ------------------------------------------------------------------ résultat

  protected enregistrer(): void {
    this.valider.emit(this.zone());
  }

  protected automatique(): void {
    this.valider.emit(null);
  }
}
