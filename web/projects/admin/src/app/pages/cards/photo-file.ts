/** Fichier choisi pour la photo d'une carte (SPEC 021.2, FR-003) : contrôlé ici, puis de nouveau par l'API. */
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const PHOTO_TYPES = 'image/jpeg,image/png,image/webp';

export type PhotoRefusal = 'type' | 'size' | 'unreadable';

export interface PickedPhoto {
  url: string;
  file: File;
  width: number;
  height: number;
}

/** Lit les dimensions telles que le navigateur affiche l'image ; rejette avec la raison du refus. */
export function readPhoto(file: File): Promise<PickedPhoto> {
  if (!PHOTO_TYPES.split(',').includes(file.type)) {
    return Promise.reject<PickedPhoto>('type' satisfies PhotoRefusal);
  }
  if (file.size > PHOTO_MAX_BYTES) {
    return Promise.reject<PickedPhoto>('size' satisfies PhotoRefusal);
  }
  // `data:` et non `blob:` : la CSP de production (`img-src 'self' data:`) refuse les adresses `blob:`.
  return new Promise((resolve, reject) => {
    const refuse = () => reject('unreadable' satisfies PhotoRefusal);
    const reader = new FileReader();
    reader.onerror = refuse;
    reader.onload = () => {
      const url = reader.result as string;
      const image = new Image();
      image.onload = () =>
        resolve({ url, file, width: image.naturalWidth, height: image.naturalHeight });
      image.onerror = refuse;
      image.src = url;
    };
    reader.readAsDataURL(file);
  });
}
