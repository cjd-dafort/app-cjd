import { Component, computed, signal } from '@angular/core';
import { CjdImage, Emplacement, ImagePublique, Media, MediaPicker } from 'ui';

/** Un emplacement à essayer : son libellé et le média choisi. */
interface Essai {
  emplacement: Emplacement;
  libelle: string;
}

/**
 * Page d'essai du sélecteur de médias (SPEC 003) — **développement seulement** (route absente en production).
 * Elle sert aux parcours E2E et au parcours manuel de `specs/003-gestion-medias/quickstart.md` tant que les écrans de
 * contenu (actions, bureau…) n'existent pas.
 */
@Component({
  selector: 'bo-essai-medias',
  imports: [MediaPicker, CjdImage],
  templateUrl: './essai-medias.html',
})
export class EssaiMedias {
  protected readonly essais: Essai[] = [
    { emplacement: 'ACTION', libelle: 'Photo d’une action (3:2)' },
    { emplacement: 'PORTRAIT', libelle: 'Portrait (1:1)' },
    { emplacement: 'LOGO_PARTENAIRE', libelle: 'Logo de partenaire (1:1)' },
  ];

  protected readonly choisis = signal<Record<string, Media | null>>({});

  protected media(emplacement: Emplacement): Media | null {
    return this.choisis()[emplacement] ?? null;
  }

  protected choisir(emplacement: Emplacement, media: Media | null): void {
    this.choisis.update((courant) => ({ ...courant, [emplacement]: media }));
  }

  /** Ce que verrait le site public pour ce média (même calcul que `MediasApi.image`, côté API). */
  protected image(media: Media): ImagePublique {
    const parFormat = (format: string) =>
      media.variantes.filter((v) => v.format === format).sort((a, b) => a.largeur - b.largeur);
    const jpeg = parFormat('jpg');
    const repli = jpeg[Math.floor(jpeg.length / 2)] ?? media.variantes[0];
    const srcset = (liste: typeof jpeg) => liste.map((v) => `${v.url} ${v.largeur}w`).join(', ');
    return {
      src: repli.url,
      srcsetWebp: srcset(parFormat('webp')),
      srcsetJpeg: srcset(jpeg),
      largeur: repli.largeur,
      hauteur: repli.hauteur,
      alt: media.altFr ?? '',
      altAbsente: !media.altFr,
    };
  }

  protected readonly nombre = computed(
    () => Object.values(this.choisis()).filter((m) => m !== null).length,
  );
}
