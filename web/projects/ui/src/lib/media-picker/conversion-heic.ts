/** Message affiché quand le navigateur ne sait pas lire une photo HEIC (research.md R-02). */
export const MESSAGE_HEIC_ILLISIBLE =
  'Ce navigateur ne peut pas lire les photos HEIC. Envoyez la photo depuis le téléphone, ou convertissez-la en JPEG.';

/** Ce que fait la conversion : décoder l'image, puis la réexporter en JPEG. Remplaçable dans les tests. */
export interface OutilsConversion {
  decoder(fichier: Blob): Promise<ImageBitmap>;
  versJpeg(image: ImageBitmap, qualite: number): Promise<Blob | null>;
}

const OUTILS_NAVIGATEUR: OutilsConversion = {
  decoder: (fichier) => createImageBitmap(fichier),
  versJpeg: (image, qualite) =>
    new Promise((resolve) => {
      const canevas = document.createElement('canvas');
      canevas.width = image.width;
      canevas.height = image.height;
      const contexte = canevas.getContext('2d');
      if (!contexte) {
        resolve(null);
        return;
      }
      contexte.drawImage(image, 0, 0);
      canevas.toBlob((blob) => resolve(blob), 'image/jpeg', qualite);
    }),
};

/** Vrai pour une photo HEIC / HEIF, reconnue à son type ou, faute de type, à son extension. */
export function estHeic(fichier: File): boolean {
  const type = fichier.type.toLowerCase();
  return type === 'image/heic' || type === 'image/heif' || /\.(heic|heif)$/i.test(fichier.name);
}

/**
 * Convertit une photo HEIC en JPEG dans le navigateur avant l'envoi : le serveur ne reçoit jamais de HEIC.
 * Sur iPhone et iPad le sélecteur de fichiers livre déjà du JPEG ; ceci couvre Safari sur Mac et les fichiers glissés.
 *
 * @throws Error({@link MESSAGE_HEIC_ILLISIBLE}) si le navigateur ne sait pas décoder le HEIC
 */
export async function convertirHeic(
  fichier: File,
  outils: OutilsConversion = OUTILS_NAVIGATEUR,
): Promise<{ blob: Blob; nom: string }> {
  try {
    const image = await outils.decoder(fichier);
    const jpeg = await outils.versJpeg(image, 0.92);
    image.close?.();
    if (!jpeg) {
      throw new Error('export impossible');
    }
    return { blob: jpeg, nom: fichier.name.replace(/\.(heic|heif)$/i, '') + '.jpg' };
  } catch {
    throw new Error(MESSAGE_HEIC_ILLISIBLE);
  }
}
