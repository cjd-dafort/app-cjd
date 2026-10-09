import { Component, computed, input, signal } from '@angular/core';
import { ImagePublique } from '../media.models';

/**
 * Photo du site public : élément `<picture>` qui laisse le navigateur choisir WebP puis JPEG et la largeur adaptée
 * (`srcset`). Aucun texte en dur : le repère de description manquante est fourni par le site (principe I). Si
 * l'image ne se charge pas (média supprimé ou introuvable), un bloc neutre au même ratio prend sa place.
 */
@Component({
  selector: 'cjd-image',
  templateUrl: './image.html',
})
export class CjdImage {
  readonly image = input.required<ImagePublique>();
  /** Photo d'accroche : chargée en priorité, sans différé. */
  readonly priorite = input(false);
  /** Largeur d'affichage, pour que le navigateur choisisse la bonne version. */
  readonly sizes = input('(max-width: 640px) 100vw, 640px');
  /** Texte du repère « description manquante », traduit par le site ; vide : rien n'est affiché. */
  readonly libelleDescriptionAbsente = input('');

  protected readonly enErreur = signal(false);
  protected readonly ratio = computed(() => {
    const { largeur, hauteur } = this.image();
    return largeur > 0 && hauteur > 0 ? `${largeur} / ${hauteur}` : '3 / 2';
  });
}
