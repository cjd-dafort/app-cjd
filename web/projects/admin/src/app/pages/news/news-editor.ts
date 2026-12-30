import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  CountedField,
  Media,
  MediaPicker,
  MediaService,
  UiBadge,
  UiChoice,
  UiChoiceChips,
  UiIcon,
  UiNewsCard,
  UiSegmentedTabs,
  UiTab,
} from 'ui';
import { messageError } from '../../auth/errors';
import { conflictMessage, conflictOf, errorsFields } from '../../shared/api-errors';
import { BoConfirmDialog } from '../../shared/bo-confirm-dialog';
import { HasUnsavedChanges, warnBeforeUnload } from '../../shared/unsaved-changes';
import { CropPreview } from '../../shared/crop-preview';
import { SidebarState } from '../../layout/sidebar-state';
import { UndoToast } from '../../shared/undo-toast';
import { wrapSelection } from './markdown-tools';
import {
  Mode,
  blockedReason,
  complete,
  fingerprint,
  modeOf,
  previewCard,
  valuesOf,
} from './news-content';
import { NewsPreview } from './news-preview';
import {
  LIMITS,
  Language,
  NewsAdmin,
  NewsInput,
  STATUS_LABELS,
  SharePreview,
  localToInstant,
  statusTone,
} from './news.models';
import { NewsService } from './news.service';

type Text = 'title' | 'summary' | 'body';
type Pair = FormGroup<{ fr: FormControl<string>; ar: FormControl<string> }>;

/** Champ à rejoindre pour chaque erreur de l'API. */
const FIELD_IDS: Record<string, string> = {
  displayDate: 'news-date',
  scheduledFor: 'news-scheduled',
  coverId: 'news-cover-choose',
};

function pair(): Pair {
  return new FormGroup({
    fr: new FormControl('', { nonNullable: true }),
    ar: new FormControl('', { nonNullable: true }),
  });
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Éditeur d'une actualité (SPEC 010.2 ; maquettes `BO-Mobile-Actualite` et `BO-PC-Actualite`) : textes FR / AR, statut
 * Brouillon / Programmé / Publié, date, photo et carte du site en aperçu direct. Un seul bouton principal selon le
 * statut, avec la raison de son blocage. Une actualité en ligne ne change sur le site que par « Publier »
 * (constitution VI).
 */
@Component({
  selector: 'bo-news-editor',
  imports: [
    CropPreview,
    NgTemplateOutlet,
    ReactiveFormsModule,
    RouterLink,
    CountedField,
    MediaPicker,
    UiBadge,
    UiChoiceChips,
    UiIcon,
    UiNewsCard,
    UiSegmentedTabs,
    BoConfirmDialog,
    NewsPreview,
  ],
  templateUrl: './news-editor.html',
})
export class NewsEditor implements HasUnsavedChanges {
  private readonly service = inject(NewsService);
  private readonly mediaService = inject(MediaService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly sidebar = inject(SidebarState);
  private readonly cropToast = inject(UndoToast);
  private readonly picker = viewChild(MediaPicker);
  private readonly bodyArea = viewChild<ElementRef<HTMLTextAreaElement>>('bodyArea');
  private readonly preview = viewChild(NewsPreview);
  private readonly unpublishDialog = viewChild<BoConfirmDialog>('confirmUnpublish');
  private readonly deleteDialog = viewChild<BoConfirmDialog>('confirmDelete');

  /** Lié depuis la route `/news/:id` ; absent pour `/news/new`. */
  readonly id = input<string | undefined>(undefined);

  readonly news = signal<NewsAdmin | null>(null);
  readonly loading = signal(false);
  readonly busy = signal(false);
  readonly message = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly fieldErrors = signal<Record<string, string>>({});
  readonly media = signal<Media | null>(null);
  /** Photo de la saisie : connue avant que le média soit relu, et gardée s'il ne peut pas l'être. */
  private readonly coverId = signal<string | null>(null);
  readonly mode = signal<Mode>('DRAFT');
  readonly language = signal<Language>('fr');
  readonly share = signal<SharePreview | null>(null);
  readonly bodyHtml = signal('');
  /** À partir de 1024 px : deux colonnes, bouton dans l'en-tête (le balisage diffère). */
  readonly wide = signal(false);
  private readonly removed = signal(false);
  /** Passage de « /news/new » à l'adresse de l'actualité créée : on ne quitte pas l'écran. */
  private moving = false;
  /** Statut « Publié » posé par l'écran (arrivée depuis « Publier » du tableau) : ce n'est pas une saisie. */
  private readonly forcedMode = signal<Mode | null>(null);
  private readonly revision = signal(0);
  private readonly initialDate = signal(today());

  protected readonly limits = LIMITS;
  protected readonly statusLabels = STATUS_LABELS;

  readonly form = new FormGroup({
    displayDate: new FormControl('', { nonNullable: true }),
    scheduledFor: new FormControl('', { nonNullable: true }),
    title: pair(),
    summary: pair(),
    body: pair(),
  });

  protected readonly values = computed(() => {
    this.revision(); // relue à chaque saisie
    return this.form.getRawValue();
  });
  protected readonly isNew = computed(() => !this.id());
  /** Sinon ni formulaire ni boutons : enregistrer sans l'actualité chargée en créerait une deuxième (SPEC 010). */
  protected readonly ready = computed(() => !this.loading() && (this.isNew() || !!this.news()));
  protected readonly online = computed(() => {
    const status = this.news()?.status;
    return status === 'PUBLISHED' || status === 'PUBLISHED_MODIFIED';
  });
  protected readonly tone = computed(() => statusTone(this.news()?.status ?? 'DRAFT'));
  protected readonly modes = computed<UiChoice[]>(() => [
    { value: 'DRAFT', label: 'Brouillon' },
    // Une actualité en ligne ne se programme pas (l'API le refuse).
    { value: 'SCHEDULED', label: 'Programmé', disabled: this.online() },
    { value: 'PUBLISHED', label: 'Publié' },
  ]);

  private readonly saved = computed(() => {
    const news = this.news();
    const empty = {
      displayDate: this.initialDate(),
      scheduledFor: '',
      title: { fr: '', ar: '' },
      summary: { fr: '', ar: '' },
      body: { fr: '', ar: '' },
    };
    return news
      ? fingerprint(valuesOf(news), news.working.coverId, modeOf(news))
      : fingerprint(empty, null, 'DRAFT');
  });
  /** Le bouton principal a quelque chose à envoyer. */
  private readonly changed = computed(() => this.differs(this.mode()));
  /** La personne a saisi quelque chose qui n'est pas enregistré. */
  private readonly edited = computed(() =>
    this.differs(this.mode() === this.forcedMode() ? modeOf(this.news()) : this.mode()),
  );

  /** Raison écrite à côté du bouton principal bloqué (FR-003) ; `null` : il peut agir. */
  protected readonly reason = computed(() =>
    blockedReason(
      this.values(),
      this.mode(),
      !!this.coverId(),
      this.changed() || (this.mode() === 'PUBLISHED' && !!this.news()?.hasDraft),
    ),
  );
  protected readonly mainLabel = computed(() => {
    switch (this.mode()) {
      case 'SCHEDULED':
        return 'Programmer';
      case 'DRAFT':
        return this.wide() ? 'Enregistrer le brouillon' : 'Enregistrer';
      default:
        return this.wide() && this.online() ? 'Publier les modifications' : 'Publier';
    }
  });
  protected readonly frComplete = computed(() => complete(this.values(), 'fr'));
  protected readonly arComplete = computed(() => complete(this.values(), 'ar'));
  protected readonly arHidden = computed(() => this.mode() !== 'DRAFT' && !this.arComplete());
  protected readonly card = computed(() =>
    previewCard(this.values(), this.media(), this.language()),
  );
  protected readonly languageTabs: UiTab[] = [
    { value: 'fr', label: 'Français', lang: 'fr' },
    { value: 'ar', label: 'العربية', lang: 'ar' },
  ];
  protected readonly panelOf = () => 'news-panel';
  /** La page de recadrage laisse le menu visible. */
  protected readonly menuWidth = computed(() => (this.sidebar.collapsed() ? 72 : 264));

  constructor() {
    warnBeforeUnload(() => this.hasUnsavedChanges());
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const query = window.matchMedia('(min-width: 64rem)');
      const follow = (e: { matches: boolean }) => this.wide.set(e.matches);
      follow(query);
      query.addEventListener('change', follow);
      inject(DestroyRef).onDestroy(() => query.removeEventListener('change', follow));
    }
    this.form.valueChanges.subscribe(() => this.revision.update((n) => n + 1));
    effect(() => {
      const id = this.id();
      untracked(() => {
        // Actualité que l'écran vient de créer : déjà affichée, et l'action en cours (programmer, publier) continue.
        if (id && id === this.news()?.id) {
          return;
        }
        if (id) {
          void this.load(id);
        } else {
          this.reset();
        }
      });
    });
  }

  hasUnsavedChanges(): boolean {
    return !this.moving && !this.removed() && this.ready() && this.edited();
  }

  private differs(chosen: Mode): boolean {
    // En ligne, « Brouillon » ne change rien à lui seul : le site garde la version publiée (FR-008).
    const mode = this.online() && chosen === 'DRAFT' ? 'PUBLISHED' : chosen;
    return fingerprint(this.values(), this.coverId(), mode) !== this.saved();
  }

  protected control(text: Text, language: Language): FormControl<string> {
    return this.form.controls[text].controls[language];
  }

  protected errorOf(field: string): string | null {
    return this.fieldErrors()[field] ?? null;
  }

  protected chooseCover(media: Media | null): void {
    this.media.set(media);
    this.coverId.set(media?.id ?? null);
  }

  protected chooseLanguage(language: string): void {
    this.language.set(language as Language);
  }

  protected chooseMode(mode: string | null): void {
    this.forcedMode.set(null);
    this.mode.set(mode as Mode);
    this.message.set(null);
  }

  /** Au téléphone, « Date affichée » laisse sa place : elle prend le jour de la publication. */
  protected scheduleTyped(value: string): void {
    if (!this.wide() && value) {
      this.form.controls.displayDate.setValue(value.slice(0, 10));
    }
  }

  protected cropSaved(): void {
    // Le cadrage est une propriété du média : il est déjà appliqué si la photo est en ligne.
    this.cropToast.show(
      this.online()
        ? 'Cadrage enregistré : il est déjà en ligne si la photo est publiée'
        : 'Cadrage prêt : enregistrez pour le garder',
    );
  }

  protected cropTexts() {
    const value = this.form.getRawValue();
    const text = (language: Language) => ({
      title: value.title[language],
      eyebrow: previewCard(value, null, language).date,
      detail: value.summary[language],
    });
    return { fr: text('fr'), ar: text('ar') };
  }

  /** Barre d'outils : entoure la sélection de la syntaxe Markdown (ou insère un modèle). */
  protected format(tool: 'bold' | 'italic' | 'list' | 'link'): void {
    const area = this.bodyArea()?.nativeElement;
    if (!area) {
      return;
    }
    const control = this.control('body', this.language());
    const result = wrapSelection(control.value, area.selectionStart, area.selectionEnd, tool);
    control.setValue(result.text);
    control.markAsDirty();
    queueMicrotask(() => {
      area.focus();
      area.setSelectionRange(result.start, result.end);
    });
  }

  /** « Aperçu » : l'article saisi et l'aperçu de partage ; rien n'est enregistré. */
  protected async showPreview(): Promise<void> {
    const language = this.language();
    const current = this.news();
    this.error.set(null);
    try {
      this.bodyHtml.set(await this.service.renderBody(this.control('body', language).value));
      this.share.set(
        current ? await this.service.sharePreview(current.id, language).catch(() => null) : null,
      );
      this.preview()?.open();
    } catch (e) {
      this.error.set(messageError(e));
    }
  }

  /** Bouton principal : enregistrer, programmer ou publier selon le statut choisi. */
  protected async main(): Promise<void> {
    if (this.reason() || this.busy()) {
      return;
    }
    const mode = this.mode();
    const scheduledFor = this.form.controls.scheduledFor.value;
    // Avant tout envoi : sans date, rien n'est enregistré ni programmé.
    if (mode === 'SCHEDULED' && !scheduledFor) {
      this.message.set(null);
      this.showErrors({ scheduledFor: 'La date et l’heure de publication sont obligatoires' });
      return;
    }
    await this.run(async () => {
      await this.picker()?.finish();
      let current = this.news();
      if (mode === 'DRAFT') {
        if (current?.status === 'SCHEDULED') {
          this.news.set(await this.service.act(current.id, 'unschedule', current.version));
        }
        current = await this.persist();
        return [current, 'Brouillon enregistré'];
      }
      current = await this.persist();
      if (mode === 'PUBLISHED') {
        const published = await this.service.act(current.id, 'publish', current.version);
        return [published, 'Actualité publiée'];
      }
      const scheduled = await this.service.schedule(
        current.id,
        current.version,
        localToInstant(scheduledFor),
      );
      return [scheduled, 'Publication programmée'];
    });
  }

  protected async discard(): Promise<void> {
    const current = this.news();
    if (!current) {
      return;
    }
    await this.run(async () => [
      await this.service.act(current.id, 'discard-draft', current.version),
      'Modifications abandonnées : la version en ligne est reprise.',
    ]);
  }

  protected askUnpublish(): void {
    this.unpublishDialog()?.open();
  }

  protected askDelete(): void {
    this.deleteDialog()?.open();
  }

  /**
   * Le retrait d'abord : un champ invalide ne l'empêche jamais. La saisie non enregistrée va ensuite dans le brouillon ;
   * si elle est refusée, les champs la gardent et l'erreur s'affiche.
   */
  protected async unpublish(): Promise<void> {
    this.unpublishDialog()?.close();
    const current = this.news();
    if (!current) {
      return;
    }
    const done = 'Actualité retirée du site : sa page n’existe plus.';
    await this.run(async () => {
      const unsaved = this.edited();
      const retired = await this.service.act(current.id, 'unpublish', current.version);
      if (!unsaved) {
        return [retired, done];
      }
      this.news.set(retired);
      this.mode.set('DRAFT');
      this.message.set(done);
      return [await this.persist(), done];
    });
  }

  protected async remove(): Promise<void> {
    this.deleteDialog()?.close();
    const current = this.news();
    if (!current) {
      return;
    }
    await this.run(async () => {
      await this.service.delete(current.id);
      this.removed.set(true);
      await this.router.navigate(['/news']);
      return null;
    });
  }

  // ------------------------------------------------------------------------------------------------------------------

  /** Crée ou enregistre la saisie ; l'écran garde ses champs. */
  private async persist(): Promise<NewsAdmin> {
    const current = this.news();
    const input = this.input(current?.version ?? null);
    if (!current) {
      const created = await this.service.create(input);
      // Même route pour « new » et « :id » (app.routes.ts) : l'éditeur n'est pas recréé, il garde la saisie.
      this.news.set(created);
      // La garde de sortie est aussi interrogée quand seul le paramètre change : ne rien demander ici.
      this.moving = true;
      try {
        await this.router.navigate(['/news', created.id], { replaceUrl: true });
      } finally {
        this.moving = false;
      }
      return created;
    }
    const saved = await this.service.save(current.id, input);
    this.news.set(saved);
    return saved;
  }

  /** Après un refus, la saisie reste telle quelle (les champs ne sont pas relus). */
  private async run(work: () => Promise<[NewsAdmin, string] | null>): Promise<void> {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    this.message.set(null);
    this.fieldErrors.set({});
    try {
      const result = await work();
      if (result) {
        this.apply(result[0]);
        this.message.set(result[1]);
      }
      this.service.notifyChange();
    } catch (e) {
      const conflict = conflictOf(e);
      this.error.set(conflict ? conflictMessage(conflict, 'cette actualité') : messageError(e));
      this.showErrors(errorsFields(e));
      this.service.notifyChange();
    } finally {
      this.busy.set(false);
    }
  }

  /** Montre les erreurs sous les champs et place le focus sur le premier. */
  private showErrors(errors: Record<string, string>): void {
    this.fieldErrors.set(errors);
    const [field] = Object.keys(errors);
    if (!field) {
      return;
    }
    const [name, language] = field.split('.');
    if (language) {
      this.language.set(language as Language);
    }
    this.focusLater(language ? `news-${name}-${language}` : (FIELD_IDS[name] ?? name));
  }

  private focusLater(id: string): void {
    afterNextRender(() => document.getElementById(id)?.focus(), { injector: this.injector });
  }

  private input(version: number | null): NewsInput {
    const v = this.form.getRawValue();
    const text = (p: { fr: string; ar: string }) => ({ fr: p.fr || null, ar: p.ar || null });
    return {
      version,
      coverId: this.coverId(),
      displayDate: v.displayDate || null,
      title: text(v.title),
      summary: text(v.summary),
      body: text(v.body),
    };
  }

  private async load(id: string): Promise<void> {
    this.loading.set(true);
    this.news.set(null);
    this.error.set(null);
    this.message.set(null);
    this.fieldErrors.set({});
    try {
      this.apply(await this.service.read(id));
      // Arrivée depuis « Publier » du tableau alors qu'il manque un élément : le bouton dit lequel.
      if (typeof history !== 'undefined' && history.state?.publish) {
        this.forcedMode.set('PUBLISHED');
        this.mode.set('PUBLISHED');
        history.replaceState({ ...history.state, publish: false }, '');
      }
    } catch (e) {
      this.error.set(messageError(e));
    } finally {
      this.loading.set(false);
    }
  }

  /** « Réessayer » disparaît pendant le chargement : le focus y revient en cas d'échec, sinon il passe au titre. */
  protected async retry(): Promise<void> {
    const id = this.id();
    if (!id) {
      return;
    }
    await this.load(id);
    this.focusLater(this.ready() ? 'news-editor-heading' : 'button-retry');
  }

  private reset(): void {
    this.news.set(null);
    this.message.set(null);
    this.error.set(null);
    this.fieldErrors.set({});
    this.media.set(null);
    this.coverId.set(null);
    this.mode.set('DRAFT');
    this.removed.set(false);
    this.forcedMode.set(null);
    this.initialDate.set(today());
    this.form.reset({ displayDate: this.initialDate() });
  }

  private apply(news: NewsAdmin): void {
    this.news.set(news);
    this.removed.set(false);
    this.forcedMode.set(null);
    this.form.reset(valuesOf(news));
    this.mode.set(modeOf(news));
    this.coverId.set(news.working.coverId);
    void this.loadCover(news.working.coverId);
  }

  private async loadCover(coverId: string | null): Promise<void> {
    if (!coverId) {
      this.media.set(null);
      return;
    }
    if (this.media()?.id === coverId) {
      return;
    }
    try {
      this.media.set(await this.mediaService.read(coverId));
    } catch {
      this.media.set(null);
    }
  }
}
