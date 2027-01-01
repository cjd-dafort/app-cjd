import { A11yModule } from '@angular/cdk/a11y';
import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  computed,
  input,
  output,
  signal,
} from '@angular/core';
import { UiSegmentedTabs } from '../segmented-tabs/segmented-tabs';
import { imagePlacement } from './crop-geometry';
import { MediaCrop } from './media-crop';

/** En dessous de cette largeur, en pixels de l'original, un portrait affiché en 132 px paraîtrait flou. */
const PORTRAIT_SHARP = 190;
/** Même seuil pour les cadres en largeur (planches de recadrage, SPEC 032). */
const WIDE_SHARP = 600;

/** Ce que reçoit l'aperçu : le style de l'image du cadrage actif, et celui de chaque cadrage. */
export interface CropPreviewContext {
  $implicit: Record<string, string>;
  placements: Record<string, Record<string, string>>;
}

/**
 * Recadrage sur ordinateur (SPEC 033 et 032, planches `BO-PC-*Recadrage`) : une page à côté du menu, la photo derrière
 * le cadre à gauche (rond pour un portrait), l'aperçu de l'écran appelant à droite. Même géométrie que `ui-media-crop`.
 */
@Component({
  selector: 'ui-media-crop-page',
  imports: [A11yModule, NgTemplateOutlet, UiSegmentedTabs],
  templateUrl: './media-crop-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MediaCropPage extends MediaCrop {
  /** Largeur du menu à laisser visible, en pixels. */
  readonly menuWidth = input(0);
  /** Envoi en cours d'une autre photo. */
  readonly busy = input(false);
  /** Échec de l'envoi d'une autre photo. */
  readonly error = input<string | null>(null);
  /** La photo a été remplacée depuis l'ouverture : « Annuler » doit le dire. */
  readonly swapped = input(false);
  /** Nom de la zone d'aperçu, quand elle ne montre pas le site. */
  readonly previewLabel = input('Aperçu sur le site');
  readonly preview = input.required<TemplateRef<CropPreviewContext>>();
  readonly replaced = output<File>();

  /** « Annuler » après un changement : la question d'abord. */
  protected readonly asking = signal(false);

  protected readonly automatic = computed(() => {
    const zone = this.zone();
    return (
      this.zoomPercent() === 100 &&
      Math.abs(zone.x - (this.width() - zone.w) / 2) <= 1 &&
      Math.abs(zone.y - (this.height() - zone.h) / 2) <= 1
    );
  });
  protected readonly round = computed(() => this.frame().ratio === '1:1');
  /** Cadre plus haut que large, ou carré : un visage (portrait rond, photo de carte 4:5). */
  protected readonly portrait = computed(() => this.shape() <= 1);
  /** Largeur sur hauteur du cadre affiché. */
  protected readonly shape = computed(() => {
    const [w, h] = this.frame().ratio.split(':').map(Number);
    return w / h;
  });
  protected readonly placements = computed(() =>
    Object.fromEntries(
      this.frames().map((f) => [f.id, imagePlacement(this.width(), this.height(), this.zoneOf(f))]),
    ),
  );
  protected readonly blurry = computed(
    () => this.zone().w < (this.portrait() ? PORTRAIT_SHARP : WIDE_SHARP),
  );
  protected readonly limits = computed(() => {
    const { x, y, w, h } = this.zone();
    return {
      left: x >= this.width() - w,
      right: x <= 0,
      up: y >= this.height() - h,
      down: y <= 0,
    };
  });

  /** Cadrage ou photo pas encore appliqués : l'écran appelant protège cette saisie. */
  readonly changed = computed(() => {
    const before = this.frames()[0].initial;
    const zone = this.zone();
    const kept = before
      ? before.x === zone.x && before.y === zone.y && before.w === zone.w
      : this.automatic();
    return this.swapped() || !kept;
  });

  protected zoomBy(step: number): void {
    this.applyZoom(this.zoomPercent() / 100 + step);
  }

  protected leave(): void {
    // Un envoi en cours aboutirait quand même : l'écran reste jusqu'à la réponse.
    if (this.busy()) {
      return;
    }
    if (this.asking()) {
      this.asking.set(false);
    } else if (this.changed()) {
      this.asking.set(true);
    } else {
      this.cancel.emit();
    }
  }

  protected choose(event: Event): void {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    field.value = '';
    if (file) {
      this.replaced.emit(file);
    }
  }
}
