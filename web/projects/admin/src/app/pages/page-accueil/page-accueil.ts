import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  OnInit,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Media, MediaPicker, MediaService } from 'ui';
import { messageErreur } from '../../auth/erreurs';
import {
  AccrocheAdmin,
  Avertissement,
  CHAMPS_ACCROCHE,
  ChampAccroche,
  ContenuAccroche,
  LIMITES,
  LangueAccroche,
  StatutAccroche,
  TexteBilingue,
} from './accroche.models';
import { AccrocheService, Conflit, conflitDe, erreursChamps } from './accroche.service';
import { brouillonLocal } from './brouillon-local';
import { ChampCompteur } from './champ-compteur';

/** Présentation d'un champ de texte de l'accroche (maquettes « BO · Page d'accueil »). */
interface Presentation {
  champ: ChampAccroche;
  libelle: string;
  multiligne: boolean;
  lignes: number;
  aide: string | null;
}

const PRESENTATIONS: readonly Presentation[] = [
  { champ: 'titre', libelle: 'Titre', multiligne: true, lignes: 2, aide: null },
  {
    champ: 'motValeur',
    libelle: 'Mot mis en valeur (en or)',
    multiligne: false,
    lignes: 1,
    aide: 'Doit apparaître tel quel dans le titre.',
  },
  { champ: 'intro', libelle: 'Texte d’introduction', multiligne: true, lignes: 4, aide: null },
  { champ: 'bouton1', libelle: 'Bouton principal', multiligne: false, lignes: 1, aide: null },
  { champ: 'bouton2', libelle: 'Bouton secondaire', multiligne: false, lignes: 1, aide: null },
];

const LANGUES: readonly LangueAccroche[] = ['fr', 'ar'];

/** Pastille d'état de l'en-tête (maquette « BO · Page d'accueil » : « Publié » en vert). */
const STATUTS: Record<StatutAccroche, { libelle: string; classe: string }> = {
  BROUILLON: { libelle: 'Brouillon', classe: 'bg-bord text-gris' },
  PUBLIE: { libelle: 'Publié', classe: 'bg-ok-fond text-ok' },
  PUBLIE_MODIFIE: { libelle: 'Modifications non publiées', classe: 'bg-alerte-fond text-alerte' },
};

const FORMAT_DATE = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'long',
  timeStyle: 'short',
  timeZone: 'Africa/Nouakchott',
});

type ControlesLangue = Record<LangueAccroche, FormControl<string>>;

/** Blancs réduits, NFC, espaces de bord retirés ; vide → `null` (même nettoyage que l'API, pour comparer). */
function nettoyer(texte: string | null | undefined): string | null {
  const propre = (texte ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
  return propre === '' ? null : propre;
}

/**
 * Écran « Page d'accueil » du backoffice (maquettes `BO-Mobile-Page` et `BO-PC-Page`) : formulaire FR / AR de
 * l'accroche, cycle Enregistrer / Aperçu / Publier. Réservé aux administrateurs ; l'API reste l'autorité.
 */
@Component({
  selector: 'bo-page-accueil',
  imports: [ReactiveFormsModule, RouterLink, ChampCompteur, MediaPicker],
  templateUrl: './page-accueil.html',
})
export class PageAccueil implements OnInit {
  private readonly service = inject(AccrocheService);
  private readonly medias = inject(MediaService);
  private readonly injector = inject(Injector);
  private declencheur: HTMLElement | null = null;
  /** Sous 1024 px les deux langues sont des onglets ; au-delà, deux colonnes (le rôle ARIA suit l'affichage). */
  readonly enOnglets = signal(true);

  protected readonly presentations = PRESENTATIONS;
  protected readonly langues = LANGUES;
  protected readonly limites = LIMITES;

  readonly accroche = signal<AccrocheAdmin | null>(null);
  readonly chargement = signal(true);
  readonly enCours = signal(false);
  readonly erreur = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly avertissements = signal<Avertissement[]>([]);
  readonly conflit = signal<Conflit | null>(null);
  /** Avertissement affiché quand la saisie restaurée date d'avant une modification faite par quelqu'un d'autre. */
  readonly restauration = signal<string | null>(null);
  /** Erreur de validation par champ (`titre.fr`, `motValeur.ar`, `photoId`…) : réponse 422 de l'API. */
  readonly erreurs = signal<Record<string, string>>({});
  /** Langue de l'onglet actif (mobile) ou de la colonne qui a le focus (PC) : sert à l'aperçu. */
  readonly langueActive = signal<LangueAccroche>('fr');
  /** Confirmation avant de publier avec des champs arabes vides (US4-5) : élément `<dialog>` natif. */
  private readonly confirmation = viewChild<ElementRef<HTMLDialogElement>>('confirmation');
  readonly confirmationOuverte = signal(false);
  /** Le sélecteur de photo : on attend ses enregistrements en cours avant d'enregistrer, de prévisualiser ou de publier. */
  private readonly selecteur = viewChild(MediaPicker);
  /** Photo choisie ; elle n'est pas dans le formulaire texte mais fait partie de la saisie. */
  readonly photoId = signal<string | null>(null);
  /** Média de la photo choisie (pour le sélecteur) ; `null` tant qu'aucune photo n'est choisie ou chargée. */
  readonly media = signal<Media | null>(null);
  /**
   * Vrai quand la photo choisie est aussi celle de la version publiée : sa description et son recadrage, qui
   * appartiennent au média, s'appliquent alors au site sans publication (FR-018, R-15).
   */
  protected readonly photoEnLigne = computed(
    () => this.photoId() !== null && this.photoId() === this.accroche()?.photoPublieeId,
  );

  readonly formulaire = new FormGroup<Record<ChampAccroche, FormGroup<ControlesLangue>>>(
    Object.fromEntries(
      CHAMPS_ACCROCHE.map((champ) => [
        champ,
        new FormGroup<ControlesLangue>({
          fr: new FormControl('', { nonNullable: true }),
          ar: new FormControl('', { nonNullable: true }),
        }),
      ]),
    ) as Record<ChampAccroche, FormGroup<ControlesLangue>>,
  );

  protected readonly statut = computed(() => {
    const a = this.accroche();
    return a ? STATUTS[a.statut] : null;
  });

  /** « Modifié par Aïssata le 9 octobre 2026 à 02:03 » ; `null` tant que rien n'a été enregistré. */
  protected readonly ligneModification = computed(() => {
    const a = this.accroche();
    if (!a?.modifieLe) {
      return null;
    }
    const quand = FORMAT_DATE.format(new Date(a.modifieLe));
    return a.modifiePar ? `Modifié par ${a.modifiePar} le ${quand}` : `Modifié le ${quand}`;
  });

  /** Jamais publiée : le site affiche encore des repères à la place de l'accroche (principe V). */
  protected readonly jamaisPubliee = computed(() => {
    const a = this.accroche();
    return a !== null && a.publieLe === null;
  });

  /** Complétude de l'arabe : « AR complet », ou « AR incomplet · 3 / 4 champs » ; rien s'il n'y a pas de français. */
  protected readonly completudeArabe = computed(() => {
    const c = this.accroche()?.completudeAr;
    if (!c || c.total === 0) {
      return null;
    }
    return c.remplis === c.total
      ? { libelle: 'AR complet', classe: 'bg-ok-fond text-ok' }
      : {
          libelle: `AR incomplet · ${c.remplis} / ${c.total} champs`,
          classe: 'bg-alerte-fond text-alerte',
        };
  });

  /** Libellés des champs arabes vides, pour la confirmation. */
  protected readonly champsArVides = computed(() =>
    (this.accroche()?.champsArVides ?? []).map(
      (champ) => PRESENTATIONS.find((p) => p.champ === champ)?.libelle ?? champ,
    ),
  );

  protected readonly peutAgir = computed(() => !this.chargement() && !this.enCours());

  protected controle(champ: ChampAccroche, langue: LangueAccroche): FormControl<string> {
    return this.formulaire.controls[champ].controls[langue];
  }

  protected identifiant(champ: ChampAccroche, langue: LangueAccroche): string {
    return `champ-${champ}-${langue}`;
  }

  protected erreurDe(champ: ChampAccroche, langue: LangueAccroche): string | null {
    return this.erreurs()[`${champ}.${langue}`] ?? null;
  }

  constructor() {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const requete = window.matchMedia('(max-width: 1023.98px)');
      const suivre = (e: { matches: boolean }) => this.enOnglets.set(e.matches);
      suivre(requete);
      requete.addEventListener('change', suivre);
      inject(DestroyRef).onDestroy(() => requete.removeEventListener('change', suivre));
    }
  }

  async ngOnInit(): Promise<void> {
    this.formulaire.valueChanges.subscribe(() => this.garderBrouillonLocal());
    await this.charger();
  }

  /** Lit la version serveur ; restaure la saisie gardée dans le navigateur si elle existe (R-13). */
  protected async charger(): Promise<void> {
    this.chargement.set(true);
    this.erreur.set(null);
    try {
      const accroche = await this.service.lire();
      this.accroche.set(accroche);
      const local = brouillonLocal.lire();
      if (
        local &&
        JSON.stringify(this.normalise(local.saisie)) !==
          JSON.stringify(this.normalise(accroche.travail))
      ) {
        this.appliquer(local.saisie);
        this.restauration.set(
          local.version === accroche.version
            ? 'Votre saisie non enregistrée a été restaurée.'
            : 'Votre saisie non enregistrée a été restaurée, mais l’accroche a été modifiée' +
                (accroche.modifiePar ? ` par ${accroche.modifiePar}` : '') +
                ' depuis. Vérifiez les champs avant d’enregistrer.',
        );
      } else {
        brouillonLocal.effacer();
        this.restauration.set(null);
        this.appliquer(accroche.travail);
      }
    } catch (e) {
      this.erreur.set(messageErreur(e));
    } finally {
      this.chargement.set(false);
    }
  }

  protected async recharger(): Promise<void> {
    this.conflit.set(null);
    await this.charger();
  }

  /** Onglets de langue au clavier (motif WAI-ARIA) : flèches, Début et Fin déplacent la sélection et le focus. */
  protected toucheOnglet(evenement: KeyboardEvent): void {
    const courant = LANGUES.indexOf(this.langueActive());
    const cible = {
      ArrowRight: (courant + 1) % LANGUES.length,
      ArrowLeft: (courant + LANGUES.length - 1) % LANGUES.length,
      Home: 0,
      End: LANGUES.length - 1,
    }[evenement.key];
    if (cible === undefined) {
      return;
    }
    evenement.preventDefault();
    const langue = LANGUES[cible];
    this.choisirLangue(langue);
    afterNextRender(() => document.getElementById(`onglet-${langue}`)?.focus(), {
      injector: this.injector,
    });
  }

  protected choisirLangue(langue: LangueAccroche): void {
    this.langueActive.set(langue);
  }

  /** Le sélecteur a envoyé ou modifié une photo : le choix de la photo fait partie de la saisie (non enregistrée). */
  protected choisirPhoto(media: Media | null): void {
    this.media.set(media);
    this.photoId.set(media?.id ?? null);
    this.garderBrouillonLocal();
  }

  /** Bouton « Enregistrer » : sauvegarde la version de travail, le site ne change pas. */
  protected async enregistrer(evenement?: Event): Promise<void> {
    evenement?.preventDefault();
    if (this.enCours()) {
      return;
    }
    this.enCours.set(true);
    try {
      await this.selecteur()?.terminer();
      if (await this.sauvegarder()) {
        this.message.set('Version de travail enregistrée. Le site n’a pas changé.');
      }
    } finally {
      this.enCours.set(false);
    }
  }

  /** Bouton « Aperçu » : enregistre d'abord un formulaire modifié, puis ouvre la vraie page du site (R-04). */
  protected async apercu(): Promise<void> {
    if (this.enCours()) {
      return;
    }
    this.enCours.set(true);
    // Ouverte tout de suite, dans le geste de l'utilisateur : les navigateurs bloquent sinon la fenêtre.
    const fenetre = window.open('', '_blank');
    try {
      await this.selecteur()?.terminer();
      if (!(await this.enregistrerSiModifie())) {
        fenetre?.close();
        return;
      }
      const lien = await this.service.lienApercu(this.langueActive());
      if (fenetre) {
        fenetre.opener = null;
        fenetre.location.href = lien.url;
      } else {
        this.message.set(`Votre navigateur a bloqué l’aperçu. Ouvrez : ${lien.url}`);
      }
    } catch (e) {
      fenetre?.close();
      this.erreur.set(messageErreur(e));
    } finally {
      this.enCours.set(false);
    }
  }

  /** Bouton « Publier » : enregistre d'abord un formulaire modifié, puis remplace la version en ligne. */
  protected async publier(): Promise<void> {
    if (this.enCours()) {
      return;
    }
    this.enCours.set(true);
    try {
      // Une description tout juste saisie doit être enregistrée avant la demande de publication, sinon l'API la
      // refuserait (« Description arabe manquante ») alors que l'administrateur vient de la taper.
      await this.selecteur()?.terminer();
      if (!(await this.enregistrerSiModifie())) {
        return;
      }
      // On ne demande confirmation que si la publication a une chance d'aboutir : sinon l'API répond tout de suite par
      // la liste de ce qui manque (français, photo), plus utile qu'un avertissement sur l'arabe.
      if ((this.accroche()?.champsArVides.length ?? 0) > 0 && this.publiable()) {
        this.ouvrirConfirmation(); // arabe incomplet : on demande avant de publier (US4-5)
        return;
      }
      await this.executerPublication();
    } finally {
      this.enCours.set(false);
    }
  }

  /** Les champs français et la photo requis pour publier (FR-017) sont renseignés dans la version enregistrée. */
  private publiable(): boolean {
    const t = this.accroche()?.travail;
    return (
      !!t && !!t.titre.fr && !!t.intro.fr && !!t.bouton1.fr && !!t.bouton2.fr && t.photoId !== null
    );
  }

  /** « Publier quand même » : l'administrateur a vu la liste des champs arabes vides. */
  protected async publierQuandMeme(): Promise<void> {
    if (this.enCours()) {
      return;
    }
    this.fermerConfirmation();
    this.enCours.set(true);
    try {
      await this.executerPublication();
    } finally {
      this.enCours.set(false);
    }
  }

  /** « Compléter l'arabe » : ferme la confirmation et place le focus sur le premier champ arabe vide. */
  protected completerArabe(): void {
    this.fermerConfirmation();
    const premier = this.accroche()?.champsArVides[0];
    this.langueActive.set('ar');
    if (premier) {
      afterNextRender(() => document.getElementById(this.identifiant(premier, 'ar'))?.focus(), {
        injector: this.injector,
      });
    }
  }

  /** Échap ou fermeture native : la confirmation n'est plus ouverte, le focus revient au bouton « Publier ». */
  protected confirmationFermee(): void {
    if (this.confirmationOuverte()) {
      this.confirmationOuverte.set(false);
      // Le dialogue est réellement fermé (événement « close ») : le focus peut revenir à ce qui l'a ouvert.
      const cible = this.declencheur ?? document.getElementById('bouton-publier');
      afterNextRender(() => cible?.focus(), { injector: this.injector });
    }
  }

  private ouvrirConfirmation(): void {
    // Safari ne donne pas le focus à un bouton cliqué : on retombe alors sur « Publier ».
    const actif = document.activeElement;
    this.declencheur = actif instanceof HTMLElement && actif !== document.body ? actif : null;
    this.confirmationOuverte.set(true);
    afterNextRender(
      () => {
        const dialogue = this.confirmation()?.nativeElement;
        if (dialogue && !dialogue.open) {
          typeof dialogue.showModal === 'function'
            ? dialogue.showModal()
            : dialogue.setAttribute('open', '');
        }
        document.getElementById('bouton-publier-quand-meme')?.focus();
      },
      { injector: this.injector },
    );
  }

  private fermerConfirmation(): void {
    this.confirmationOuverte.set(false);
    const dialogue = this.confirmation()?.nativeElement;
    if (dialogue?.open) {
      typeof dialogue.close === 'function' ? dialogue.close() : dialogue.removeAttribute('open');
    }
  }

  private async executerPublication(): Promise<void> {
    this.message.set(null);
    this.erreur.set(null);
    this.erreurs.set({});
    try {
      const resultat = await this.service.publier(this.accroche()!.version);
      this.accroche.set(resultat.accroche);
      this.appliquer(resultat.accroche.travail);
      this.avertissements.set(resultat.avertissements);
      brouillonLocal.effacer();
      this.restauration.set(null);
      this.message.set('Accroche publiée. Le site l’affiche dans la minute.');
    } catch (e) {
      this.traiterErreur(e, 'publication');
    }
  }

  /** Enregistre si la saisie diffère de la version serveur ; renvoie faux si l'enregistrement est refusé. */
  private async enregistrerSiModifie(): Promise<boolean> {
    return this.estModifie() ? this.sauvegarder() : true;
  }

  private async sauvegarder(): Promise<boolean> {
    this.message.set(null);
    this.erreur.set(null);
    this.erreurs.set({});
    this.conflit.set(null);
    this.avertissements.set([]);
    try {
      const accroche = await this.service.enregistrer({
        version: this.accroche()!.version,
        ...this.contenuSaisi(),
      });
      this.accroche.set(accroche);
      this.appliquer(accroche.travail);
      brouillonLocal.effacer();
      this.restauration.set(null);
      return true;
    } catch (e) {
      this.traiterErreur(e);
      return false;
    }
  }

  private traiterErreur(
    e: unknown,
    action: 'enregistrement' | 'publication' = 'enregistrement',
  ): void {
    const conflit = conflitDe(e);
    if (conflit) {
      this.conflit.set(conflit);
      return;
    }
    const champs = erreursChamps(e);
    if (Object.keys(champs).length > 0) {
      this.erreurs.set(champs);
      this.erreur.set(
        action === 'publication'
          ? 'La publication est refusée : complétez les champs indiqués. Votre saisie est enregistrée.'
          : 'Certains champs sont invalides ; rien n’a été enregistré.',
      );
      this.focaliserPremiereErreur(champs);
      return;
    }
    this.erreur.set(messageErreur(e));
  }

  /** Place le focus sur le premier champ en erreur, en ouvrant au besoin l'onglet de sa langue. */
  private focaliserPremiereErreur(champs: Record<string, string>): void {
    for (const presentation of PRESENTATIONS) {
      for (const langue of LANGUES) {
        if (champs[`${presentation.champ}.${langue}`]) {
          this.langueActive.set(langue);
          afterNextRender(
            () => document.getElementById(this.identifiant(presentation.champ, langue))?.focus(),
            { injector: this.injector },
          );
          return;
        }
      }
    }
  }

  /** Vrai si la saisie diffère de la version de travail connue du serveur. */
  protected estModifie(): boolean {
    const serveur = this.accroche();
    return (
      !serveur ||
      JSON.stringify(this.normalise(this.contenuSaisi())) !==
        JSON.stringify(this.normalise(serveur.travail))
    );
  }

  /** Contenu du formulaire tel que l'API l'attend (un texte vide est envoyé vide, l'API le range en `null`). */
  protected contenuSaisi(): ContenuAccroche {
    const texte = (champ: ChampAccroche): TexteBilingue => ({
      fr: this.controle(champ, 'fr').value,
      ar: this.controle(champ, 'ar').value,
    });
    return {
      titre: texte('titre'),
      motValeur: texte('motValeur'),
      intro: texte('intro'),
      bouton1: texte('bouton1'),
      bouton2: texte('bouton2'),
      photoId: this.photoId(),
    };
  }

  private normalise(contenu: ContenuAccroche): unknown {
    const n = (t: TexteBilingue) => ({ fr: nettoyer(t.fr), ar: nettoyer(t.ar) });
    return {
      titre: n(contenu.titre),
      motValeur: n(contenu.motValeur),
      intro: n(contenu.intro),
      bouton1: n(contenu.bouton1),
      bouton2: n(contenu.bouton2),
      photoId: contenu.photoId ?? null,
    };
  }

  private appliquer(contenu: ContenuAccroche): void {
    for (const champ of CHAMPS_ACCROCHE) {
      for (const langue of LANGUES) {
        this.controle(champ, langue).setValue(contenu[champ][langue] ?? '', { emitEvent: false });
      }
    }
    this.photoId.set(contenu.photoId ?? null);
    void this.chargerPhoto(contenu.photoId ?? null);
  }

  /** Charge le média de la photo pour le sélecteur ; une erreur laisse simplement le sélecteur vide. */
  private async chargerPhoto(photoId: string | null): Promise<void> {
    if (photoId === null) {
      this.media.set(null);
      return;
    }
    if (this.media()?.id === photoId) {
      return;
    }
    try {
      const media = await this.medias.lire(photoId);
      if (this.photoId() === photoId) {
        this.media.set(media);
      }
    } catch {
      this.media.set(null);
    }
  }

  /** Garde la saisie en cours dans le navigateur, ou l'efface quand elle redevient identique à la version serveur. */
  private garderBrouillonLocal(): void {
    const serveur = this.accroche();
    if (!serveur || this.chargement()) {
      return;
    }
    if (this.estModifie()) {
      brouillonLocal.sauvegarder({ version: serveur.version, saisie: this.contenuSaisi() });
    } else {
      brouillonLocal.effacer();
    }
  }
}
