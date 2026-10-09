import { Component, computed, input, signal } from '@angular/core';
import { PublicImage } from '../media.models';

/**
 * Photo du site public : élément `<picture>` qui laisse le navigateur choisir WebP puis JPEG et la largeur adaptée
 * (`srcset`). Aucun texte en dur : le repère de description manquante est fourni par le site (principe I). Si
 * l'image ne se charge pas (média supprimé ou introuvable), un bloc neutre au même ratio prend sa place.
 */
@Component({
  selector: 'ui-image',
  templateUrl: './image.html',
})
export class UiImage {
  readonly image = input.required<PublicImage>();
  /** Photo d'accroche : chargée en priorité, sans différé. */
  readonly priority = input(false);
  /** Largeur d'affichage, pour que le navigateur choisisse la bonne version. */
  readonly sizes = input('(max-width: 640px) 100vw, 640px');
  /** Texte du repère « description manquante », traduit par le site ; vide : rien n'est affiché. */
  readonly labelDescriptionMissing = input('');

  protected readonly enError = signal(false);
  protected readonly ratio = computed(() => {
    const { width, height } = this.image();
    return width > 0 && height > 0 ? `${width} / ${height}` : '3 / 2';
  });
}
