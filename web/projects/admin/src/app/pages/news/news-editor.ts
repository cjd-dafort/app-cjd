import {
  Component,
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
  viewChildren,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CountedField, Media, MediaPicker, MediaService, UiIcon, actionWhere } from 'ui';
import { messageError } from '../../auth/errors';
import { conflictMessage, conflictOf, errorsFields } from '../../shared/api-errors';
import { BoConfirmDialog } from '../../shared/bo-confirm-dialog';
import { BoPublicationHeader } from '../../shared/bo-publication-header';
import { BoPublishBar } from '../../shared/bo-publish-bar';
import {
  LIMITS,
  Language,
  NewsAdmin,
  NewsInput,
  SharePreview,
  instantToLocal,
  localToInstant,
} from './news.models';
import { NewsService } from './news.service';
import { wrapSelection } from './markdown-tools';
import { CropPreview } from '../../shared/crop-preview';
import { SidebarState } from '../../layout/sidebar-state';
import { UndoToast } from '../../shared/undo-toast';

type Mode = 'DRAFT' | 'SCHEDULED' | 'PUBLISHED';
type Text = 'title' | 'summary' | 'body';
type Pair = FormGroup<{ fr: FormControl<string>; ar: FormControl<string> }>;

const LABELS: Record<Text, Record<Language, string>> = {
  title: { fr: 'Titre', ar: 'العنوان' },
  summary: { fr: 'Résumé (liste et partage WhatsApp)', ar: 'الملخص' },
  body: { fr: 'Texte', ar: 'النص' },
};

function pair(): Pair {
  return new FormGroup({
    fr: new FormControl('', { nonNullable: true }),
    ar: new FormControl('', { nonNullable: true }),
  });
}

/**
 * Éditeur d'une actualité (maquettes `BO-Mobile-Actualite`, `BO-PC-Actualites`) : statut Brouillon / Programmé /
 * Publié, date affichée (ou date et heure de publication), couverture, aperçu du partage WhatsApp / Facebook, puis
 * titre, résumé et texte en FR et AR (onglets au téléphone, deux colonnes sur ordinateur). Le texte se met en forme par
 * une barre d'outils (gras, italique, liste, lien) qui écrit du Markdown restreint (FR-004). Une actualité publiée garde
 * sa version en ligne jusqu'à « Publier » (constitution VI).
 */
@Component({
  selector: 'bo-news-editor',
  imports: [
    CropPreview,
    ReactiveFormsModule,
    RouterLink,
    CountedField,
    MediaPicker,
    UiIcon,
    BoConfirmDialog,
    BoPublicationHeader,
    BoPublishBar,
  ],
  templateUrl: './news-editor.html',
})
export class NewsEditor {
  private readonly service = inject(NewsService);
  private readonly mediaService = inject(MediaService);
  private readonly router = inject(Router);

  /** Lié depuis la route `/news/:id` ; absent pour `/news/new`. */
  readonly id = input<string | undefined>(undefined);

  readonly news = signal<NewsAdmin | null>(null);
  readonly loading = signal(false);
  readonly busy = signal(false);
  readonly message = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly fieldErrors = signal<Record<string, string>>({});
  private readonly sidebar = inject(SidebarState);
  private readonly cropToast = inject(UndoToast);
  /** La page de recadrage laisse le menu visible. */
  protected readonly menuWidth = computed(() => (this.sidebar.collapsed() ? 72 : 264));

  protected cropSaved(): void {
    // Le cadrage est une propriété du média : il est déjà appliqué si la photo est en ligne.
    this.cropToast.show(
      this.online()
        ? 'Cadrage enregistré : il est déjà en ligne si la photo est publiée'
        : 'Cadrage prêt : enregistrez pour le garder',
    );
  }

  protected previewTexts() {
    const value = this.form.getRawValue();
    const text = (language: 'fr' | 'ar') => ({
      title: value.title[language],
      eyebrow: actionWhere(null, value.displayDate, language),
      detail: value.summary[language],
    });
    return { fr: text('fr'), ar: text('ar') };
  }

  readonly media = signal<Media | null>(null);
  readonly mode = signal<Mode>('DRAFT');
  readonly language = signal<Language>('fr');
  readonly share = signal<SharePreview | null>(null);
  readonly bodyPreview = signal<string | null>(null);

  protected readonly languages: readonly Language[] = ['fr', 'ar'];
  protected readonly texts: readonly Text[] = ['title', 'summary', 'body'];
  protected readonly limits = LIMITS;
  protected readonly modes: { value: Mode; label: string }[] = [
    { value: 'DRAFT', label: 'Brouillon' },
    { value: 'SCHEDULED', label: 'Programmé' },
    { value: 'PUBLISHED', label: 'Publié' },
  ];

  readonly form = new FormGroup({
    displayDate: new FormControl('', { nonNullable: true }),
    scheduledFor: new FormControl('', { nonNullable: true }),
    title: pair(),
    summary: pair(),
    body: pair(),
  });

  private readonly injector = inject(Injector);
  private readonly bodies = viewChildren<ElementRef<HTMLTextAreaElement>>('bodyArea');
  private readonly unpublishDialog = viewChild<BoConfirmDialog>('confirmUnpublish');
  private readonly deleteDialog = viewChild<BoConfirmDialog>('confirmDelete');

  protected readonly isNew = computed(() => !this.id());
  /** Sinon ni formulaire ni boutons : enregistrer sans l'actualité chargée en créerait une deuxième (SPEC 010). */
  protected readonly ready = computed(() => !this.loading() && (this.isNew() || !!this.news()));
  protected readonly online = computed(() => {
    const s = this.news()?.status;
    return s === 'PUBLISHED' || s === 'PUBLISHED_MODIFIED';
  });
  protected readonly publishLabel = computed(() =>
    this.mode() === 'SCHEDULED'
      ? 'Programmer'
      : this.mode() === 'DRAFT'
        ? this.online()
          ? 'Dépublier'
          : 'Enregistrer'
        : this.news()?.status === 'PUBLISHED_MODIFIED'
          ? 'Publier les modifications'
          : 'Publier',
  );
  protected readonly arComplete = computed(() => (this.news()?.emptyArFields.length ?? 1) === 0);

  constructor() {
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

  protected control(text: Text, language: Language): FormControl<string> {
    return this.form.controls[text].controls[language];
  }

  protected label(text: Text, language: Language): string {
    return LABELS[text][language];
  }

  protected errorOf(field: string): string | null {
    return this.fieldErrors()[field] ?? null;
  }

  protected chooseCover(media: Media | null): void {
    this.media.set(media);
  }

  /** Sous 1024 px seulement, les textes sont des onglets (sinon deux colonnes). */
  readonly wide = signal(
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(min-width: 64rem)').matches
      : false,
  );

  /** Flèches, Début et Fin entre les onglets de langue (motif ARIA « tabs »). */
  protected tabKey(event: KeyboardEvent): void {
    const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (!keys.includes(event.key)) {
      return;
    }
    event.preventDefault();
    const next: Language =
      event.key === 'Home'
        ? 'fr'
        : event.key === 'End'
          ? 'ar'
          : this.language() === 'fr'
            ? 'ar'
            : 'fr';
    this.language.set(next);
    queueMicrotask(() => document.getElementById(`news-tab-${next}`)?.focus());
  }

  protected chooseMode(mode: Mode): void {
    this.mode.set(mode);
    this.message.set(null);
  }

  /** Barre d'outils : entoure la sélection de la syntaxe Markdown (ou insère un modèle). */
  protected format(language: Language, tool: 'bold' | 'italic' | 'list' | 'link'): void {
    const area = this.bodies().find(
      (b) => b.nativeElement.dataset['language'] === language,
    )?.nativeElement;
    if (!area) {
      return;
    }
    const control = this.control('body', language);
    const result = wrapSelection(control.value, area.selectionStart, area.selectionEnd, tool);
    control.setValue(result.text);
    control.markAsDirty();
    queueMicrotask(() => {
      area.focus();
      area.setSelectionRange(result.start, result.end);
    });
  }

  protected async previewBody(): Promise<void> {
    try {
      this.bodyPreview.set(
        await this.service.renderBody(this.control('body', this.language()).value),
      );
    } catch (e) {
      this.error.set(messageError(e));
    }
  }

  /** « Enregistrer » : version de travail seulement, le site ne change pas. */
  protected async save(): Promise<void> {
    await this.run(async () => {
      const saved = await this.persist();
      this.message.set(
        this.online()
          ? 'Modifications enregistrées. Le site ne changera qu’après « Publier ».'
          : 'Actualité enregistrée.',
      );
      return saved;
    });
  }

  /** Bouton principal : publier, programmer, dépublier ou enregistrer selon le statut choisi. */
  protected async primary(): Promise<void> {
    if (this.mode() === 'DRAFT') {
      if (this.online()) {
        this.unpublishDialog()?.open();
      } else {
        await this.save();
      }
      return;
    }
    await this.run(async () => {
      let saved = await this.persist();
      if (this.mode() === 'SCHEDULED') {
        const local = this.form.controls.scheduledFor.value;
        if (!local) {
          this.fieldErrors.set({
            scheduledFor: 'La date et l’heure de publication sont obligatoires',
          });
          return saved;
        }
        saved = await this.service.schedule(saved.id, saved.version, localToInstant(local));
        this.message.set(
          `Actualité programmée : elle sera publiée le ${local.replace('T', ' à ')}.`,
        );
      } else if (saved.hasDraft || saved.status === 'SCHEDULED') {
        saved = await this.service.act(saved.id, 'publish', saved.version);
        this.message.set('Actualité publiée. Elle apparaît sur le site dans la minute.');
      } else {
        this.message.set('Rien à publier : le site est déjà à jour.');
      }
      return saved;
    });
  }

  protected async unschedule(): Promise<void> {
    await this.act('unschedule', 'Programmation annulée : l’actualité est un brouillon.');
  }

  protected async discard(): Promise<void> {
    await this.act('discard-draft', 'Modifications abandonnées : la version en ligne est reprise.');
  }

  protected askDelete(): void {
    this.deleteDialog()?.open();
  }

  protected async unpublish(): Promise<void> {
    this.unpublishDialog()?.close();
    await this.act('unpublish', 'Actualité retirée du site : sa page n’existe plus.');
  }

  protected async remove(): Promise<void> {
    this.deleteDialog()?.close();
    const current = this.news();
    if (!current) {
      return;
    }
    await this.run(async () => {
      await this.service.delete(current.id);
      this.service.notifyChange();
      await this.router.navigate(['/news']);
      return null;
    });
  }

  // ------------------------------------------------------------------------------------------------------------------

  private async act(
    action: 'unpublish' | 'unschedule' | 'discard-draft',
    done: string,
  ): Promise<void> {
    const current = this.news();
    if (!current) {
      return;
    }
    await this.run(async () => {
      const saved = await this.service.act(current.id, action, current.version);
      this.message.set(done);
      return saved;
    });
  }

  /** Crée ou enregistre, puis remplace l'écran par la réponse. */
  private async persist(): Promise<NewsAdmin> {
    const current = this.news();
    const input = this.input(current?.version ?? null);
    if (!current) {
      const created = await this.service.create(input);
      // Même route pour « new » et « :id » (app.routes.ts) : l'éditeur n'est pas recréé, il garde la saisie.
      this.news.set(created);
      await this.router.navigate(['/news', created.id], { replaceUrl: true });
      return created;
    }
    return this.service.save(current.id, input);
  }

  private async run(work: () => Promise<NewsAdmin | null>): Promise<void> {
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
        this.apply(result);
      }
      this.service.notifyChange();
    } catch (e) {
      const conflict = conflictOf(e);
      this.fieldErrors.set(errorsFields(e));
      this.error.set(conflict ? conflictMessage(conflict, 'cette actualité') : messageError(e));
      const current = this.news();
      if (current && !conflict) {
        // Une étape a pu réussir (enregistrement) avant l'échec (publication) : on relit l'état réel, en gardant le
        // statut choisi et la date saisie pour corriger (l'erreur reste sous le champ, ex. date passée).
        const mode = this.mode();
        const scheduledFor = this.form.controls.scheduledFor.value;
        this.apply(await this.service.read(current.id).catch(() => current));
        this.mode.set(mode);
        this.form.controls.scheduledFor.setValue(scheduledFor);
      }
    } finally {
      this.busy.set(false);
    }
  }

  private input(version: number | null): NewsInput {
    const v = this.form.getRawValue();
    const text = (p: { fr: string; ar: string }) => ({ fr: p.fr || null, ar: p.ar || null });
    return {
      version,
      coverId: this.media()?.id ?? null,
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
    try {
      this.apply(await this.service.read(id));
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
    const target = this.ready() ? 'news-editor-heading' : 'button-retry';
    afterNextRender(() => document.getElementById(target)?.focus(), { injector: this.injector });
  }

  private reset(): void {
    this.news.set(null);
    this.message.set(null);
    this.error.set(null);
    this.fieldErrors.set({});
    this.media.set(null);
    this.share.set(null);
    this.mode.set('DRAFT');
    this.form.reset({ displayDate: new Date().toISOString().slice(0, 10) });
  }

  private apply(news: NewsAdmin): void {
    this.news.set(news);
    const w = news.working;
    this.form.reset({
      displayDate: w.displayDate ?? '',
      scheduledFor: news.scheduledFor ? instantToLocal(news.scheduledFor) : '',
      title: { fr: w.title.fr ?? '', ar: w.title.ar ?? '' },
      summary: { fr: w.summary.fr ?? '', ar: w.summary.ar ?? '' },
      body: { fr: w.body.fr ?? '', ar: w.body.ar ?? '' },
    });
    this.mode.set(
      news.status === 'SCHEDULED' ? 'SCHEDULED' : news.status === 'DRAFT' ? 'DRAFT' : 'PUBLISHED',
    );
    void this.loadCover(w.coverId);
    void this.service
      .sharePreview(news.id, 'fr')
      .then((p) => this.share.set(p))
      .catch(() => this.share.set(null));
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
