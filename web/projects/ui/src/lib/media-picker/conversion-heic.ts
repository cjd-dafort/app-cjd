/** Message affiché quand le navigateur ne sait pas lire une photo HEIC (research.md R-02). */
export const MESSAGE_HEIC_UNREADABLE =
  'Ce navigateur ne peut pas lire les photos HEIC. Envoyez la photo depuis le téléphone, ou convertissez-la en JPEG.';

/** Ce que fait la conversion : décoder l'image, puis la réexporter en JPEG. Remplaçable dans les tests. */
export interface ToolsConversion {
  decoder(file: Blob): Promise<ImageBitmap>;
  toJpeg(image: ImageBitmap, quality: number): Promise<Blob | null>;
}

const TOOLS_BROWSER: ToolsConversion = {
  decoder: (file) => createImageBitmap(file),
  toJpeg: (image, quality) =>
    new Promise((resolve) => {
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d');
      if (!context) {
        resolve(null);
        return;
      }
      context.drawImage(image, 0, 0);
      canvas.toBlob((blob) => resolve(blob), 'image/jpeg', quality);
    }),
};

/** Vrai pour une photo HEIC / HEIF, reconnue à son type ou, faute de type, à son extension. */
export function isHeic(file: File): boolean {
  const type = file.type.toLowerCase();
  return type === 'image/heic' || type === 'image/heif' || /\.(heic|heif)$/i.test(file.name);
}

/**
 * Convertit une photo HEIC en JPEG dans le navigateur avant l'envoi : le serveur ne reçoit jamais de HEIC.
 * Sur iPhone et iPad le sélecteur de fichiers livre déjà du JPEG ; ceci couvre Safari sur Mac et les fichiers glissés.
 *
 * @throws Error({@link MESSAGE_HEIC_UNREADABLE}) si le navigateur ne sait pas décoder le HEIC
 */
export async function convertHeic(
  file: File,
  tools: ToolsConversion = TOOLS_BROWSER,
): Promise<{ blob: Blob; name: string }> {
  try {
    const image = await tools.decoder(file);
    const jpeg = await tools.toJpeg(image, 0.92);
    image.close?.();
    if (!jpeg) {
      throw new Error('export impossible');
    }
    return { blob: jpeg, name: file.name.replace(/\.(heic|heif)$/i, '') + '.jpg' };
  } catch {
    throw new Error(MESSAGE_HEIC_UNREADABLE);
  }
}
