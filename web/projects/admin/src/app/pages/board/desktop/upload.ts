import { filter, firstValueFrom, map } from 'rxjs';
import { Media, MediaService, Slot } from 'ui';

const MAX_BYTES = 15 * 1024 * 1024;

/** Envoi d'une photo ou d'un logo choisi depuis la fiche ; l'API contrôle le reste (SPEC 003). */
export function upload(service: MediaService, file: File, slot: Slot): Promise<Media> {
  if (file.size > MAX_BYTES) {
    return Promise.reject(new Error('Le fichier dépasse 15 Mo.'));
  }
  return firstValueFrom(
    service.send(file, file.name, slot).pipe(
      filter((event) => event.type === 'finished'),
      map((event) => (event as { media: Media }).media),
    ),
  );
}
