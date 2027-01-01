import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DestroyRef,
  TemplateRef,
  computed,
  inject,
  input,
  linkedSignal,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import {
  Slot,
  Media,
  ModificationMedia,
  WEIGHT_MAX_BYTES,
  Crop,
  Ratio,
  UsageMedia,
} from '../media.models';
import { CropFrame, MediaCrop } from '../media-crop/media-crop';
import { CropPreviewContext, MediaCropPage } from '../media-crop/media-crop-page';
import { MediaService, isOutageNetwork, messageError, problemDe } from '../media.service';
import { convertHeic, isHeic } from './conversion-heic';

type State = 'rest' | 'upload' | 'error';

let counter = 0;

/**
 * Sélecteur de photo du backoffice (maquette « BO · Action », bloc « Photo ») : choix du fichier, conversion des
 * photos HEIC, envoi avec progression, aperçu, « Réessayer » après une coupure. Il ne touche jamais au formulaire qui
 * l'héberge : seule la valeur {@link media} change.
 */
@Component({
  selector: 'ui-media-picker',
  imports: [NgTemplateOutlet, MediaCrop, MediaCropPage],
  templateUrl: './media-picker.html',
  // Garde de page (spec 017, R-06) : tant qu'un sélecteur est affiché, un fichier lâché à côté de la zone ne doit pas
  // faire naviguer le navigateur vers l'image. Les écouteurs de fenêtre disparaissent avec le composant.
  host: {
    '(window:dragover)': 'guardPage($event)',
    '(window:drop)': 'guardPage($event)',
  },
})
export class MediaPicker {
  private readonly service = inject(MediaService);
  private readonly destruction = inject(DestroyRef);

  readonly slot = input.required<Slot>();
  /** Média choisi (liaison à double sens) ; `null` tant qu'aucune photo n'est envoyée. */
  readonly media = model<Media | null>(null);
  readonly label = input('Photo');
  readonly idBase = input(`media-${++counter}`);
  /**
   * Photo d'action seulement (SPEC 003.1) : l'action est mise en avant ; le recadrage propose alors aussi le grand
   * format 16:9.
   */
  readonly featured = input(false);
  /**
   * `logo` (SPEC 007.2, planches `BO-*-Bureau-Partenaire`) : aperçu 120 × 80 du logo entier et « Remplacer », sans
   * description (le site prend le nom du partenaire comme texte alternatif) ni suppression du média.
   * `portrait` (SPEC 007.1, planches `BO-*-Bureau-Membre`) : même disposition, aperçu rond de 88 px, et « Retirer », qui
   * vide la valeur sans supprimer le média.
   * `controls` (SPEC 006.3, planche `BO-PC-Action`) : titre, « Recadrer », « Remplacer » et descriptions, sans vignette ;
   * l'écran projette à la place l'aperçu qui montre la photo.
   */
  readonly variant = input<'photo' | 'logo' | 'portrait' | 'controls'>('photo');
  /** Faux quand l'écran demande lui-même la description (SPEC 032, planche `BO-PC-Page`). */
  readonly descriptions = input(true);
  protected readonly withDescriptions = computed(
    () => this.descriptions() && (this.variant() === 'photo' || this.variant() === 'controls'),
  );
  protected readonly portrait = computed(() => this.variant() === 'portrait');
  /** Fil d'Ariane de la page de recadrage : l'élément en cours, pas sa liste. */
  protected readonly pageSection = computed(() => {
    const singular: Record<string, string> = { Actions: 'Action', Actualités: 'Actualité' };
    return singular[this.cropSection()] ?? this.cropSection();
  });

  /** Sur ordinateur, le recadrage est une page à côté du menu, avec les aperçus de l'écran (SPEC 032). */
  readonly cropPage = input(false);
  readonly cropMenuWidth = input(0);
  readonly cropPreview = input<TemplateRef<CropPreviewContext> | null>(null);
  /** Un recadrage vient d'être enregistré. */
  readonly cropped = output<void>();

  protected readonly state = signal<State>('rest');
  /** Un envoi est en cours : le formulaire parent attend avant d'enregistrer. */
  /** Variantes `logo`, `portrait` et `controls` : message d'erreur de l'écran, relié au bouton de choix. */
  /** Variante `controls` au téléphone : aperçu d'abord, boutons dessous (planche `BO-Mobile-Action`). */
  readonly buttonsBelow = input(false);
  /** Variante `controls` : libellé du bouton de remplacement, et sa place avant « Recadrer » (planche `BO-PC-Page`). */
  readonly chooseLabel = input('Remplacer');
  readonly chooseFirst = input(false);
  readonly errorId = input<string | null>(null);
  /** Variante `photo` : libellé du bouton de remplacement (« Changer la photo », planche `BO-Mobile-Page`). */
  readonly photoChooseLabel = input('Changer');
  /**
   * L'écran place lui-même la note, les descriptions et « Supprimer la photo » (planche `BO-Mobile-Actualite` : le titre
   * suit l'image) : il affiche {@link details} où il veut.
   */
  readonly detailsElsewhere = input(false);
  /** Descriptions sans aide ni compteur (planches de l'actualité). */
  readonly quiet = input(false);
  readonly details = viewChild<TemplateRef<unknown>>('detailsTemplate');
  readonly uploading = computed(() => this.state() === 'upload');
  protected readonly dragging = signal(false);
  protected readonly notice = signal<string | null>(null);
  protected readonly progress = signal(0);
  protected readonly error = signal<string | null>(null);
  protected readonly canRetry = signal(false);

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
  protected readonly lengthMax = 300;
  protected readonly cropOpen = signal(false);
  protected readonly confirmDeletion = signal(false);
  protected readonly deletionEnCours = signal(false);
  protected readonly errorDeletion = signal<string | null>(null);
  protected readonly usagesBlocking = signal<UsageMedia[]>([]);
  /** Un logo vectoriel (SVG) ne se recadre pas. */
  protected readonly isSvg = computed(() => this.media()?.typeMime?.endsWith('svg+xml') ?? false);
  protected readonly savingCrop = signal(false);
  protected readonly savingDescription = signal(false);
  protected readonly errorDescription = signal<string | null>(null);
  protected readonly missingFrDescription = computed(
    () => this.media() !== null && this.altFr().trim() === '',
  );

  /** Fichier prêt à partir : gardé en mémoire pour « Réessayer » sans que l'utilisateur le rechoisisse. */
  private enWait: { blob: Blob; name: string } | null = null;
  private uploadEnCours: Subscription | null = null;

  /** Le SVG n'est accepté que pour le logo du club et les logos de partenaires (FR-008). */
  private readonly acceptedSvg = computed(
    () => this.slot() === 'CLUB_LOGO' || this.slot() === 'PARTNER_LOGO',
  );
  protected readonly accept = computed(
    () => 'image/jpeg,image/png,image/webp' + (this.acceptedSvg() ? ',image/svg+xml' : ''),
  );
  protected readonly helpFormats = computed(() =>
    this.acceptedSvg()
      ? 'JPEG, PNG, WebP ou SVG, 15 Mo au plus.'
      : 'JPEG, PNG ou WebP, 15 Mo au plus.',
  );
  protected readonly classRatio = computed(
    () =>
      ({
        '1:1': 'aspect-square',
        '16:9': 'aspect-video',
        '12:7': 'aspect-[12/7]',
        '27:20': 'aspect-[27/20]',
        '4:5': 'aspect-[4/5]',
      })[this.media()?.ratio ?? this.ratioSlot()],
  );

  /** Cadrages proposés par l'écran de recadrage (SPEC 003.1) : le principal, plus le 16:9 d'une action mise en avant. */
  protected readonly cropFrames = computed<CropFrame[]>(() => {
    const media = this.media();
    if (!media) {
      return [];
    }
    const frames: CropFrame[] = [
      {
        id: 'crop',
        label: MediaPicker.frameLabel(media.slot, media.ratio),
        ratio: media.ratio,
        initial: media.crop,
      },
    ];
    if (media.featuredRatio && this.featured()) {
      frames.push({
        id: 'featuredCrop',
        label: `Mise en avant · ${media.featuredRatio}`,
        ratio: media.featuredRatio,
        initial: media.featuredCrop,
        within: 'crop',
      });
    }
    return frames;
  });
  protected readonly cropNote = computed(() =>
    this.media()?.featuredRatio && !this.featured()
      ? 'Mettez l’action en avant pour régler aussi le grand format (16:9).'
      : null,
  );

  /** Rubrique du backoffice (libellés de la navigation) pour le fil d'Ariane de l'écran de recadrage. */
  protected readonly cropSection = computed(() => {
    const sections: Record<Slot, string> = {
      HERO: 'Page d’accueil',
      NEWS: 'Actualités',
      ACTION: 'Actions',
      PORTRAIT: 'Bureau',
      CLUB_LOGO: 'Paramètres du site',
      PARTNER_LOGO: 'Partenaires',
    };
    return sections[this.media()?.slot ?? this.slot()];
  });

  /** Libellé d'un cadrage, tel que les planches le nomment. */
  private static frameLabel(slot: Slot, ratio: Ratio): string {
    const names: Record<Slot, string> = {
      HERO: 'Bannière d’accueil',
      NEWS: 'Image d’une actualité',
      ACTION: 'Carte',
      PORTRAIT: 'Portrait',
      CLUB_LOGO: 'Logo',
      PARTNER_LOGO: 'Logo',
    };
    return `${names[slot]} · ${ratio}`;
  }
  /** Poids de la version que charge un téléphone (WebP, 960 px au plus), pour la légende. */
  protected readonly weightMobile = computed(() => {
    const variants = (this.media()?.variants ?? []).filter(
      (v) => v.format === 'webp' && v.width <= 960,
    );
    const chosen = variants.sort((a, b) => b.width - a.width)[0];
    return chosen ? Math.max(1, Math.round(chosen.weight / 1024)) : null;
  });

  constructor() {
    this.destruction.onDestroy(() => this.uploadEnCours?.unsubscribe());
  }

  /** Supprime la photo (après confirmation) ; 409 : elle est encore utilisée, on dit par quoi et on la garde. */
  protected async delete(): Promise<void> {
    const media = this.media();
    if (!media) {
      return;
    }
    this.deletionEnCours.set(true);
    this.errorDeletion.set(null);
    this.usagesBlocking.set([]);
    try {
      await this.service.delete(media.id);
      this.media.set(null);
      this.confirmDeletion.set(false);
    } catch (e) {
      const problem = problemDe(e);
      this.usagesBlocking.set(problem?.usages ?? []);
      this.errorDeletion.set(messageError(e));
      this.confirmDeletion.set(false);
    } finally {
      this.deletionEnCours.set(false);
    }
  }

  /**
   * Termine ce qui est en cours : enregistre une description tapée mais pas encore validée (le focus n'a pas quitté le
   * champ) et attend les enregistrements en vol. Le formulaire parent l'attend avant de publier ou de prévisualiser,
   * sinon une description tout juste saisie pourrait arriver après la demande de publication.
   */
  async finish(): Promise<void> {
    await this.saveDescription('altFr');
    await this.saveDescription('altAr');
    await this.file;
  }

  /**
   * File d'attente des enregistrements du média (descriptions, recadrage) : ils partent un par un, chacun avec la
   * version rendue par le précédent. En parallèle, le second partirait avec une version périmée et serait refusé (409).
   */
  private file: Promise<void> = Promise.resolve();
  private savesInFlight = 0;

  private queue(working: () => Promise<void>): Promise<void> {
    // File vide : on démarre tout de suite (la requête part dans le geste de l'utilisateur) ; sinon on attend son tour.
    const launch = this.savesInFlight === 0 ? working() : this.file.then(working);
    this.savesInFlight++;
    const suite = launch.finally(() => this.savesInFlight--);
    this.file = suite.catch(() => undefined);
    return suite;
  }

  /** Enregistre le recadrage choisi (ou `null` : retour au recadrage automatique) avec la version du média. */
  protected saveCrop(zones: Record<string, Crop | null>): Promise<void> {
    return this.queue(() => this.saveCropNow(zones));
  }

  /** Envoie les cadrages réglés (le 16:9 seulement si son onglet était proposé), en une seule requête. */
  private async saveCropNow(zones: Record<string, Crop | null>): Promise<void> {
    const media = this.media();
    if (!media) {
      return;
    }
    const modification: ModificationMedia = { version: media.version, crop: zones['crop'] ?? null };
    if ('featuredCrop' in zones) {
      modification.featuredCrop = zones['featuredCrop'];
    }
    this.savingCrop.set(true);
    this.errorDescription.set(null);
    try {
      this.media.set(await this.service.modify(media.id, modification));
      this.cropped.emit();
    } catch (e) {
      this.errorDescription.set(messageError(e));
    } finally {
      // Le bouton « Recadrer » est réactivé avant la fermeture : le piège de focus peut lui rendre le focus.
      this.savingCrop.set(false);
      this.cropOpen.set(false);
    }
  }

  /**
   * Enregistre une description à la sortie du champ, avec la version du média (verrou optimiste). Ne touche jamais au
   * formulaire parent ; en cas de refus, la saisie reste dans le champ et l'erreur s'affiche dessous.
   */
  protected saveDescription(field: 'altFr' | 'altAr'): Promise<void> {
    return this.queue(() => this.saveDescriptionNow(field));
  }

  private async saveDescriptionNow(field: 'altFr' | 'altAr'): Promise<void> {
    const media = this.media(); // lue au moment de l'envoi : la version est celle du dernier enregistrement
    if (!media) {
      return;
    }
    const input = (field === 'altFr' ? this.altFr() : this.altAr()).trim();
    const current = (field === 'altFr' ? media.altFr : media.altAr) ?? '';
    if (input === current) {
      return;
    }
    const modification: ModificationMedia = { version: media.version };
    modification[field] = input === '' ? null : input;
    this.savingDescription.set(true);
    this.errorDescription.set(null);
    try {
      this.media.set(await this.service.modify(media.id, modification));
    } catch (e) {
      const problem = problemDe(e);
      this.errorDescription.set(
        problem?.errors?.find((error) => error.field === field)?.message ?? messageError(e),
      );
    } finally {
      this.savingDescription.set(false);
    }
  }

  protected enter(field: 'altFr' | 'altAr', event: Event): void {
    const text = (event.target as HTMLTextAreaElement).value;
    (field === 'altFr' ? this.altFr : this.altAr).set(text);
  }

  /** Format de l'emplacement avant tout envoi (même table que `Slot` côté API, SPEC 003.1). */
  private ratioSlot(): Ratio {
    const e = this.slot();
    if (e === 'HERO') {
      return '27:20';
    }
    return e === 'PORTRAIT' || e === 'CLUB_LOGO' || e === 'PARTNER_LOGO' ? '1:1' : '12:7';
  }

  /** « Remplacer » depuis la page de recadrage : même envoi que le bouton de choix. */
  protected async replaceWith(file: File): Promise<void> {
    this.notice.set(null);
    await this.handle(file);
  }

  protected async choose(event: Event): Promise<void> {
    const field = event.target as HTMLInputElement;
    const file = field.files?.item(0) ?? null;
    field.value = ''; // permet de rechoisir le même fichier après une erreur
    this.notice.set(null);
    await this.handle(file);
  }

  /** Les glissements de fichiers seulement : le texte ou un lien déposé garde le comportement du navigateur. */
  private static hasFiles(event: DragEvent): boolean {
    return event.dataTransfer?.types?.includes('Files') ?? false;
  }

  protected guardPage(event: DragEvent): void {
    if (MediaPicker.hasFiles(event)) {
      event.preventDefault();
    }
  }

  protected dragOver(event: DragEvent): void {
    if (!MediaPicker.hasFiles(event)) {
      return;
    }
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = this.state() === 'upload' ? 'none' : 'copy';
    }
    this.dragging.set(this.state() !== 'upload');
  }

  protected dragLeave(): void {
    this.dragging.set(false);
  }

  /** Même chemin que le bouton : mêmes contrôles (poids, type, SVG, HEIC) et mêmes messages d'erreur. */
  protected async drop(event: DragEvent): Promise<void> {
    event.preventDefault();
    this.dragging.set(false);
    const files = event.dataTransfer?.files;
    if (!files || files.length === 0 || this.state() === 'upload') {
      return;
    }
    this.notice.set(
      files.length > 1 ? 'Un seul fichier à la fois : le premier est utilisé.' : null,
    );
    await this.handle(files.item(0));
  }

  private async handle(file: File | null): Promise<void> {
    if (!file) {
      return;
    }
    this.error.set(null);
    if (file.size > WEIGHT_MAX_BYTES) {
      this.failure('Le fichier dépasse 15 Mo', false);
      return;
    }
    const svg = file.type === 'image/svg+xml' || /\.svg$/i.test(file.name);
    if (svg && !this.acceptedSvg()) {
      this.failure('Le format SVG est réservé aux logos.', false);
      return;
    }
    // Certains navigateurs (Android) ne donnent aucun type : on se fie alors à l'extension ; le serveur contrôle les octets.
    const extensionImage = file.type === '' && /\.(jpe?g|png|webp)$/i.test(file.name);
    if (!file.type.startsWith('image/') && !isHeic(file) && !svg && !extensionImage) {
      this.failure('Ce fichier n’est pas une image acceptée (JPEG, PNG, WebP).', false);
      return;
    }
    try {
      this.enWait = isHeic(file) ? await convertHeic(file) : { blob: file, name: file.name };
    } catch (e) {
      this.failure((e as Error).message, false);
      return;
    }
    this.send();
  }

  /** Variante `portrait` : le bouton disparaît avec la photo, le focus passe au bouton de choix. */
  protected remove(choose: HTMLElement): void {
    this.media.set(null);
    choose.focus();
  }

  protected retry(): void {
    if (this.enWait) {
      this.send();
    }
  }

  private send(): void {
    const file = this.enWait;
    if (!file) {
      return;
    }
    this.uploadEnCours?.unsubscribe();
    this.state.set('upload');
    this.progress.set(0);
    this.error.set(null);
    this.canRetry.set(false);
    this.uploadEnCours = this.service
      .send(file.blob, file.name, this.slot())
      .pipe(takeUntilDestroyed(this.destruction))
      .subscribe({
        next: (event) => {
          if (event.type === 'progress') {
            this.progress.set(event.percent);
          } else {
            this.media.set(event.media);
            this.enWait = null;
            this.state.set('rest');
          }
        },
        error: (e: unknown) => this.failure(messageError(e), isOutageNetwork(e)),
      });
  }

  private failure(message: string, retryable: boolean): void {
    this.state.set('error');
    this.error.set(message);
    this.canRetry.set(retryable && this.enWait !== null);
  }
}
