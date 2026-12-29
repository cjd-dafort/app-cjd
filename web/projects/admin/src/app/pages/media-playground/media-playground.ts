import { Component, computed, signal } from '@angular/core';
import { UiImage, Slot, PublicImage, Media, MediaPicker } from 'ui';

/** Un emplacement à essayer : son libellé et le média choisi. */
interface Trial {
  slot: Slot;
  label: string;
}

/**
 * Page d'essai du sélecteur de médias (SPEC 003) — **développement seulement** (route absente en production).
 * Elle sert aux parcours E2E et au parcours manuel de `specs/003-gestion-medias/quickstart.md` tant que les écrans de
 * contenu (actions, bureau…) n'existent pas.
 */
@Component({
  selector: 'bo-trial-media',
  imports: [MediaPicker, UiImage],
  templateUrl: './media-playground.html',
})
export class MediaPlayground {
  protected readonly trials: Trial[] = [
    { slot: 'ACTION', label: 'Photo d’une action (12:7)' },
    { slot: 'PORTRAIT', label: 'Portrait (1:1)' },
    { slot: 'PARTNER_LOGO', label: 'Logo de partenaire (1:1)' },
  ];

  protected readonly chosen = signal<Record<string, Media | null>>({});

  protected media(slot: Slot): Media | null {
    return this.chosen()[slot] ?? null;
  }

  protected choose(slot: Slot, media: Media | null): void {
    this.chosen.update((current) => ({ ...current, [slot]: media }));
  }

  /** Ce que verrait le site public pour ce média (même calcul que `MediasApi.image`, côté API). */
  protected image(media: Media): PublicImage {
    const byFormat = (format: string) =>
      media.variants.filter((v) => v.format === format).sort((a, b) => a.width - b.width);
    const jpeg = byFormat('jpg');
    const fallback = jpeg[Math.floor(jpeg.length / 2)] ?? media.variants[0];
    const srcset = (list: typeof jpeg) => list.map((v) => `${v.url} ${v.width}w`).join(', ');
    return {
      src: fallback.url,
      srcsetWebp: srcset(byFormat('webp')),
      srcsetJpeg: srcset(jpeg),
      width: fallback.width,
      height: fallback.height,
      alt: media.altFr ?? '',
      missingAlt: !media.altFr,
    };
  }

  protected readonly count = computed(
    () => Object.values(this.chosen()).filter((m) => m !== null).length,
  );
}
