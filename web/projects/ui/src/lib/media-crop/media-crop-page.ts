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
import { MediaCrop } from './media-crop';

/** En dessous de cette largeur, en pixels de l'original, un portrait affiché en 132 px paraîtrait flou. */
const PORTRAIT_SHARP = 190;

/**
 * Recadrage d'un portrait sur ordinateur (SPEC 033, planche `BO-PC-Recadrage`) : une page à côté du menu, la photo
 * derrière un cercle à gauche, l'aperçu de l'écran appelant à droite. Même géométrie que `ui-media-crop`.
 */
@Component({
  selector: 'ui-media-crop-page',
  imports: [A11yModule, NgTemplateOutlet],
  templateUrl: './media-crop-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MediaCropPage extends MediaCrop {
  /** Largeur du menu à laisser visible, en pixels. */
  readonly menuWidth = input(0);
  /** Envoi en cours d'une autre photo. */
  readonly busy = input(false);
  readonly preview = input.required<TemplateRef<{ $implicit: Record<string, string> }>>();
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
  protected readonly blurry = computed(() => this.zone().w < PORTRAIT_SHARP);
  protected readonly limits = computed(() => {
    const { x, y, w, h } = this.zone();
    return {
      left: x >= this.width() - w,
      right: x <= 0,
      up: y >= this.height() - h,
      down: y <= 0,
    };
  });

  protected zoomBy(step: number): void {
    this.applyZoom(this.zoomPercent() / 100 + step);
  }

  protected leave(): void {
    const before = this.frames()[0].initial;
    const zone = this.zone();
    const unchanged = before
      ? before.x === zone.x && before.y === zone.y && before.w === zone.w
      : this.automatic();
    if (this.asking()) {
      this.asking.set(false);
    } else if (unchanged) {
      this.cancel.emit();
    } else {
      this.asking.set(true);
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
