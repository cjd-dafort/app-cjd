import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  Injector,
  OnInit,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Probleme } from '../../auth/auth.models';
import { messageErreur } from '../../auth/erreurs';
import { LIBELLES, LibelleChamp, ORDRE_GROUPES, TITRES_GROUPES } from './champs';
import { Avertissement, GroupeAdmin, GroupeParametre, ParametreAdmin } from './parametres.models';
import { ParametresService } from './parametres.service';

/** Paramètres du site (maquette « BO mobile · Paramètres »), réservé aux administrateurs. */
@Component({
  selector: 'bo-parametres',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './parametres.html',
})
export class Parametres implements OnInit {
  private readonly service = inject(ParametresService);
  private readonly injector = inject(Injector);

  readonly groupes = signal<GroupeAdmin[]>([]);
  readonly chargement = signal(true);
  readonly enCours = signal(false);
  readonly erreur = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly avertissements = signal<Avertissement[]>([]);
  /** Erreur de validation par clé de paramètre (réponse 422 de l'API). */
  readonly erreurs = signal<Record<string, string>>({});
  /** Sections repliées (toutes ouvertes au départ). */
  readonly repliees = signal<ReadonlySet<GroupeParametre>>(new Set());

  /** Téléversement du logo en cours, et son erreur propre (le logo a sa route, hors du bouton « Enregistrer »). */
  readonly envoiLogo = signal(false);
  readonly erreurLogo = signal<string | null>(null);

  readonly formulaire = new FormGroup<Record<string, FormControl<string>>>({});
  /** Dernières valeurs connues du serveur : sert à n'envoyer que ce qui a changé. */
  private originaux: Record<string, string> = {};

  readonly champsACompleter = this.service.champsACompleter;
  readonly texteBadge = computed(() => {
    const n = this.champsACompleter();
    return n === null || n === 0
      ? null
      : n === 1
        ? '1 champ à compléter'
        : `${n} champs à compléter`;
  });

  async ngOnInit(): Promise<void> {
    try {
      const parametres = await this.service.lire();
      this.afficher(parametres.groupes);
    } catch (erreur) {
      this.erreur.set(messageErreur(erreur));
    } finally {
      this.chargement.set(false);
    }
  }

  titre(groupe: GroupeParametre): string {
    return TITRES_GROUPES[groupe];
  }

  texte(cle: string): LibelleChamp {
    return LIBELLES[cle] ?? { libelle: cle };
  }

  /** Éléments qui décrivent un champ pour les lecteurs d'écran : erreur, aide, repère. */
  decrit(p: ParametreAdmin): string | null {
    const ids: string[] = [];
    if (this.erreurs()[p.cle]) {
      ids.push('erreur-' + p.cle);
    }
    if (this.texte(p.cle).aide) {
      ids.push('aide-' + p.cle);
    }
    if (p.aCompleter && p.repere) {
      ids.push('repere-' + p.cle);
    }
    return ids.length > 0 ? ids.join(' ') : null;
  }

  controle(cle: string): FormControl<string> {
    return this.formulaire.controls[cle];
  }

  /** Une section a un champ à compléter : la maquette la souligne et affiche « À compléter ». */
  groupeACompleter(groupe: GroupeAdmin): boolean {
    return groupe.parametres.some((p) => p.aCompleter);
  }

  typeSaisie(p: ParametreAdmin): string {
    switch (p.type) {
      case 'TELEPHONE':
        return 'tel';
      case 'EMAIL':
        return 'email';
      case 'URL':
        return 'url';
      case 'DATE':
        return 'date';
      default:
        return 'text';
    }
  }

  basculer(groupe: GroupeParametre): void {
    this.repliees.update((courant) => {
      const suivant = new Set(courant);
      if (!suivant.delete(groupe)) {
        suivant.add(groupe);
      }
      return suivant;
    });
  }

  async enregistrer(evenement: Event): Promise<void> {
    evenement.preventDefault();
    if (this.enCours()) {
      return;
    }
    this.erreur.set(null);
    this.message.set(null);
    this.avertissements.set([]);
    this.erreurs.set({});
    const modifiees = this.valeursModifiees();
    if (Object.keys(modifiees).length === 0) {
      this.message.set('Aucune modification à enregistrer.');
      return;
    }
    this.enCours.set(true);
    try {
      const resultat = await this.service.enregistrer(modifiees);
      this.groupes.update((groupes) =>
        groupes.map((g) => ({
          ...g,
          parametres: g.parametres.map(
            (p) => resultat.parametres.find((m) => m.cle === p.cle) ?? p,
          ),
        })),
      );
      for (const p of resultat.parametres) {
        this.originaux[p.cle] = p.valeur ?? '';
        this.controle(p.cle)?.setValue(this.valeurAffichee(p), { emitEvent: false });
      }
      this.avertissements.set(resultat.avertissements);
      this.message.set('Paramètres enregistrés.');
    } catch (erreur) {
      this.traiterErreur(erreur);
    } finally {
      this.enCours.set(false);
    }
  }

  /** Envoie le fichier choisi dès la sélection ; en cas de refus, le logo actuel est conservé. */
  async choisirLogo(evenement: Event): Promise<void> {
    const champ = evenement.target as HTMLInputElement;
    const fichier = champ.files?.[0];
    if (!fichier || this.envoiLogo()) {
      return;
    }
    this.erreurLogo.set(null);
    this.message.set(null);
    this.envoiLogo.set(true);
    try {
      await this.service.televerserLogo(fichier);
      // Relecture : elle donne le logo à jour et le nouveau nombre de champs à compléter.
      const parametres = await this.service.lire();
      const logo = parametres.groupes.flatMap((g) => g.parametres).find((p) => p.cle === 'logo');
      if (logo) {
        this.groupes.update((groupes) =>
          groupes.map((g) => ({
            ...g,
            parametres: g.parametres.map((p) => (p.cle === 'logo' ? logo : p)),
          })),
        );
      }
      this.message.set('Logo remplacé.');
    } catch (erreur) {
      this.erreurLogo.set(this.messageLogo(erreur));
      this.focaliser('champ-logo');
    } finally {
      champ.value = ''; // permet de rechoisir le même fichier après une erreur
      this.envoiLogo.set(false);
    }
  }

  /** Adresse du logo actuel pour l'aperçu (servi sous `/media`, comme sur le site). */
  urlLogo(p: ParametreAdmin): string | null {
    return p.valeur ? `/media/${p.valeur}` : null;
  }

  private messageLogo(erreur: unknown): string {
    if (erreur instanceof HttpErrorResponse && (erreur.status === 413 || erreur.status === 422)) {
      const probleme = erreur.error as Probleme | null;
      return probleme?.detail ?? 'Ce fichier n’est pas un logo valide.';
    }
    return messageErreur(erreur);
  }

  private afficher(groupes: GroupeAdmin[]): void {
    const ordonnes = [...groupes].sort(
      (a, b) => ORDRE_GROUPES.indexOf(a.groupe) - ORDRE_GROUPES.indexOf(b.groupe),
    );
    this.groupes.set(ordonnes);
    this.originaux = {};
    for (const groupe of ordonnes) {
      for (const p of groupe.parametres) {
        if (p.type === 'IMAGE') {
          continue;
        }
        this.originaux[p.cle] = p.valeur ?? '';
        const controle = new FormControl(this.valeurAffichee(p), { nonNullable: true });
        // L'erreur d'un champ disparaît dès qu'on le corrige (sinon aria-invalid resterait jusqu'au prochain envoi).
        controle.valueChanges.subscribe(() => {
          if (this.erreurs()[p.cle]) {
            this.erreurs.update(({ [p.cle]: _retiree, ...reste }) => reste);
          }
        });
        this.formulaire.addControl(p.cle, controle);
      }
    }
  }

  /** Un repère `[…]` enregistré est montré tel quel : l'administrateur voit ce qui reste à remplacer. */
  private valeurAffichee(p: ParametreAdmin): string {
    return p.valeur ?? '';
  }

  private valeursModifiees(): Record<string, string> {
    const modifiees: Record<string, string> = {};
    for (const [cle, controle] of Object.entries(this.formulaire.controls)) {
      const saisie = controle.value.trim();
      if (saisie !== this.originaux[cle].trim()) {
        modifiees[cle] = saisie;
      }
    }
    return modifiees;
  }

  private traiterErreur(erreur: unknown): void {
    if (erreur instanceof HttpErrorResponse && erreur.status === 422) {
      const probleme = erreur.error as Probleme | null;
      const parCle: Record<string, string> = {};
      for (const e of probleme?.erreurs ?? []) {
        parCle[e.champ] ??= e.message;
      }
      this.erreurs.set(parCle);
      this.erreur.set('Rien n’a été enregistré : corrigez les champs signalés.');
      const premier = this.groupes()
        .flatMap((g) => g.parametres)
        .find((p) => parCle[p.cle]);
      // Une section repliée ne contient pas ses champs dans la page : on la déplie avant de chercher le focus.
      const groupesEnErreur = this.groupes()
        .filter((g) => g.parametres.some((p) => parCle[p.cle]))
        .map((g) => g.groupe);
      this.repliees.update(
        (courant) => new Set([...courant].filter((g) => !groupesEnErreur.includes(g))),
      );
      if (premier) {
        this.focaliser('champ-' + premier.cle); // le premier champ en erreur, dans l'ordre de l'écran
      }
      return;
    }
    this.erreur.set(messageErreur(erreur));
  }

  private focaliser(id: string): void {
    afterNextRender(() => document.getElementById(id)?.focus(), { injector: this.injector });
  }
}
