import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DestroyRef,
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
import { FormArray, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  CountedField,
  Media,
  MediaPicker,
  MediaService,
  UiActionCard,
  UiBadge,
  UiChoice,
  UiChoiceChips,
  UiIcon,
  UiSegmentedTabs,
  UiTab,
  actionWhere,
} from 'ui';
import { messageError } from '../../auth/errors';
import { SessionService } from '../../auth/session.service';
import { Conflict, conflictOf, errorsFields } from '../../shared/api-errors';
import { HasUnsavedChanges, warnBeforeUnload } from '../../shared/unsaved-changes';
import { arPublishable, clean, missingForPublication, previewCard } from './action-content';
import { ActionDeleteDialog } from './action-delete-dialog';
import {
  ActionAdmin,
  ActionContent,
  ActionResult,
  BilingualText,
  LIMITS,
  Language,
  STATUS_LABELS,
  SchoolYearOption,
  TEXT_FIELDS,
  TextField,
  Warning,
  statusTone,
} from './actions.models';
import { ActionsService } from './actions.service';
import { revisionDate } from './revision-summary';
import { schoolYearLabel, schoolYearOf } from './school-year';
import { CropPreview } from '../../shared/crop-preview';
import { SidebarState } from '../../layout/sidebar-state';
import { UndoToast } from '../../shared/undo-toast';

type TextGroup = FormGroup<{ fr: FormControl<string>; ar: FormControl<string> }>;
type ResultGroup = FormGroup<{
  value: FormControl<string>;
  labelFr: FormControl<string>;
  labelAr: FormControl<string>;
}>;

/** Rendu montré au téléphone : la carte du site sur téléphone ou sur ordinateur. */
type Screen = 'phone' | 'desktop';
/** Choix « Statut » de l'ordinateur : ce que fera le bouton principal. */
type Target = 'DRAFT' | 'PUBLISHED';

const EMPTY_RESULT: ActionResult = { value: null, label: { fr: null, ar: null } };

/** Libellés des champs textuels, en français et en arabe (onglet AR de `BO-Mobile-Action`). */
const TEXT_LABELS: Record<TextField, { fr: string; ar: string; limit: number; rows: number }> = {
  title: { fr: 'Titre', ar: 'العنوان', limit: LIMITS.title, rows: 2 },
  place: { fr: 'Lieu', ar: 'المكان', limit: LIMITS.place, rows: 1 },
  description: { fr: 'Description', ar: 'الوصف', limit: LIMITS.description, rows: 4 },
  shortNote: { fr: 'Mention courte', ar: 'ملاحظة قصيرة', limit: LIMITS.shortNote, rows: 1 },
};

const FORMAT_TIME = new Intl.DateTimeFormat('fr-FR', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Africa/Nouakchott',
});

function textGroup(): TextGroup {
  return new FormGroup({
    fr: new FormControl('', { nonNullable: true }),
    ar: new FormControl('', { nonNullable: true }),
  });
}

/**
 * Création et modification d'une action avec la carte du site en aperçu direct (SPEC 006.3 ; maquettes `BO-PC-Action` et
 * `BO-Mobile-Action`). Ordinateur : textes à gauche, statut, photo et aperçu à droite, un seul bouton principal selon
 * le statut choisi. Téléphone : une colonne, « Enregistrer » et « Publier » dans la barre du bas. Une langue à la fois.
 */
@Component({
  selector: 'bo-action-editor',
  imports: [
    CropPreview,
    NgTemplateOutlet,
    ReactiveFormsModule,
    RouterLink,
    CountedField,
    MediaPicker,
    UiActionCard,
    UiBadge,
    UiChoiceChips,
    UiIcon,
    UiSegmentedTabs,
    ActionDeleteDialog,
  ],
  templateUrl: './action-editor.html',
})
export class ActionEditor implements HasUnsavedChanges {
  private readonly service = inject(ActionsService);
  private readonly mediaService = inject(MediaService);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly picker = viewChild(MediaPicker);
  private readonly deletion = viewChild(ActionDeleteDialog);

  /** Identifiant de l'action (paramètre de route) ; absent pour une nouvelle action. */
  readonly id = input<string | undefined>(undefined);

  protected readonly textFields = TEXT_FIELDS;
  protected readonly limits = LIMITS;
  protected readonly statusLabels = STATUS_LABELS;

  /** À partir de 1024 px : deux colonnes et un seul bouton principal (balisage différent). */
  readonly desktop = signal(false);
  readonly action = signal<ActionAdmin | null>(null);
  readonly schoolYears = signal<SchoolYearOption[]>([]);
  readonly loading = signal(true);
  /** Contenu demandé non chargé : ni formulaire ni boutons, car enregistrer créerait une deuxième action (SPEC 006). */
  readonly failed = signal(false);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly warnings = signal<Warning[]>([]);
  readonly conflict = signal<Conflict | null>(null);
  readonly errors = signal<Record<string, string>>({});
  readonly languageActive = signal<Language>('fr');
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
      eyebrow: actionWhere(value.place[language], value.date, language),
      detail: value.description[language],
      note: value.shortNote[language],
    });
    return { fr: text('fr'), ar: text('ar') };
  }

  readonly media = signal<Media | null>(null);
  /** Photo de la saisie : connue avant que le média soit relu, et gardée s'il ne peut pas l'être. */
  private readonly photoId = signal<string | null>(null);
  /** Contenu enregistré (ou vide pour une nouvelle action), auquel la saisie est comparée. */
  private readonly saved = signal<ActionContent | null>(null);
  readonly target = signal<Target>('DRAFT');
  readonly screen = signal<Screen>('phone');
  /** Position à l'écran des chiffres envoyés : les lignes vides ne partent pas, les erreurs de l'API les ignorent. */
  private sentRows: number[] = [];
  readonly announcement = signal('');
  /** L'année a été choisie à la main : la date ne la change plus. */
  private yearChosen = false;
  private readonly revision = signal(0);

  readonly form = new FormGroup({
    date: new FormControl('', { nonNullable: true }),
    schoolYear: new FormControl('', { nonNullable: true }),
    title: textGroup(),
    place: textGroup(),
    description: textGroup(),
    shortNote: textGroup(),
    featured: new FormControl(false, { nonNullable: true }),
    results: new FormArray<ResultGroup>([]),
  });

  /** Saisie en cours, telle que l'API la recevrait. */
  protected readonly content = computed(() => {
    this.revision(); // relue à chaque saisie
    return this.contentEntered();
  });
  protected readonly featured = computed(() => this.content().featured);
  /** Vrai s'il y a une saisie non enregistrée. */
  protected readonly updated = computed(() => {
    const saved = this.saved();
    return (
      !!saved &&
      JSON.stringify(this.normalized(this.content())) !== JSON.stringify(this.normalized(saved))
    );
  });
  protected readonly isNew = computed(() => !this.id());
  /** « Salou Camara · Hier à 18:40 » (carte « Dernière modification » du téléphone). */
  protected readonly lastModification = computed(() => {
    const action = this.action();
    if (!action?.updatedAt) {
      return 'Aucune modification enregistrée';
    }
    const when = revisionDate(action.updatedAt);
    return action.updatedBy ? `${action.updatedBy} · ${when}` : when;
  });
  protected readonly canDelete = computed(
    () => this.session.isAdmin() && !this.isNew() && !!this.action(),
  );
  protected readonly online = computed(() => {
    const status = this.action()?.status;
    return status === 'PUBLISHED' || status === 'PUBLISHED_MODIFIED';
  });

  protected readonly tone = computed(() => statusTone(this.action()?.status ?? 'DRAFT'));
  protected readonly targets: readonly UiChoice[] = [
    { value: 'DRAFT', label: 'Brouillon' },
    { value: 'PUBLISHED', label: 'Publié' },
  ];
  protected readonly screens: readonly UiTab[] = [
    { value: 'phone', label: 'Téléphone' },
    { value: 'desktop', label: 'Ordinateur' },
  ];

  /** Élément français qui empêche de publier (FR-005) ; l'API applique la même règle. */
  protected readonly missing = computed(() => {
    const photoId = this.photoId();
    const media = this.media();
    const alt =
      media?.id === photoId
        ? media?.altFr
        : this.action()?.working.photoId === photoId
          ? this.action()?.photo?.alt
          : undefined;
    return missingForPublication(this.content(), alt);
  });
  /** Raison écrite près du bouton qui ne peut pas agir (FR-007) ; `null` : il peut. */
  protected readonly saveReason = computed(() => (this.updated() ? null : 'Aucune modification'));
  protected readonly publishReason = computed(
    () =>
      this.missing()?.reason ??
      (this.action()?.status === 'PUBLISHED' && !this.updated() ? 'Aucune modification' : null),
  );
  /** Ordinateur : un seul bouton, selon le statut choisi (US1-3). */
  protected readonly mainLabel = computed(() =>
    this.target() === 'DRAFT'
      ? 'Enregistrer le brouillon'
      : this.online()
        ? 'Publier les modifications'
        : 'Publier',
  );
  protected readonly mainReason = computed(() =>
    this.target() === 'DRAFT' ? this.saveReason() : this.publishReason(),
  );
  /** Avertissement avant publication (FR-006) ; rien tant que l'action n'a pas de titre. */
  protected readonly arHidden = computed(
    () => !!clean(this.content().title.fr) && !arPublishable(this.content()),
  );
  protected readonly frComplete = computed(
    () => !!clean(this.content().title.fr) && !!clean(this.content().description.fr),
  );

  /** Carte du site pour la saisie en cours, dans la langue de l'onglet (US1-2). */
  protected readonly card = computed(() =>
    previewCard(this.content(), this.media(), this.languageActive()),
  );
  /** La colonne de droite n'a que la place d'une carte normale (planche PC) ; la une est dite sous la carte. */
  protected readonly cardAlone = computed(() => ({ ...this.card(), featured: false }));
  protected readonly year = computed(() => {
    const year = this.content().schoolYear;
    return year === null ? '' : schoolYearLabel(year);
  });

  protected readonly resultRows = computed(() => {
    this.revision();
    return [...this.form.controls.results.controls];
  });
  /** La planche PC n'a pas de suppression : elle n'apparaît que pour retirer un quatrième chiffre hérité. */
  protected readonly removable = computed(
    () => !this.desktop() || this.resultRows().length > LIMITS.results,
  );
  protected readonly canAddResult = computed(() => this.resultRows().length < LIMITS.results);

  /** Complétude de l'arabe de la saisie en cours : champs textuels dont le français est rempli (FR-011). */
  protected readonly completeness = computed(() => {
    this.revision();
    let total = 0;
    let filled = 0;
    for (const field of TEXT_FIELDS) {
      const group = this.form.controls[field].controls;
      if (clean(group.fr.value)) {
        total++;
        if (clean(group.ar.value)) {
          filled++;
        }
      }
    }
    const titled = !!clean(this.form.controls.title.controls.ar.value);
    return { filled, total, complete: titled && filled === total };
  });

  protected readonly languageTabs = computed<UiTab[]>(() => [
    { value: 'fr', label: 'Français', lang: 'fr' },
    {
      value: 'ar',
      // Téléphone : le compte est dans l'onglet (planche « العربية · 3/4 »).
      label:
        this.desktop() || this.completeness().complete
          ? 'العربية'
          : `العربية · ${this.completeness().filled}/${this.completeness().total}`,
      lang: 'ar',
      marker: this.completeness().complete ? null : 'Traduction incomplète',
    },
  ]);
  protected readonly panelOf = () => 'action-panel';
  protected readonly previewPanelOf = () => 'action-preview';

  /** Message de conflit de la maquette : « Cette action a été modifiée par Salou à 18:40. Recharger ? » */
  protected readonly conflictText = computed(() => {
    const c = this.conflict();
    if (!c) {
      return null;
    }
    const who = c.updatedBy ? ` par ${c.updatedBy}` : '';
    const when = c.updatedAt ? ` à ${FORMAT_TIME.format(new Date(c.updatedAt))}` : '';
    return `Cette action a été modifiée${who}${when}. Recharger ?`;
  });

  constructor() {
    warnBeforeUnload(() => this.hasUnsavedChanges());
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const query = window.matchMedia('(min-width: 64rem)');
      const follow = (e: { matches: boolean }) => {
        this.desktop.set(e.matches);
        this.fitRows();
      };
      follow(query);
      query.addEventListener('change', follow);
      inject(DestroyRef).onDestroy(() => query.removeEventListener('change', follow));
    }
    this.form.valueChanges.subscribe(() => this.revision.update((n) => n + 1));
    // La date préremplit l'année scolaire, tant que l'année n'a pas été choisie à la main (US1.6).
    this.form.controls.date.valueChanges.subscribe((date) => {
      const year = schoolYearOf(date);
      if (!this.yearChosen && year !== null && this.schoolYears().some((y) => y.start === year)) {
        this.form.controls.schoolYear.setValue(String(year), { emitEvent: false });
      }
    });
    // Chaque changement de route (autre action, nouvelle action) recharge l'écran.
    effect(() => {
      const id = this.id();
      untracked(() => {
        // Après la création, l'adresse prend l'identifiant de l'action déjà affichée : rien à recharger.
        if (!id || this.action()?.id !== id) {
          void this.load(id);
        }
      });
    });
  }

  protected async load(id = this.id()): Promise<void> {
    this.loading.set(true);
    this.failed.set(false);
    this.saved.set(null); // rien à perdre pendant le chargement
    if (this.action()?.id !== id) {
      this.action.set(null); // l'action affichée avant n'est pas celle demandée
    }
    this.error.set(null);
    this.message.set(null);
    this.warnings.set([]);
    this.errors.set({});
    this.conflict.set(null);
    try {
      const list = await this.service.list();
      this.schoolYears.set(list.schoolYears);
      if (id) {
        const action = await this.service.read(id);
        this.action.set(action);
        this.apply(action.working);
        this.target.set(action.status === 'DRAFT' ? 'DRAFT' : 'PUBLISHED');
        this.announceRestoration();
        this.announceRefusedPublication();
      } else {
        this.action.set(null);
        this.apply(this.emptyContent(list.currentSchoolYear));
        this.target.set('DRAFT');
      }
    } catch (e) {
      this.error.set(messageError(e));
      // Rechargement de l'action déjà affichée : elle reste modifiable.
      this.failed.set(!this.action());
      this.saved.set(this.action()?.working ?? null);
    } finally {
      this.loading.set(false);
    }
  }

  /** « Réessayer » disparaît pendant le chargement : le focus y revient en cas d'échec, sinon il passe au formulaire. */
  protected async retry(): Promise<void> {
    await this.load();
    this.focusLater(this.failed() ? 'button-retry' : 'editor-heading');
  }

  /** Arrivée depuis l'historique après une restauration : la version de travail vient d'être remplacée. */
  private announceRestoration(): void {
    const state = typeof history === 'undefined' ? null : history.state;
    if (state?.restored) {
      this.message.set(
        'Version restaurée dans la version de travail. Rien n’est publié avant « Publier ».',
      );
      this.warnings.set(
        (state.warnings ?? []).map((w: { message: string }) => ({
          field: 'photo',
          message: w.message,
        })),
      );
      history.replaceState({ ...state, restored: false }, '');
    }
  }

  /** Arrivée depuis « Publier » de la fiche alors qu'il manque un élément français (FR-004). */
  private announceRefusedPublication(): void {
    const state = typeof history === 'undefined' ? null : history.state;
    if (state?.publish) {
      this.target.set('PUBLISHED');
      this.showMissing();
      if (this.desktop() && this.missing()) {
        this.error.set(
          `À compléter avant de publier : textes en français et photo (${this.missing()!.reason})`,
        );
      }
      history.replaceState({ ...state, publish: false }, '');
    }
  }

  protected async reload(): Promise<void> {
    await this.load();
  }

  protected chooseYear(): void {
    this.yearChosen = true;
  }

  protected chooseLanguage(language: string): void {
    this.languageActive.set(language as Language);
  }

  // --- Identifiants et erreurs -------------------------------------------------------------------------------------

  /** Identifiant DOM d'un champ à partir de son chemin d'API : `results[2].label.fr` → `action-results-2-label-fr`. */
  protected fieldId(path: string): string {
    return 'action-' + path.replace(/\[(\d+)\]/g, '-$1').replace(/\./g, '-');
  }

  protected errorOf(path: string): string | null {
    return this.errors()[path] ?? null;
  }

  protected text(field: TextField, language: Language): FormControl<string> {
    return this.form.controls[field].controls[language];
  }

  /** Champ arabe vide alors que le français est rempli : signalé en orange (US4). */
  protected missingAr(field: TextField): boolean {
    this.revision();
    const group = this.form.controls[field].controls;
    return !!clean(group.fr.value) && !clean(group.ar.value);
  }

  /** Libellé arabe d'un résultat vide alors que le français est rempli : signalé en orange (FR-011). */
  protected resultMissingAr(index: number): boolean {
    this.revision();
    const group = this.form.controls.results.at(index)?.controls;
    return !!group && !!clean(group.labelFr.value) && !clean(group.labelAr.value);
  }

  protected metaOf(field: TextField): { limit: number; rows: number } {
    return TEXT_LABELS[field];
  }

  protected labelOf(field: TextField): string {
    const language = this.languageActive();
    const label = TEXT_LABELS[field][language];
    return field === 'shortNote' && language === 'fr' ? `${label} (facultatif)` : label;
  }

  // --- Photo --------------------------------------------------------------------------------------------------------

  protected choosePhoto(media: Media | null): void {
    this.media.set(media);
    this.photoId.set(media?.id ?? null);
  }

  // --- Chiffres ------------------------------------------------------------------------------------------------------

  protected addResult(): void {
    if (!this.canAddResult()) {
      return;
    }
    this.form.controls.results.push(this.resultGroup(EMPTY_RESULT));
    this.focusLater(this.fieldId(`results[${this.resultRows().length - 1}].value`));
  }

  protected removeResult(index: number): void {
    const list = this.form.controls.results;
    list.removeAt(index);
    this.errors.set({});
    this.announce('Chiffre supprimé.');
    const next = Math.min(index, list.length - 1);
    this.focusLater(next >= 0 ? `action-results-${next}-remove` : 'action-add-result');
  }

  /** Ordinateur : toujours trois lignes à remplir (planche PC) ; téléphone : seulement les lignes remplies. */
  private fitRows(): void {
    const list = this.form.controls.results;
    if (this.desktop()) {
      while (list.length < LIMITS.results) {
        list.push(this.resultGroup(EMPTY_RESULT), { emitEvent: false });
      }
    } else {
      for (let i = list.length - 1; i >= 0; i--) {
        if (this.isBlank(list.at(i))) {
          list.removeAt(i, { emitEvent: false });
        }
      }
    }
    this.revision.update((n) => n + 1);
  }

  private isBlank(row: ResultGroup): boolean {
    return Object.values(row.getRawValue()).every((text) => clean(text) === null);
  }

  // --- Cycle Enregistrer / Aperçu / Publier -------------------------------------------------------------------------

  /** Bouton principal de l'ordinateur. */
  protected async main(): Promise<void> {
    await (this.target() === 'DRAFT' ? this.save() : this.publish());
  }

  protected async save(event?: Event): Promise<void> {
    event?.preventDefault();
    if (this.busy() || this.loading()) {
      return;
    }
    this.busy.set(true);
    try {
      await this.picker()?.finish();
      if (!this.updated()) {
        this.message.set('Aucune modification à enregistrer.');
      } else if (await this.persist()) {
        this.message.set(
          !this.online()
            ? 'Brouillon enregistré. Le site n’a pas changé.'
            : this.desktop() && this.target() === 'PUBLISHED'
              ? 'Modifications enregistrées, pas encore publiées.'
              : 'Brouillon enregistré. Le site garde la version publiée.',
        );
      }
    } finally {
      this.busy.set(false);
    }
  }

  protected async preview(): Promise<void> {
    if (this.busy() || this.loading()) {
      return;
    }
    this.busy.set(true);
    // Ouverte tout de suite, dans le geste de l'utilisateur : les navigateurs bloquent sinon la fenêtre.
    const popup = window.open('', '_blank');
    try {
      await this.picker()?.finish();
      if (!(await this.saveIfUpdated())) {
        popup?.close();
        return;
      }
      const link = await this.service.linkPreview(this.action()!.id, this.languageActive());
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
      this.busy.set(false);
    }
  }

  protected async publish(): Promise<void> {
    if (this.busy() || this.loading()) {
      return;
    }
    this.busy.set(true);
    try {
      // Une description de photo tout juste tapée compte : elle est enregistrée avant de juger ce qui manque.
      await this.picker()?.finish();
      if (this.missing()) {
        this.clearMessages();
        this.showMissing();
        return;
      }
      if (this.publishReason()) {
        this.message.set('Aucune modification à publier.');
        return;
      }
      if (await this.saveIfUpdated()) {
        await this.executePublication();
      }
    } finally {
      this.busy.set(false);
    }
  }

  /** Dit ce qui manque en français et y place le focus ; rien n'est envoyé. */
  private showMissing(): void {
    const missing = this.missing();
    if (!missing) {
      return;
    }
    this.error.set(`${missing.reason} : à compléter avant de publier.`);
    this.errors.set({ [missing.path]: `${missing.reason}.` });
    this.focusFirstError(this.errors());
  }

  /** « Compléter l'arabe » : ouvre l'onglet arabe sur le premier texte à traduire. */
  protected completeArabic(): void {
    const field = TEXT_FIELDS.find((f) => this.missingAr(f)) ?? 'title';
    this.languageActive.set('ar');
    this.focusLater(this.fieldId(`${field}.ar`));
  }

  protected showPreview(): void {
    const heading = document.getElementById('preview-heading');
    heading?.scrollIntoView?.({ block: 'start' });
    heading?.focus({ preventScroll: true });
  }

  protected async unpublish(): Promise<void> {
    if (this.busy() || !this.action()) {
      return;
    }
    this.busy.set(true);
    this.clearMessages();
    try {
      const action = await this.service.unpublish(this.action()!.id, this.action()!.version);
      this.action.set(action);
      this.apply(action.working);
      this.target.set('DRAFT');
      this.message.set('Action dépubliée : elle n’est plus sur le site et redevient un brouillon.');
      this.service.notifyChange();
      this.focusLater('editor-heading'); // « Dépublier » disparaît avec la mise hors ligne
    } catch (e) {
      this.processError(e);
    } finally {
      this.busy.set(false);
    }
  }

  // --- Quitter ------------------------------------------------------------------------------------------------------

  /** Garde de sortie commune (SPEC 011.3) : liens, menu et retour du navigateur la traversent (FR-008). */
  hasUnsavedChanges(): boolean {
    return this.updated();
  }

  protected askDeletion(): void {
    this.deletion()?.open();
  }

  protected async afterDeletion(): Promise<void> {
    this.saved.set(null); // l'action n'existe plus : rien à enregistrer
    await this.router.navigate(['/actions'], { state: { notice: 'Action supprimée.' } });
  }

  private async executePublication(): Promise<void> {
    this.clearMessages();
    try {
      const result = await this.service.publish(this.action()!.id, this.action()!.version);
      this.action.set(result.action);
      this.apply(result.action.working);
      this.target.set('PUBLISHED');
      this.warnings.set(result.warnings);
      const unfeatured =
        result.unfeatured.length > 0
          ? ` « ${result.unfeatured.join(' », « ')} » n’est plus à la une.`
          : '';
      this.message.set(`Action publiée. Le site l’affiche dans la minute.${unfeatured}`);
      this.service.notifyChange();
    } catch (e) {
      this.processError(e, 'publication');
    }
  }

  private async saveIfUpdated(): Promise<boolean> {
    return this.updated() ? this.persist() : true;
  }

  private async persist(): Promise<boolean> {
    this.clearMessages();
    try {
      const current = this.action();
      const content = this.contentEntered();
      this.sentRows = this.form.controls.results.controls.flatMap((row, i) =>
        this.isBlank(row) ? [] : [i],
      );
      const saved = current
        ? await this.service.save(current.id, { version: current.version, ...content })
        : await this.service.create(content);
      this.action.set(saved);
      this.apply(saved.working);
      this.service.notifyChange();
      if (!current) {
        // Nouvelle action : l'adresse devient la sienne (le rechargement de l'écran garde la saisie enregistrée).
        await this.router.navigate(['/actions', saved.id, 'edit'], { replaceUrl: true });
      }
      return true;
    } catch (e) {
      this.processError(e);
      return false;
    }
  }

  private clearMessages(): void {
    this.message.set(null);
    this.error.set(null);
    this.errors.set({});
    this.conflict.set(null);
    this.warnings.set([]);
  }

  private processError(e: unknown, action: 'save' | 'publication' = 'save'): void {
    const conflict = conflictOf(e, 'Une autre personne a modifié cette action.');
    if (conflict) {
      this.conflict.set(conflict);
      return;
    }
    const fields = this.onScreen(errorsFields(e));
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

  /** Erreurs `results[n]` de l'API ramenées à la ligne de l'écran (les lignes vides n'ont pas été envoyées). */
  private onScreen(fields: Record<string, string>): Record<string, string> {
    return Object.fromEntries(
      Object.entries(fields).map(([path, text]) => [
        path.replace(/^results\[(\d+)\]/, (_, n) => `results[${this.sentRows[+n] ?? n}]`),
        text,
      ]),
    );
  }

  /** Focus sur le premier champ en erreur, dans l'ordre de l'écran ; ouvre au besoin l'onglet de sa langue. */
  private focusFirstError(fields: Record<string, string>): void {
    const texts = TEXT_FIELDS.flatMap((f) => [`${f}.fr`, `${f}.ar`]);
    const order = this.desktop()
      ? [...texts, 'date', 'results', 'schoolYear', 'photoId']
      : ['photoId', 'date', 'schoolYear', ...texts, 'results'];
    const rank = (path: string) => {
      const index = order.indexOf(path);
      return index >= 0
        ? index
        : order.indexOf('results') + 0.1 * (1 + Number(/\[(\d+)\]/.exec(path)?.[1] ?? 0));
    };
    const first = Object.keys(fields).sort((a, b) => rank(a) - rank(b))[0];
    if (!first) {
      return;
    }
    if (first.endsWith('.ar')) {
      this.languageActive.set('ar');
    } else if (first.endsWith('.fr')) {
      this.languageActive.set('fr');
    }
    const target =
      first === 'photoId'
        ? this.media()
          ? 'action-photo-alt-fr'
          : this.desktop()
            ? 'action-photo-choose'
            : 'action-photo-heading'
        : first === 'results'
          ? this.fieldId('results[0].value')
          : this.fieldId(first);
    this.focusLater(target);
  }

  /** Saisie telle que l'API l'attend : chiffres dans l'ordre de l'écran, sans les lignes vides. */
  private contentEntered(): ActionContent {
    const v = this.form.getRawValue();
    const bilingual = (g: { fr: string; ar: string }): BilingualText => ({ fr: g.fr, ar: g.ar });
    return {
      photoId: this.photoId(),
      date: v.date === '' ? null : v.date,
      schoolYear: v.schoolYear === '' ? null : Number(v.schoolYear),
      title: bilingual(v.title),
      place: bilingual(v.place),
      description: bilingual(v.description),
      shortNote: bilingual(v.shortNote),
      featured: v.featured,
      results: v.results
        .filter((_, i) => !this.isBlank(this.form.controls.results.at(i)))
        .map((r) => ({ value: r.value, label: { fr: r.labelFr, ar: r.labelAr } })),
    };
  }

  private normalized(content: ActionContent): unknown {
    const n = (t: BilingualText) => ({ fr: clean(t.fr), ar: clean(t.ar) });
    return {
      photoId: content.photoId,
      date: content.date,
      schoolYear: content.schoolYear,
      title: n(content.title),
      place: n(content.place),
      description: n(content.description),
      shortNote: n(content.shortNote),
      featured: !!content.featured,
      results: content.results.map((r) => ({
        value: clean(r.value),
        label: n(r.label),
      })),
    };
  }

  private emptyContent(year: number): ActionContent {
    const empty = { fr: null, ar: null };
    return {
      photoId: null,
      date: null,
      schoolYear: year,
      title: empty,
      place: empty,
      description: empty,
      shortNote: empty,
      featured: false,
      results: [],
    };
  }

  private apply(content: ActionContent): void {
    this.yearChosen = false;
    const c = this.form.controls;
    c.date.setValue(content.date ?? '', { emitEvent: false });
    c.schoolYear.setValue(content.schoolYear === null ? '' : String(content.schoolYear), {
      emitEvent: false,
    });
    for (const field of TEXT_FIELDS) {
      c[field].setValue(
        { fr: content[field].fr ?? '', ar: content[field].ar ?? '' },
        { emitEvent: false },
      );
    }
    c.featured.setValue(content.featured, { emitEvent: false });
    c.results.clear({ emitEvent: false });
    content.results.forEach((r) => c.results.push(this.resultGroup(r), { emitEvent: false }));
    this.photoId.set(content.photoId);
    this.saved.set(content);
    void this.loadPhoto(content.photoId);
    this.fitRows();
  }

  /** Relit le média de la photo pour le sélecteur (vignette, descriptions) ; rien si c'est déjà lui. */
  private async loadPhoto(photoId: string | null): Promise<void> {
    if (photoId === null) {
      this.media.set(null);
      return;
    }
    if (this.media()?.id === photoId) {
      return;
    }
    this.media.set(null);
    try {
      const media = await this.mediaService.read(photoId);
      if (this.photoId() === photoId) {
        this.media.set(media);
      }
    } catch {
      if (this.photoId() === photoId) {
        this.error.set('La photo n’a pas pu être affichée. Elle reste enregistrée avec l’action.');
      }
    }
  }

  private resultGroup(r: ActionResult): ResultGroup {
    return new FormGroup({
      value: new FormControl(r.value ?? '', { nonNullable: true }),
      labelFr: new FormControl(r.label.fr ?? '', { nonNullable: true }),
      labelAr: new FormControl(r.label.ar ?? '', { nonNullable: true }),
    });
  }

  private announce(text: string): void {
    this.announcement.set('');
    afterNextRender(() => this.announcement.set(text), { injector: this.injector });
  }

  private focusLater(id: string): void {
    afterNextRender(() => document.getElementById(id)?.focus(), { injector: this.injector });
  }
}
