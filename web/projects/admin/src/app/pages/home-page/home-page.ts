import {
  Component,
  DestroyRef,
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
import {
  CountedField,
  Media,
  MediaPicker,
  MediaService,
  UiHeroBanner,
  UiSegmentedTabs,
  UiTab,
  splitTitle,
} from 'ui';
import { wideScreen } from '../../shared/wide-screen';
import { HomePageDesktop } from './home-page-desktop';
import { messageError } from '../../auth/errors';
import { BoConfirmDialog } from '../../shared/bo-confirm-dialog';
import { BoPublicationHeader } from '../../shared/bo-publication-header';
import { BoPublishBar } from '../../shared/bo-publish-bar';
import {
  HeroAdmin,
  Warning,
  FIELDS_HERO,
  FieldHero,
  HeroContent,
  LIMITS,
  LanguageHero,
  BilingualText,
} from './hero.models';
import { HeroService, Conflict, conflictDe, errorsFields } from './hero.service';
import { draftLocal } from './local-draft';
import { CropPreview } from '../../shared/crop-preview';
import { SidebarState } from '../../layout/sidebar-state';
import { UndoToast } from '../../shared/undo-toast';

/** Présentation d'un champ de texte de l'accroche (maquettes « BO · Page d'accueil »). */
interface Presentation {
  field: FieldHero;
  label: string;
  multiline: boolean;
  rows: number;
  help: string | null;
}

const PRESENTATIONS: readonly Presentation[] = [
  { field: 'title', label: 'Titre', multiline: true, rows: 2, help: null },
  {
    field: 'highlightedWord',
    label: 'Mot mis en valeur (en or)',
    multiline: false,
    rows: 1,
    help: 'Doit apparaître tel quel dans le titre.',
  },
  { field: 'intro', label: 'Texte d’introduction', multiline: true, rows: 4, help: null },
  { field: 'button1', label: 'Bouton principal', multiline: false, rows: 1, help: null },
  { field: 'button2', label: 'Bouton secondaire', multiline: false, rows: 1, help: null },
];

const LANGUAGES: readonly LanguageHero[] = ['fr', 'ar'];

type ControlsLanguage = Record<LanguageHero, FormControl<string>>;

/** Blancs réduits, NFC, espaces de bord retirés ; vide → `null` (même nettoyage que l'API, pour comparer). */
function clean(text: string | null | undefined): string | null {
  const own = (text ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
  return own === '' ? null : own;
}

/**
 * Écran « Page d'accueil » du backoffice (maquettes `BO-Mobile-Page` et `BO-PC-Page`) : formulaire FR / AR de
 * l'accroche, cycle Enregistrer / Aperçu / Publier. Réservé aux administrateurs ; l'API reste l'autorité.
 */
@Component({
  selector: 'bo-page-home',
  imports: [
    CropPreview,
    ReactiveFormsModule,
    RouterLink,
    CountedField,
    MediaPicker,
    UiSegmentedTabs,
    BoPublicationHeader,
    BoPublishBar,
    BoConfirmDialog,
    HomePageDesktop,
    UiHeroBanner,
  ],
  templateUrl: './home-page.html',
})
export class HomePage implements OnInit {
  private readonly service = inject(HeroService);
  private readonly mediaService = inject(MediaService);
  private readonly injector = inject(Injector);
  /** Sous 1024 px les deux langues sont des onglets ; au-delà, deux colonnes (le rôle ARIA suit l'affichage). */
  readonly enTabs = signal(true);

  protected readonly presentations = PRESENTATIONS;
  protected readonly languages = LANGUAGES;
  protected readonly languageTabs: UiTab[] = [
    { value: 'fr', label: 'Français', lang: 'fr' },
    { value: 'ar', label: 'العربية', lang: 'ar' },
  ];
  protected readonly panelOf = (language: string) => 'panel-' + language;
  protected readonly limits = LIMITS;

  readonly hero = signal<HeroAdmin | null>(null);
  readonly loading = signal(true);
  readonly enCours = signal(false);
  readonly error = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly warnings = signal<Warning[]>([]);
  readonly conflict = signal<Conflict | null>(null);
  /** Avertissement affiché quand la saisie restaurée date d'avant une modification faite par quelqu'un d'autre. */
  readonly restore = signal<string | null>(null);
  /** Erreur de validation par champ (`titre.fr`, `motValeur.ar`, `photoId`…) : réponse 422 de l'API. */
  readonly errors = signal<Record<string, string>>({});
  /** Langue de l'onglet actif (mobile) ou de la colonne qui a le focus (PC) : sert à l'aperçu. */
  readonly languageActive = signal<LanguageHero>('fr');
  /** Confirmation avant de publier avec des champs arabes vides (US4-5). */
  private readonly confirmation = viewChild.required(BoConfirmDialog);
  /** Le sélecteur de photo : on attend ses enregistrements en cours avant d'enregistrer, de prévisualiser ou de publier. */
  private readonly selector = viewChild(MediaPicker);
  /** À partir de 1024 px : planche `BO-PC-Page`. */
  protected readonly wide = wideScreen();
  private readonly sidebar = inject(SidebarState);
  private readonly cropToast = inject(UndoToast);
  /** La page de recadrage laisse le menu visible. */
  protected readonly menuWidth = computed(() => (this.sidebar.collapsed() ? 72 : 264));

  protected cropSaved(): void {
    this.cropToast.show(
      this.photoEnLine()
        ? 'Cadrage enregistré : il est déjà en ligne'
        : 'Cadrage prêt : publiez la page pour le mettre en ligne',
    );
  }

  /** Textes en cours de saisie, pour les aperçus du recadrage. */
  protected previewTexts() {
    const value = this.form.getRawValue();
    const text = (language: 'fr' | 'ar') => ({
      title: value.title[language],
      highlightedWord: value.highlightedWord[language],
      detail: value.intro[language],
      button1: value.button1[language],
      button2: value.button2[language],
    });
    return { fr: text('fr'), ar: text('ar') };
  }
  /** Change à chaque saisie, pour recalculer l'aperçu et les blocages. */
  private readonly revision = signal(0);
  /** Photo choisie ; elle n'est pas dans le formulaire texte mais fait partie de la saisie. */
  readonly photoId = signal<string | null>(null);
  /** Média de la photo choisie (pour le sélecteur) ; `null` tant qu'aucune photo n'est choisie ou chargée. */
  readonly media = signal<Media | null>(null);
  /**
   * Vrai quand la photo choisie est aussi celle de la version publiée : sa description et son recadrage, qui
   * appartiennent au média, s'appliquent alors au site sans publication (FR-018, R-15).
   */
  protected readonly photoEnLine = computed(
    () => this.photoId() !== null && this.photoId() === this.hero()?.publishedPhotoId,
  );

  readonly form = new FormGroup<Record<FieldHero, FormGroup<ControlsLanguage>>>(
    Object.fromEntries(
      FIELDS_HERO.map((field) => [
        field,
        new FormGroup<ControlsLanguage>({
          fr: new FormControl('', { nonNullable: true }),
          ar: new FormControl('', { nonNullable: true }),
        }),
      ]),
    ) as Record<FieldHero, FormGroup<ControlsLanguage>>,
  );

  /** Jamais publiée : le site affiche encore des repères à la place de l'accroche (principe V). */
  protected readonly neverPublished = computed(() => {
    const a = this.hero();
    return a !== null && a.publishedAt === null;
  });

  /** Complétude de l'arabe : « AR complet », ou « AR incomplet · 3 / 4 champs » ; rien s'il n'y a pas de français. */
  protected readonly completenessArabic = computed(() => {
    const c = this.hero()?.arCompleteness;
    if (!c || c.total === 0) {
      return null;
    }
    return c.filled === c.total
      ? { label: 'AR complet', clazz: 'bg-success-bg text-success' }
      : {
          label: `AR incomplet · ${c.filled} / ${c.total} champs`,
          clazz: 'bg-warning-bg text-warning',
        };
  });

  /** Libellés des champs arabes vides, pour la confirmation. */
  protected readonly emptyArFields = computed(() =>
    (this.hero()?.emptyArFields ?? []).map(
      (field) => PRESENTATIONS.find((p) => p.field === field)?.label ?? field,
    ),
  );

  /** Saisie en cours dans la langue affichée, telle que l'aperçu la montre. */
  protected readonly live = computed(() => {
    this.revision();
    const language = this.languageActive();
    const text = (field: FieldHero) => clean(this.check(field, language).value);
    return {
      title: text('title'),
      highlightedWord: text('highlightedWord'),
      intro: text('intro'),
      button1: text('button1'),
      button2: text('button2'),
    };
  });

  protected readonly placeholder = computed(() =>
    this.languageActive() === 'ar' ? '[للتأكيد]' : '[À CONFIRMER]',
  );

  protected readonly alt = computed(() => {
    const media = this.media();
    if (!media) {
      return null;
    }
    return (this.languageActive() === 'fr' ? media.altFr : media.altAr) ?? '';
  });

  protected readonly introLength = computed(() => [...(this.live().intro ?? '')].length);

  /** Le mot en or manque à son titre, en français ou en arabe. */
  protected readonly missingWord = computed(() => {
    this.revision();
    return LANGUAGES.some((language) => {
      const title = clean(this.check('title', language).value);
      const word = clean(this.check('highlightedWord', language).value);
      return !!word && !splitTitle(title, word);
    });
  });

  protected readonly introTooLong = computed(() => {
    this.revision();
    return LANGUAGES.some(
      (language) => [...(clean(this.check('intro', language).value) ?? '')].length > LIMITS.intro,
    );
  });

  protected readonly complete = computed(() => {
    this.revision();
    const filled = (language: LanguageHero) =>
      FIELDS_HERO.every((field) => !!clean(this.check(field, language).value));
    return { fr: filled('fr'), ar: filled('ar') };
  });

  protected readonly dirty = computed(() => {
    this.revision();
    this.hero();
    return this.isUpdated();
  });

  protected readonly statusLabel = computed(() => {
    const status = this.hero()?.status;
    return status ? (status === 'DRAFT' ? 'Brouillon' : 'Publié') : null;
  });

  /** Raison qui grise « Publier » sur ordinateur. */
  protected readonly blocked = computed(() => {
    if (this.missingWord()) {
      return 'Le mot en or manque dans le titre';
    }
    if (this.introTooLong()) {
      return 'Texte d’introduction trop long';
    }
    return !this.dirty() && this.hero()?.status === 'PUBLISHED' ? 'Aucune modification' : null;
  });

  protected readonly canAct = computed(() => !this.loading() && !this.enCours());

  protected check(field: FieldHero, language: LanguageHero): FormControl<string> {
    return this.form.controls[field].controls[language];
  }

  protected identifier(field: FieldHero, language: LanguageHero): string {
    return `field-${field}-${language}`;
  }

  protected errorDe(field: FieldHero, language: LanguageHero): string | null {
    return this.errors()[`${field}.${language}`] ?? null;
  }

  /** « Annuler » : revient à la version enregistrée. */
  protected cancel(): void {
    const hero = this.hero();
    if (!hero) {
      return;
    }
    this.errors.set({});
    this.apply(hero.working);
    draftLocal.erase();
    this.restore.set(null);
    this.message.set('Modifications annulées');
  }

  private async finishMedia(): Promise<void> {
    await this.altSaving;
    await this.selector()?.finish();
  }

  private altSaving: Promise<void> = Promise.resolve();

  /** Description de la photo saisie dans le formulaire (ordinateur) : elle appartient au média. */
  protected saveAlt(value: string): Promise<void> {
    this.altSaving = this.altSaving.then(() => this.writeAlt(value));
    return this.altSaving;
  }

  private async writeAlt(value: string): Promise<void> {
    const media = this.media();
    if (!media) {
      return;
    }
    const field = this.languageActive() === 'fr' ? 'altFr' : 'altAr';
    try {
      this.media.set(
        await this.mediaService.modify(media.id, {
          version: media.version,
          [field]: value.trim() || null,
        }),
      );
    } catch (e) {
      this.error.set(messageError(e));
    }
  }

  constructor() {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const httpRequest = window.matchMedia('(max-width: 1023.98px)');
      const follow = (e: { matches: boolean }) => this.enTabs.set(e.matches);
      follow(httpRequest);
      httpRequest.addEventListener('change', follow);
      inject(DestroyRef).onDestroy(() => httpRequest.removeEventListener('change', follow));
    }
  }

  async ngOnInit(): Promise<void> {
    this.form.valueChanges.subscribe(() => {
      this.revision.update((n) => n + 1);
      this.keepDraftLocal();
    });
    await this.load();
  }

  /** Lit la version serveur ; restaure la saisie gardée dans le navigateur si elle existe (R-13). */
  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const hero = await this.service.read();
      this.hero.set(hero);
      const local = draftLocal.read();
      if (
        local &&
        JSON.stringify(this.normalized(local.input)) !==
          JSON.stringify(this.normalized(hero.working))
      ) {
        this.apply(local.input);
        this.restore.set(
          local.version === hero.version
            ? 'Votre saisie non enregistrée a été restaurée.'
            : 'Votre saisie non enregistrée a été restaurée, mais l’accroche a été modifiée' +
                (hero.updatedBy ? ` par ${hero.updatedBy}` : '') +
                ' depuis. Vérifiez les champs avant d’enregistrer.',
        );
      } else {
        draftLocal.erase();
        this.restore.set(null);
        this.apply(hero.working);
      }
    } catch (e) {
      this.error.set(messageError(e));
    } finally {
      this.loading.set(false);
    }
  }

  protected async reload(): Promise<void> {
    this.conflict.set(null);
    await this.load();
  }

  protected chooseLanguage(language: LanguageHero): void {
    this.languageActive.set(language);
  }

  /** Le sélecteur a envoyé ou modifié une photo : le choix de la photo fait partie de la saisie (non enregistrée). */
  protected choosePhoto(media: Media | null): void {
    this.media.set(media);
    this.photoId.set(media?.id ?? null);
    this.revision.update((n) => n + 1);
    this.keepDraftLocal();
  }

  /** Bouton « Enregistrer » : sauvegarde la version de travail, le site ne change pas. */
  protected async save(event?: Event): Promise<void> {
    event?.preventDefault();
    if (this.enCours()) {
      return;
    }
    this.enCours.set(true);
    try {
      await this.finishMedia();
      if (await this.persist()) {
        this.message.set('Brouillon enregistré');
      }
    } finally {
      this.enCours.set(false);
    }
  }

  /** Bouton « Aperçu » : enregistre d'abord un formulaire modifié, puis ouvre la vraie page du site (R-04). */
  protected async preview(): Promise<void> {
    if (this.enCours()) {
      return;
    }
    this.enCours.set(true);
    // Ouverte tout de suite, dans le geste de l'utilisateur : les navigateurs bloquent sinon la fenêtre.
    const popup = window.open('', '_blank');
    try {
      await this.finishMedia();
      if (!(await this.saveSiUpdated())) {
        popup?.close();
        return;
      }
      const link = await this.service.linkPreview(this.languageActive());
      if (popup) {
        popup.opener = null;
        popup.location.href = link.url;
      } else {
        this.message.set(`Votre navigateur a bloqué l’aperçu. Ouvrez : ${link.url}`);
      }
    } catch (e) {
      popup?.close();
      this.error.set(messageError(e));
    } finally {
      this.enCours.set(false);
    }
  }

  /** Bouton « Publier » : enregistre d'abord un formulaire modifié, puis remplace la version en ligne. */
  protected async publish(): Promise<void> {
    if (this.enCours()) {
      return;
    }
    this.enCours.set(true);
    try {
      // Une description tout juste saisie doit être enregistrée avant la demande de publication, sinon l'API la
      // refuserait (« Description arabe manquante ») alors que l'administrateur vient de la taper.
      await this.finishMedia();
      if (!(await this.saveSiUpdated())) {
        return;
      }
      // On ne demande confirmation que si la publication a une chance d'aboutir : sinon l'API répond tout de suite par
      // la liste de ce qui manque (français, photo), plus utile qu'un avertissement sur l'arabe.
      if ((this.hero()?.emptyArFields.length ?? 0) > 0 && this.publishable()) {
        this.confirmation().open(); // arabe incomplet : on demande avant de publier (US4-5)
        return;
      }
      await this.executePublication();
    } finally {
      this.enCours.set(false);
    }
  }

  /** Les champs français et la photo requis pour publier (FR-017) sont renseignés dans la version enregistrée. */
  private publishable(): boolean {
    const t = this.hero()?.working;
    return (
      !!t && !!t.title.fr && !!t.intro.fr && !!t.button1.fr && !!t.button2.fr && t.photoId !== null
    );
  }

  /** « Publier quand même » : l'administrateur a vu la liste des champs arabes vides. */
  protected async publishWhenSame(): Promise<void> {
    if (this.enCours()) {
      return;
    }
    this.confirmation().close();
    this.enCours.set(true);
    try {
      await this.executePublication();
    } finally {
      this.enCours.set(false);
    }
  }

  /** « Compléter l'arabe » : ferme la confirmation et place le focus sur le premier champ arabe vide. */
  protected completeArabic(): void {
    this.confirmation().close();
    const first = this.hero()?.emptyArFields[0];
    this.languageActive.set('ar');
    if (first) {
      afterNextRender(() => document.getElementById(this.identifier(first, 'ar'))?.focus(), {
        injector: this.injector,
      });
    }
  }

  private async executePublication(): Promise<void> {
    this.message.set(null);
    this.error.set(null);
    this.errors.set({});
    try {
      const result = await this.service.publish(this.hero()!.version);
      this.hero.set(result.hero);
      this.apply(result.hero.working);
      this.warnings.set(result.warnings);
      draftLocal.erase();
      this.restore.set(null);
      this.message.set('Page d’accueil publiée en français et en arabe');
    } catch (e) {
      this.processError(e, 'publication');
    }
  }

  /** Enregistre si la saisie diffère de la version serveur ; renvoie faux si l'enregistrement est refusé. */
  private async saveSiUpdated(): Promise<boolean> {
    return this.isUpdated() ? this.persist() : true;
  }

  private async persist(): Promise<boolean> {
    this.message.set(null);
    this.error.set(null);
    this.errors.set({});
    this.conflict.set(null);
    this.warnings.set([]);
    try {
      const hero = await this.service.save({
        version: this.hero()!.version,
        ...this.contentEntered(),
      });
      this.hero.set(hero);
      this.apply(hero.working);
      draftLocal.erase();
      this.restore.set(null);
      return true;
    } catch (e) {
      this.processError(e);
      return false;
    }
  }

  private processError(e: unknown, action: 'save' | 'publication' = 'save'): void {
    const conflict = conflictDe(e);
    if (conflict) {
      this.conflict.set(conflict);
      return;
    }
    const fields = errorsFields(e);
    if (Object.keys(fields).length > 0) {
      this.errors.set(fields);
      this.error.set(
        action === 'publication'
          ? 'La publication est refusée : complétez les champs indiqués. Votre saisie est enregistrée.'
          : 'Certains champs sont invalides ; rien n’a été enregistré.',
      );
      this.focusFirstError(fields);
      return;
    }
    this.error.set(messageError(e));
  }

  /** Place le focus sur le premier champ en erreur, en ouvrant au besoin l'onglet de sa langue. */
  private focusFirstError(fields: Record<string, string>): void {
    for (const presentation of PRESENTATIONS) {
      for (const language of LANGUAGES) {
        if (fields[`${presentation.field}.${language}`]) {
          this.languageActive.set(language);
          afterNextRender(
            () => document.getElementById(this.identifier(presentation.field, language))?.focus(),
            { injector: this.injector },
          );
          return;
        }
      }
    }
  }

  /** Vrai si la saisie diffère de la version de travail connue du serveur. */
  protected isUpdated(): boolean {
    const server = this.hero();
    return (
      !server ||
      JSON.stringify(this.normalized(this.contentEntered())) !==
        JSON.stringify(this.normalized(server.working))
    );
  }

  /** Contenu du formulaire tel que l'API l'attend (un texte vide est envoyé vide, l'API le range en `null`). */
  protected contentEntered(): HeroContent {
    const text = (field: FieldHero): BilingualText => ({
      fr: this.check(field, 'fr').value,
      ar: this.check(field, 'ar').value,
    });
    return {
      title: text('title'),
      highlightedWord: text('highlightedWord'),
      intro: text('intro'),
      button1: text('button1'),
      button2: text('button2'),
      photoId: this.photoId(),
    };
  }

  private normalized(content: HeroContent): unknown {
    const n = (t: BilingualText) => ({ fr: clean(t.fr), ar: clean(t.ar) });
    return {
      title: n(content.title),
      highlightedWord: n(content.highlightedWord),
      intro: n(content.intro),
      button1: n(content.button1),
      button2: n(content.button2),
      photoId: content.photoId ?? null,
    };
  }

  private apply(content: HeroContent): void {
    for (const field of FIELDS_HERO) {
      for (const language of LANGUAGES) {
        this.check(field, language).setValue(content[field][language] ?? '', { emitEvent: false });
      }
    }
    this.photoId.set(content.photoId ?? null);
    this.revision.update((n) => n + 1);
    void this.loadPhoto(content.photoId ?? null);
  }

  /** Charge le média de la photo pour le sélecteur ; une erreur laisse simplement le sélecteur vide. */
  private async loadPhoto(photoId: string | null): Promise<void> {
    if (photoId === null) {
      this.media.set(null);
      return;
    }
    if (this.media()?.id === photoId) {
      return;
    }
    try {
      const media = await this.mediaService.read(photoId);
      if (this.photoId() === photoId) {
        this.media.set(media);
      }
    } catch {
      this.media.set(null);
    }
  }

  /** Garde la saisie en cours dans le navigateur, ou l'efface quand elle redevient identique à la version serveur. */
  private keepDraftLocal(): void {
    const server = this.hero();
    if (!server || this.loading()) {
      return;
    }
    if (this.isUpdated()) {
      draftLocal.save({ version: server.version, input: this.contentEntered() });
    } else {
      draftLocal.erase();
    }
  }
}
