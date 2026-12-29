import { Injectable, signal } from '@angular/core';

/**
 * Lien entre le registre et la fiche ouverte à côté de lui : deux colonnes (`split`) à partir de 1280 px, et
 * relecture de la liste après un changement de fiche. Fourni par `MembersPage`.
 */
@Injectable()
export class MembersView {
  readonly split = signal(false);
  changed: () => void = () => undefined;
  /** Fiche affichée hors du registre (cotisations) : « Fermer » rend la place à sa liste sans changer d'écran. */
  close: (() => void) | null = null;
  /** Membre qui vient d'être ajouté, à annoncer sur sa fiche. */
  added: string | null = null;
  /** La fiche ouverte n'existe plus : le focus ne revient pas sur sa ligne. */
  forget: () => void = () => undefined;
}
