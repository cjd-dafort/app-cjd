import { Injectable, signal } from '@angular/core';

/**
 * Lien entre le registre et la fiche ouverte à côté de lui : deux colonnes (`split`) à partir de 1280 px, et
 * relecture de la liste après un changement de fiche. Fourni par `MembersPage`.
 */
@Injectable()
export class MembersView {
  readonly split = signal(false);
  changed: () => void = () => undefined;
}
