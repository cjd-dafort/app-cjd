import {
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  linkedSignal,
  model,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import {
  Emplacement,
  Media,
  ModificationMedia,
  POIDS_MAX_OCTETS,
  Recadrage,
  UsageMedia,
} from '../media.models';
import { MediaRecadrage } from '../media-recadrage/media-recadrage';
import { MediaService, estPanneReseau, messageErreur, problemeDe } from '../media.service';
import { convertirHeic, estHeic } from './conversion-heic';

type Etat = 'repos' | 'envoi' | 'erreur';

let compteur = 0;

/**
 * Sélecteur de photo du backoffice (maquette « BO · Action », bloc « Photo ») : choix du fichier, conversion des
 * photos HEIC, envoi avec progression, aperçu, « Réessayer » après une coupure. Il ne touche jamais au formulaire qui
 * l'héberge : seule la valeur {@link media} change.
 */
@Component({
  selector: 'cjd-media-picker',
  imports: [MediaRecadrage],
  templateUrl: './media-picker.html',
})
export class MediaPicker {
  private readonly service = inject(MediaService);
  private readonly destruction = inject(DestroyRef);

  readonly emplacement = input.required<Emplacement>();
  /** Média choisi (liaison à double sens) ; `null` tant qu'aucune photo n'est envoyée. */
  readonly media = model<Media | null>(null);
  readonly libelle = input('Photo');
  readonly idBase = input(`media-${++compteur}`);

  protected readonly etat = signal<Etat>('repos');
  protected readonly progression = signal(0);
  protected readonly erreur = signal<string | null>(null);
  protected readonly peutReessayer = signal(false);

  /**
   * Descriptions saisies (texte alternatif, FR / AR). Elles reprennent la valeur du média **seulement quand la photo
   * change** (autre identifiant), jamais quand la même photo est mise à jour : sinon la réponse de l'enregistrement
   * d'un champ effacerait ce qu'on est en train de taper dans l'autre (SPEC 004, T058).
   */
  private readonly idMedia = computed(() => this.media()?.id);
  protected readonly altFr = linkedSignal({
    source: this.idMedia, // un `computed` compare ses valeurs : une même photo mise à jour ne réinitialise rien
    computation: () => untracked(() => this.media()?.altFr ?? ''),
  });
  protected readonly altAr = linkedSignal({
    source: this.idMedia,
    computation: () => untracked(() => this.media()?.altAr ?? ''),
  });
  protected readonly longueurMax = 300;
  protected readonly recadrageOuvert = signal(false);
  protected readonly confirmerSuppression = signal(false);
  protected readonly suppressionEnCours = signal(false);
  protected readonly erreurSuppression = signal<string | null>(null);
  protected readonly usagesBloquants = signal<UsageMedia[]>([]);
  /** Un logo vectoriel (SVG) ne se recadre pas. */
  protected readonly estSvg = computed(() => this.media()?.typeMime?.endsWith('svg+xml') ?? false);
  protected readonly enregistrementRecadrage = signal(false);
  protected readonly enregistrementDescription = signal(false);
  protected readonly erreurDescription = signal<string | null>(null);
  protected readonly descriptionFrManquante = computed(
    () => this.media() !== null && this.altFr().trim() === '',
  );

  /** Fichier prêt à partir : gardé en mémoire pour « Réessayer » sans que l'utilisateur le rechoisisse. */
  private enAttente: { blob: Blob; nom: string } | null = null;
  private envoiEnCours: Subscription | null = null;

  /** Le SVG n'est accepté que pour le logo du club et les logos de partenaires (FR-008). */
  private readonly accepteSvg = computed(
    () => this.emplacement() === 'LOGO_CLUB' || this.emplacement() === 'LOGO_PARTENAIRE',
  );
  protected readonly accept = computed(
    () => 'image/jpeg,image/png,image/webp' + (this.accepteSvg() ? ',image/svg+xml' : ''),
  );
  protected readonly aideFormats = computed(() =>
    this.accepteSvg()
      ? 'JPEG, PNG, WebP ou SVG, 15 Mo au plus.'
      : 'JPEG, PNG ou WebP, 15 Mo au plus.',
  );
  protected readonly classeRatio = computed(() =>
    this.media()?.ratio === '1:1' || this.ratioEmplacement() === '1:1'
      ? 'aspect-square'
      : 'aspect-3/2',
  );
  /** Poids de la version que charge un téléphone (WebP, 960 px au plus), pour la légende. */
  protected readonly poidsMobile = computed(() => {
    const variantes = (this.media()?.variantes ?? []).filter(
      (v) => v.format === 'webp' && v.largeur <= 960,
    );
    const choisie = variantes.sort((a, b) => b.largeur - a.largeur)[0];
    return choisie ? Math.max(1, Math.round(choisie.poids / 1024)) : null;
  });

  constructor() {
    this.destruction.onDestroy(() => this.envoiEnCours?.unsubscribe());
  }

  /** Supprime la photo (après confirmation) ; 409 : elle est encore utilisée, on dit par quoi et on la garde. */
  protected async supprimer(): Promise<void> {
    const media = this.media();
    if (!media) {
      return;
    }
    this.suppressionEnCours.set(true);
    this.erreurSuppression.set(null);
    this.usagesBloquants.set([]);
    try {
      await this.service.supprimer(media.id);
      this.media.set(null);
      this.confirmerSuppression.set(false);
    } catch (e) {
      const probleme = problemeDe(e);
      this.usagesBloquants.set(probleme?.usages ?? []);
      this.erreurSuppression.set(messageErreur(e));
      this.confirmerSuppression.set(false);
    } finally {
      this.suppressionEnCours.set(false);
    }
  }

  /**
   * Termine ce qui est en cours : enregistre une description tapée mais pas encore validée (le focus n'a pas quitté le
   * champ) et attend les enregistrements en vol. Le formulaire parent l'attend avant de publier ou de prévisualiser,
   * sinon une description tout juste saisie pourrait arriver après la demande de publication.
   */
  async terminer(): Promise<void> {
    await this.enregistrerDescription('altFr');
    await this.enregistrerDescription('altAr');
    await this.file;
  }

  /**
   * File d'attente des enregistrements du média (descriptions, recadrage) : ils partent un par un, chacun avec la
   * version rendue par le précédent. En parallèle, le second partirait avec une version périmée et serait refusé (409).
   */
  private file: Promise<void> = Promise.resolve();
  private enregistrementsEnVol = 0;

  private enfiler(travail: () => Promise<void>): Promise<void> {
    // File vide : on démarre tout de suite (la requête part dans le geste de l'utilisateur) ; sinon on attend son tour.
    const lancement = this.enregistrementsEnVol === 0 ? travail() : this.file.then(travail);
    this.enregistrementsEnVol++;
    const suite = lancement.finally(() => this.enregistrementsEnVol--);
    this.file = suite.catch(() => undefined);
    return suite;
  }

  /** Enregistre le recadrage choisi (ou `null` : retour au recadrage automatique) avec la version du média. */
  protected enregistrerRecadrage(zone: Recadrage | null): Promise<void> {
    return this.enfiler(() => this.enregistrerRecadrageMaintenant(zone));
  }

  private async enregistrerRecadrageMaintenant(zone: Recadrage | null): Promise<void> {
    const media = this.media();
    if (!media) {
      return;
    }
    this.enregistrementRecadrage.set(true);
    this.erreurDescription.set(null);
    try {
      this.media.set(
        await this.service.modifier(media.id, { version: media.version, recadrage: zone }),
      );
      this.recadrageOuvert.set(false);
    } catch (e) {
      this.recadrageOuvert.set(false);
      this.erreurDescription.set(messageErreur(e));
    } finally {
      this.enregistrementRecadrage.set(false);
    }
  }

  /**
   * Enregistre une description à la sortie du champ, avec la version du média (verrou optimiste). Ne touche jamais au
   * formulaire parent ; en cas de refus, la saisie reste dans le champ et l'erreur s'affiche dessous.
   */
  protected enregistrerDescription(champ: 'altFr' | 'altAr'): Promise<void> {
    return this.enfiler(() => this.enregistrerDescriptionMaintenant(champ));
  }

  private async enregistrerDescriptionMaintenant(champ: 'altFr' | 'altAr'): Promise<void> {
    const media = this.media(); // lue au moment de l'envoi : la version est celle du dernier enregistrement
    if (!media) {
      return;
    }
    const saisie = (champ === 'altFr' ? this.altFr() : this.altAr()).trim();
    const actuelle = (champ === 'altFr' ? media.altFr : media.altAr) ?? '';
    if (saisie === actuelle) {
      return;
    }
    const modification: ModificationMedia = { version: media.version };
    modification[champ] = saisie === '' ? null : saisie;
    this.enregistrementDescription.set(true);
    this.erreurDescription.set(null);
    try {
      this.media.set(await this.service.modifier(media.id, modification));
    } catch (e) {
      const probleme = problemeDe(e);
      this.erreurDescription.set(
        probleme?.erreurs?.find((erreur) => erreur.champ === champ)?.message ?? messageErreur(e),
      );
    } finally {
      this.enregistrementDescription.set(false);
    }
  }

  protected saisir(champ: 'altFr' | 'altAr', evenement: Event): void {
    const texte = (evenement.target as HTMLTextAreaElement).value;
    (champ === 'altFr' ? this.altFr : this.altAr).set(texte);
  }

  private ratioEmplacement(): '3:2' | '1:1' {
    const e = this.emplacement();
    return e === 'PORTRAIT' || e === 'LOGO_CLUB' || e === 'LOGO_PARTENAIRE' ? '1:1' : '3:2';
  }

  protected async choisir(evenement: Event): Promise<void> {
    const champ = evenement.target as HTMLInputElement;
    const fichier = champ.files?.item(0) ?? null;
    champ.value = ''; // permet de rechoisir le même fichier après une erreur
    if (!fichier) {
      return;
    }
    this.erreur.set(null);
    if (fichier.size > POIDS_MAX_OCTETS) {
      this.echec('Le fichier dépasse 15 Mo', false);
      return;
    }
    const svg = fichier.type === 'image/svg+xml' || /\.svg$/i.test(fichier.name);
    if (svg && !this.accepteSvg()) {
      this.echec('Le format SVG est réservé aux logos.', false);
      return;
    }
    // Certains navigateurs (Android) ne donnent aucun type : on se fie alors à l'extension ; le serveur contrôle les octets.
    const extensionImage = fichier.type === '' && /\.(jpe?g|png|webp)$/i.test(fichier.name);
    if (!fichier.type.startsWith('image/') && !estHeic(fichier) && !svg && !extensionImage) {
      this.echec('Ce fichier n’est pas une image acceptée (JPEG, PNG, WebP).', false);
      return;
    }
    try {
      this.enAttente = estHeic(fichier)
        ? await convertirHeic(fichier)
        : { blob: fichier, nom: fichier.name };
    } catch (e) {
      this.echec((e as Error).message, false);
      return;
    }
    this.envoyer();
  }

  protected reessayer(): void {
    if (this.enAttente) {
      this.envoyer();
    }
  }

  private envoyer(): void {
    const fichier = this.enAttente;
    if (!fichier) {
      return;
    }
    this.envoiEnCours?.unsubscribe();
    this.etat.set('envoi');
    this.progression.set(0);
    this.erreur.set(null);
    this.peutReessayer.set(false);
    this.envoiEnCours = this.service
      .envoyer(fichier.blob, fichier.nom, this.emplacement())
      .pipe(takeUntilDestroyed(this.destruction))
      .subscribe({
        next: (evenement) => {
          if (evenement.type === 'progression') {
            this.progression.set(evenement.pourcent);
          } else {
            this.media.set(evenement.media);
            this.enAttente = null;
            this.etat.set('repos');
          }
        },
        error: (e: unknown) => this.echec(messageErreur(e), estPanneReseau(e)),
      });
  }

  private echec(message: string, reessayable: boolean): void {
    this.etat.set('erreur');
    this.erreur.set(message);
    this.peutReessayer.set(reessayable && this.enAttente !== null);
  }
}
