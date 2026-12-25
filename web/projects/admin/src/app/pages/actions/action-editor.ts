import { Location } from '@angular/common';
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
import { CountedField, Media, MediaPicker, MediaService, UiIcon, UiSegmentedTabs, UiTab } from 'ui';
import { messageError } from '../../auth/errors';
import { SessionService } from '../../auth/session.service';
import { Conflict, conflictOf, errorsFields } from '../../shared/api-errors';
import { BoConfirmDialog } from '../../shared/bo-confirm-dialog';
import { BoPublicationHeader } from '../../shared/bo-publication-header';
import { BoPublishBar } from '../../shared/bo-publish-bar';
import {
  ActionAdmin,
  ActionContent,
  ActionResult,
  BilingualText,
  LIMITS,
  Language,
  SchoolYearOption,
  TEXT_FIELDS,
  TextField,
  Warning,
} from './actions.models';
import { ActionsService } from './actions.service';
import { revisionDate } from './revision-summary';
import { schoolYearLabel, schoolYearOf } from './school-year';

type TextGroup = FormGroup<{ fr: FormControl<string>; ar: FormControl<string> }>;
type ResultGroup = FormGroup<{
  admitted: FormControl<string>;
  total: FormControl<string>;
  labelFr: FormControl<string>;
  labelAr: FormControl<string>;
}>;

const LANGUAGES: readonly Language[] = ['fr', 'ar'];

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

/** Blancs réduits, NFC, espaces de bord retirés ; vide → `null` (même nettoyage que l'API, pour comparer). */
function clean(text: string | null | undefined): string | null {
  const own = (text ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
  return own === '' ? null : own;
}

/** Entier positif ou nul saisi en chiffres ; sinon `null` (l'API répond alors « Nombre entier attendu »). */
function integer(text: string): number | null {
  const own = text.trim();
  return /^\d{1,9}$/.test(own) ? Number(own) : null;
}

function textGroup(): TextGroup {
  return new FormGroup({
    fr: new FormControl('', { nonNullable: true }),
    ar: new FormControl('', { nonNullable: true }),
  });
}

/**
 * Création et modification d'une action (maquettes `BO-Mobile-Action` et panneau droit de `BO-PC-Actions`) : photo,
 * date et année scolaire, lieu / titre / description / mention courte en français et en arabe, 0 à 4 résultats, mise en
 * avant ; cycle Enregistrer / Aperçu / Publier, dépublication, suppression (administrateurs). Au téléphone : onglets
 * FR / AR ; sur ordinateur : colonnes FR | AR côte à côte.
 */
@Component({
  selector: 'bo-action-editor',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    CountedField,
    MediaPicker,
    UiIcon,
    UiSegmentedTabs,
    BoPublicationHeader,
    BoPublishBar,
    BoConfirmDialog,
  ],
  templateUrl: './action-editor.html',
})
export class ActionEditor {
  private readonly service = inject(ActionsService);
  private readonly mediaService = inject(MediaService);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly confirmPublication = viewChild.required<BoConfirmDialog>('confirmPublication');
  private readonly confirmDeletion = viewChild.required<BoConfirmDialog>('confirmDeletion');
  private readonly confirmLeave = viewChild.required<BoConfirmDialog>('confirmLeave');

  /** Identifiant de l'action (paramètre de route) ; absent pour une nouvelle action. */
  readonly id = input<string | undefined>(undefined);

  protected readonly languages = LANGUAGES;
  protected readonly textFields = TEXT_FIELDS;
  protected readonly textLabels = TEXT_LABELS;
  protected readonly limits = LIMITS;

  readonly wide = signal(false);
  /** À partir de 1024 px (en-tête d'ordinateur) ; `wide` (1280 px) règle les colonnes du formulaire. */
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
  readonly media = signal<Media | null>(null);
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

  /** Case « Mettre en avant » : le recadrage propose alors aussi le grand format 16:9 (SPEC 003.1). */
  protected readonly featured = computed(() => {
    this.revision(); // relu à chaque saisie
    return this.form.controls.featured.value;
  });
  protected readonly isNew = computed(() => !this.id());
  private readonly location = inject(Location);
  /** Adresse réelle du lien « Historique » (clic droit, nouvel onglet) ; le clic simple passe par `openHistory`. */
  protected readonly historyHref = computed(() =>
    this.location.prepareExternalUrl(
      this.router.serializeUrl(this.router.createUrlTree(['/actions', this.id() ?? '', 'history'])),
    ),
  );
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

  protected readonly resultRows = computed(() => {
    this.revision();
    return [...this.form.controls.results.controls];
  });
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
    return { filled, total, complete: filled === total };
  });

  protected readonly languageTabs = computed<UiTab[]>(() => [
    { value: 'fr', label: 'Français', lang: 'fr' },
    {
      value: 'ar',
      label: 'العربية',
      lang: 'ar',
      marker: this.completeness().complete ? null : 'Traduction incomplète',
    },
  ]);
  protected readonly panelOf = () => 'action-panel';

  /** Libellés lisibles des champs arabes vides de la version enregistrée (confirmation de publication). */
  protected readonly emptyArLabels = computed(() =>
    (this.action()?.emptyArFields ?? []).map((field) => this.fieldLabel(field)),
  );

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
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const query = window.matchMedia('(min-width: 80rem)');
      const follow = (e: { matches: boolean }) => this.wide.set(e.matches);
      follow(query);
      query.addEventListener('change', follow);
      inject(DestroyRef).onDestroy(() => query.removeEventListener('change', follow));
      // Bascule téléphone / ordinateur (1024 px) : « Historique » et la suppression changent de place (balisage
      // différent, mêmes identifiants), voir BO-Mobile-Action et BO-PC-Actions.
      const desktopQuery = window.matchMedia('(min-width: 64rem)');
      const followDesktop = (e: { matches: boolean }) => this.desktop.set(e.matches);
      followDesktop(desktopQuery);
      desktopQuery.addEventListener('change', followDesktop);
      inject(DestroyRef).onDestroy(() => desktopQuery.removeEventListener('change', followDesktop));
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
        this.announceRestoration();
      } else {
        this.action.set(null);
        this.apply(this.emptyContent(list.currentSchoolYear));
      }
    } catch (e) {
      this.error.set(messageError(e));
      // Rechargement de l'action déjà affichée : elle reste modifiable.
      this.failed.set(!this.action());
    } finally {
      this.loading.set(false);
    }
  }

  /** « Réessayer » disparaît pendant le chargement : le focus y revient en cas d'échec, sinon il passe au formulaire. */
  protected async retry(): Promise<void> {
    await this.load();
    this.focusLater(this.failed() ? 'button-retry' : 'action-photo-heading');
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

  protected async reload(): Promise<void> {
    await this.load();
  }

  protected yearLabel(start: number): string {
    return schoolYearLabel(start);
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

  protected labelOf(field: TextField, language: Language): string {
    const label = TEXT_LABELS[field][language];
    if (this.wide()) {
      return `${TEXT_LABELS[field].fr}, ${language === 'fr' ? 'français' : 'arabe'}`;
    }
    return field === 'shortNote' && language === 'fr' ? `${label} (facultatif)` : label;
  }

  protected fieldLabel(path: string): string {
    const match = /^results\[(\d+)\]/.exec(path);
    if (match) {
      return `Résultat ${Number(match[1]) + 1}`;
    }
    const field = path.split('.')[0] as TextField;
    return TEXT_LABELS[field]?.fr ?? path;
  }

  // --- Photo --------------------------------------------------------------------------------------------------------

  protected choosePhoto(media: Media | null): void {
    this.media.set(media);
  }

  // --- Résultats ----------------------------------------------------------------------------------------------------

  protected addResult(): void {
    if (!this.canAddResult()) {
      return;
    }
    this.form.controls.results.push(
      this.resultGroup({ admitted: null, total: null, label: { fr: null, ar: null } }),
    );
    this.focusLater(this.fieldId(`results[${this.resultRows().length - 1}].admitted`));
  }

  protected removeResult(index: number): void {
    const list = this.form.controls.results;
    list.removeAt(index);
    this.errors.set({});
    this.announce('Résultat supprimé.');
    const next = Math.min(index, list.length - 1);
    this.focusLater(next >= 0 ? `action-results-${next}-remove` : 'action-add-result');
  }

  protected moveResult(index: number, delta: -1 | 1): void {
    const list = this.form.controls.results;
    const target = index + delta;
    if (target < 0 || target >= list.length) {
      return;
    }
    const control = list.at(index);
    list.removeAt(index, { emitEvent: false });
    list.insert(target, control);
    this.errors.set({});
    this.announce(`Résultat déplacé en position ${target + 1} sur ${list.length}.`);
    this.focusLater(`action-results-${target}-${delta < 0 ? 'up' : 'down'}`);
  }

  // --- Cycle Enregistrer / Aperçu / Publier -------------------------------------------------------------------------

  protected async save(event?: Event): Promise<void> {
    event?.preventDefault();
    if (this.busy() || this.loading()) {
      return;
    }
    this.busy.set(true);
    try {
      if (await this.persist()) {
        this.message.set('Version de travail enregistrée. Le site n’a pas changé.');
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
      if (!(await this.saveIfUpdated())) {
        return;
      }
      const action = this.action();
      // Confirmation seulement si la publication peut aboutir : sinon l'API liste tout de suite ce qui manque.
      if (action && action.working.title.ar && action.emptyArFields.length > 0) {
        this.confirmPublication().open(); // arabe incomplet (FR-012)
        return;
      }
      await this.executePublication();
    } finally {
      this.busy.set(false);
    }
  }

  protected async publishAnyway(): Promise<void> {
    if (this.busy()) {
      return;
    }
    this.confirmPublication().close();
    this.busy.set(true);
    try {
      await this.executePublication();
    } finally {
      this.busy.set(false);
    }
  }

  /** « Compléter l'arabe » : ferme la confirmation et place le focus sur le premier champ arabe vide. */
  protected completeArabic(): void {
    this.confirmPublication().close();
    const field = this.action()?.emptyArFields[0];
    if (field) {
      this.languageActive.set('ar');
      this.focusLater(this.fieldId(`${field}.ar`));
    }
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
      this.message.set('Action dépubliée : elle n’est plus sur le site et redevient un brouillon.');
      this.service.notifyChange();
    } catch (e) {
      this.processError(e);
    } finally {
      this.busy.set(false);
    }
  }

  /**
   * Lien « Historique » : s'il y a une saisie non enregistrée, « Quitter sans enregistrer ? » est demandé d'abord
   * (SPEC 006.2, FR-011) ; sinon on y va directement. Pendant le chargement, le formulaire est masqué : il n'y a rien à
   * perdre, et l'adresse de la page suffit à désigner l'action (SPEC 029). De même après un chargement en échec.
   */
  protected openHistory(event: MouseEvent): void {
    // Ctrl/Cmd/Maj + clic ou clic du milieu : le navigateur ouvre l'adresse lui-même (nouvel onglet, fenêtre).
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) {
      return;
    }
    event.preventDefault();
    if (!this.loading() && this.action() && this.isUpdated()) {
      this.confirmLeave().open();
      return;
    }
    void this.goToHistory();
  }

  protected async goToHistory(): Promise<void> {
    this.confirmLeave().close();
    const id = this.id();
    if (id) {
      await this.router.navigate(['/actions', id, 'history']);
    }
  }

  protected askDeletion(): void {
    this.confirmDeletion().open();
  }

  protected async deleteAction(): Promise<void> {
    if (this.busy() || !this.action()) {
      return;
    }
    this.confirmDeletion().close();
    this.busy.set(true);
    try {
      await this.service.delete(this.action()!.id);
      this.service.notifyChange();
      await this.router.navigate(['/actions']);
    } catch (e) {
      this.error.set(messageError(e));
    } finally {
      this.busy.set(false);
    }
  }

  private async executePublication(): Promise<void> {
    this.clearMessages();
    try {
      const result = await this.service.publish(this.action()!.id, this.action()!.version);
      this.action.set(result.action);
      this.apply(result.action.working);
      this.warnings.set(result.warnings);
      const unfeatured =
        result.unfeatured.length > 0
          ? ` « ${result.unfeatured.join(' », « ')} » n’est plus mise en avant.`
          : '';
      this.message.set(`Action publiée. Le site l’affiche dans la minute.${unfeatured}`);
      this.service.notifyChange();
    } catch (e) {
      this.processError(e, 'publication');
    }
  }

  private async saveIfUpdated(): Promise<boolean> {
    return this.isUpdated() ? this.persist() : true;
  }

  private async persist(): Promise<boolean> {
    this.clearMessages();
    try {
      const current = this.action();
      const content = this.contentEntered();
      const saved = current
        ? await this.service.save(current.id, { version: current.version, ...content })
        : await this.service.create(content);
      this.action.set(saved);
      this.apply(saved.working);
      this.service.notifyChange();
      if (!current) {
        // Nouvelle action : l'adresse devient la sienne (le rechargement de l'écran garde la saisie enregistrée).
        await this.router.navigate(['/actions', saved.id], { replaceUrl: true });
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

  /** Focus sur le premier champ en erreur, dans l'ordre de l'écran ; ouvre au besoin l'onglet de sa langue. */
  private focusFirstError(fields: Record<string, string>): void {
    const order = [
      'photoId',
      ...TEXT_FIELDS.flatMap((f) => [`${f}.fr`, `${f}.ar`]),
      'date',
      'schoolYear',
      'results',
    ];
    const rank = (path: string) => {
      const index = order.indexOf(path);
      return index >= 0 ? index : 100 + Number(/\[(\d+)\]/.exec(path)?.[1] ?? 0);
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
        ? 'action-photo-heading'
        : first === 'results'
          ? 'action-add-result'
          : this.fieldId(first);
    this.focusLater(target);
  }

  protected isUpdated(): boolean {
    const server = this.action();
    return (
      !server ||
      JSON.stringify(this.normalized(this.contentEntered())) !==
        JSON.stringify(this.normalized(server.working))
    );
  }

  /** Saisie telle que l'API l'attend, résultats dans l'ordre de l'écran. */
  protected contentEntered(): ActionContent {
    const v = this.form.getRawValue();
    const bilingual = (g: { fr: string; ar: string }): BilingualText => ({ fr: g.fr, ar: g.ar });
    return {
      photoId: this.media()?.id ?? null,
      date: v.date === '' ? null : v.date,
      schoolYear: v.schoolYear === '' ? null : Number(v.schoolYear),
      title: bilingual(v.title),
      place: bilingual(v.place),
      description: bilingual(v.description),
      shortNote: bilingual(v.shortNote),
      featured: v.featured,
      results: v.results.map((r) => ({
        admitted: integer(r.admitted),
        total: integer(r.total),
        label: { fr: r.labelFr, ar: r.labelAr },
      })),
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
        admitted: r.admitted,
        total: r.total,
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
    void this.loadPhoto(content.photoId);
    this.revision.update((n) => n + 1);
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
    try {
      this.media.set(await this.mediaService.read(photoId));
    } catch {
      this.media.set(null);
    }
  }

  private resultGroup(r: ActionResult): ResultGroup {
    return new FormGroup({
      admitted: new FormControl(r.admitted === null ? '' : String(r.admitted), {
        nonNullable: true,
      }),
      total: new FormControl(r.total === null ? '' : String(r.total), { nonNullable: true }),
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
