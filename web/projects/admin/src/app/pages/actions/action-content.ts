import { Media, PublicImage, UiActionCardContent, actionWhere } from 'ui';
import { ActionContent, BilingualText, LIMITS, Language } from './actions.models';

/** Blancs réduits, NFC, espaces de bord retirés ; vide → `null` (même nettoyage que l'API, pour comparer). */
export function clean(text: string | null | undefined): string | null {
  const own = (text ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
  return own === '' ? null : own;
}

/** Ce qui empêche de publier, dans l'ordre de l'écran : raison à écrire près du bouton et champ à compléter. */
export interface Missing {
  reason: string;
  path:
    'title.fr' | 'date' | 'description.fr' | 'photoId' | 'results' | `results[${number}].label.fr`;
}

/** `altFr` : description française de la photo ; `undefined` tant qu'elle n'est pas connue (l'API tranche). */
export function missingForPublication(
  content: ActionContent,
  altFr: string | null | undefined,
): Missing | null {
  if (!clean(content.title.fr)) {
    return { reason: 'Titre manquant', path: 'title.fr' };
  }
  if (!content.date) {
    return { reason: 'Date manquante', path: 'date' };
  }
  if (!clean(content.description.fr)) {
    return { reason: 'Description manquante', path: 'description.fr' };
  }
  if (content.results.length > LIMITS.results) {
    return { reason: 'Trois chiffres au plus', path: 'results' };
  }
  const unlabelled = content.results.findIndex((r) => !clean(r.label.fr));
  if (unlabelled >= 0) {
    return { reason: 'Libellé d’un chiffre manquant', path: `results[${unlabelled}].label.fr` };
  }
  if (!content.photoId) {
    return { reason: 'Photo manquante', path: 'photoId' };
  }
  if (altFr !== undefined && !clean(altFr)) {
    return { reason: 'Description de la photo manquante', path: 'photoId' };
  }
  return null;
}

/** Version arabe publiable : même règle que l'API (SPEC 006.3, FR-006). Sinon l'action est absente du site arabe. */
export function arPublishable(content: Pick<ActionContent, 'title' | 'description'>): boolean {
  return (
    !!clean(content.title.ar) && (!clean(content.description.fr) || !!clean(content.description.ar))
  );
}

/** L'image de la carte, comme le site la reçoit, à partir du média du backoffice. */
export function publicImageOf(media: Media, language: Language): PublicImage {
  const srcset = (format: 'webp' | 'jpg') =>
    media.variants
      .filter((v) => v.format === format)
      .sort((a, b) => a.width - b.width)
      .map((v) => `${v.url} ${v.width}w`)
      .join(', ');
  const largest = media.variants.reduce(
    (best, v) => (v.width > best.width ? v : best),
    media.variants[0] ?? { width: 0, height: 0 },
  );
  const alt = clean(language === 'fr' ? media.altFr : media.altAr);
  return {
    src: media.preview,
    srcsetWebp: srcset('webp'),
    srcsetJpeg: srcset('jpg'),
    width: largest.width,
    height: largest.height,
    alt: alt ?? '',
    missingAlt: alt === null,
  };
}

const PLACEHOLDERS = {
  fr: { title: '[Titre]', description: '[Texte]', where: '[Lieu · date]' },
  ar: { title: '[العنوان]', description: '[النص]', where: '[المكان · التاريخ]' },
} as const;

/** Carte d'aperçu dans une langue : la saisie en cours, un repère à la place d'un texte obligatoire vide. */
export function previewCard(
  content: ActionContent,
  media: Media | null,
  language: Language,
): UiActionCardContent {
  const text = (t: BilingualText) => clean(t[language]);
  const empty = PLACEHOLDERS[language];
  return {
    where: actionWhere(text(content.place), content.date, language) || empty.where,
    title: text(content.title) ?? empty.title,
    description: text(content.description) ?? empty.description,
    shortNote: text(content.shortNote),
    featured: content.featured,
    photo: media ? publicImageOf(media, language) : null,
    figures: content.results.flatMap((r) => {
      const value = clean(r.value);
      const label = text(r.label);
      return value && label ? [{ value, label }] : [];
    }),
  };
}
