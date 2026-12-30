import { Injectable, Signal, signal } from '@angular/core';
import { StepQueue } from '../dues/step-queue';

/**
 * Lien entre le registre et la fiche ouverte à côté de lui : deux colonnes (`split`) à partir de 1280 px, et
 * relecture de la liste après un changement de fiche. Fourni par `MembersPage`.
 */
@Injectable()
export class MembersView {
  readonly split = signal(false);
  /** « Encaisser » et « Relancer » dans la fiche (SPEC 014.4). */
  readonly queue = new StepQueue();
  changed: () => void = () => undefined;
  /** Flèches « ligne précédente / suivante » du panneau (BO-PC-Registre) ; renseignées par `MembersPage`. */
  hasPrevious: Signal<boolean> = signal(false);
  hasNext: Signal<boolean> = signal(false);
  step: (way: -1 | 1) => Promise<void> = async () => undefined;
  /** Fiche affichée : sa ligne devient la ligne courante de la liste. */
  show: (id: string) => void = () => undefined;
  /** Arrivée par une flèche : le focus reste sur elle. */
  stepped = false;
  /** Membre qui vient d'être ajouté, à annoncer sur sa fiche. */
  added: string | null = null;
  /** La fiche ouverte n'existe plus : le focus ne revient pas sur sa ligne. */
  forget: () => void = () => undefined;
}
