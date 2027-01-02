import { HttpErrorResponse } from '@angular/common/http';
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
import {
  FormArray,
  FormControl,
  FormGroup,
  NonNullableFormBuilder,
  ReactiveFormsModule,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CountedField, UiIcon, UiShareBars, UiShareLine, formatMru } from 'ui';
import { BoConfirmDialog } from '../../shared/bo-confirm-dialog';
import { UndoToast } from '../../shared/undo-toast';
import { cashError } from '../cash/cash.service';
import {
  TransparencyDraft,
  TransparencyEditor as Editor,
  TransparencyStatus,
  TransparencyTexts,
  YearOption,
  longDate,
  pendingDatesNote,
} from './reports.models';
import { ReportsService } from './reports.service';

const MAX_GROUPS = 8;
const LABEL_MAX = 80;
const TEXT_MAX = 400;
/** L'API compare les bailleurs sans tenir compte de la casse. */
const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
type TextKey = keyof TransparencyTexts;

type GroupForm = FormGroup<{
  labelFr: FormControl<string>;
  labelAr: FormControl<string>;
  categoryIds: FormControl<string[]>;
}>;
type TextsForm = FormGroup<Record<TextKey, FormControl<string>>>;

/**
 * Publier la transparence (SPEC 015.2, `BO-Mobile-Transparence` et `BO-PC-Transparence`) : exercice, résumé de ce qui
 * sera publié, bailleurs cités, confirmation. Les réglages de la SPEC 015 (postes de dépenses, textes FR et AR) sont dans
 * des volets, fermés par défaut pour que l'écran reste celui de la planche. La publication porte sur les chiffres affichés : l'API la
 * refuse s'ils ont changé.
 */
@Component({
  selector: 'bo-transparency-editor',
  imports: [
    NgTemplateOutlet,
    ReactiveFormsModule,
    RouterLink,
    BoConfirmDialog,
    CountedField,
    UiIcon,
    UiShareBars,
  ],
  templateUrl: './transparency-editor.html',
})
export class TransparencyEditor {
  private readonly service = inject(ReportsService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly router = inject(Router);
  private readonly toast = inject(UndoToast);
  private readonly injector = inject(Injector);
  private readonly media = matchMedia('(min-width: 64rem)');
  private readonly publishDialog = viewChild<BoConfirmDialog>('publishDialog');
  private readonly unpublishDialog = viewChild.required<BoConfirmDialog>('unpublishDialog');

  readonly year = input.required<string>();
  readonly editor = signal<Editor | null>(null);
  readonly years = signal<YearOption[]>([]);
  readonly statuses = signal<TransparencyStatus[]>([]);
  readonly error = signal<string | null>(null);
  readonly message = signal('');
  readonly stale = signal(false);
  readonly busy = signal(false);
  readonly wide = signal(this.media.matches);
  /** Volet de réglages ouvert (« publication » : aucun). */
  readonly tab = signal('publication');
  /** Confirmation ouverte dans la colonne (ordinateur) ; au téléphone, la feuille modale en tient lieu. */
  readonly confirming = signal(false);

  protected readonly datesNote = pendingDatesNote;
  protected readonly TEXT_MAX = TEXT_MAX;
  protected readonly LABEL_MAX = LABEL_MAX;
  protected readonly MAX_GROUPS = MAX_GROUPS;
  protected readonly SETTINGS = [
    { value: 'expenses', long: 'Postes de dépenses' },
    { value: 'texts', long: 'Textes français et arabes' },
  ];
  protected readonly TEXT_FIELDS: { key: TextKey; label: string; help: string }[] = [
    {
      key: 'intro',
      label: 'Introduction',
      help: '« {exercice} » est remplacé par l’exercice (2025-2026).',
    },
    {
      key: 'directShare',
      label: 'Après le pourcentage',
      help: 'Suit le pourcentage : « 83 % des dépenses… ».',
    },
    {
      key: 'remaining',
      label: 'Après le montant restant',
      help: 'Suit le montant : « 182 000 MRU restent… » ; « {suivant} » = exercice suivant.',
    },
    {
      key: 'remainingNone',
      label: 'S’il ne reste rien',
      help: 'Affiché si les dépenses atteignent les ressources.',
    },
  ];

  readonly form = this.fb.group({
    expenseGroups: this.fb.array<GroupForm>([]),
    directCategoryIds: this.fb.control<string[]>([]),
    hiddenFunders: this.fb.control<string[]>([]),
    fr: this.texts(),
    ar: this.texts(),
  });

  protected readonly computedView = computed(() => this.editor()?.computed ?? null);
  protected readonly published = computed(() => !!this.editor()?.status.publishedAt);
  protected readonly stateLabel = computed(() => {
    const status = this.editor()?.status;
    if (!status?.publishedAt) {
      return 'Aucune version en ligne pour cet exercice.';
    }
    const changed = status.figuresChanged ? ' Les chiffres ont changé depuis.' : '';
    const verb = this.wide() ? '' : 'publiée le ';
    return `Version en ligne : ${verb}${longDate(status.publishedAt.slice(0, 10))}.${changed}`;
  });
  protected readonly arabicReady = computed(
    () => this.computedView()?.languages.includes('ar') ?? false,
  );
  /** Exercices proposés ; celui de l'adresse y figure même sans opération. */
  protected readonly yearOptions = computed<YearOption[]>(() => {
    const e = this.editor();
    const all = this.years();
    return !e || all.some((y) => y.year === e.status.year)
      ? all
      : [{ year: e.status.year, label: e.computed.label, closed: e.status.closed }, ...all];
  });
  protected readonly anyClosed = computed(() => this.yearOptions().some((y) => y.closed));
  /** Exercice plus récent déjà en ligne : le site continuera de le montrer. */
  protected readonly newerOnSite = computed(() => {
    const year = this.editor()?.status.year ?? 0;
    const newer = this.statuses().find((s) => s.onSite && s.year > year);
    return newer ? `${newer.year}-${newer.year + 1}` : null;
  });
  /** Langues de la prochaine publication. */
  protected readonly languages = computed(() =>
    this.arabicReady() ? 'en français et en arabe' : 'en français',
  );
  protected readonly confirmation = computed(() => {
    const status = this.editor()?.status;
    const languages = this.languages();
    const replaced = status?.publishedAt
      ? `Il remplace la version du ${longDate(status.publishedAt.slice(0, 10))}, ${languages}.`
      : this.newerOnSite()
        ? `Ces chiffres seront figés, ${languages}.`
        : `Le site affichera ces chiffres figés, ${languages}.`;
    return `${replaced} L’action est inscrite au journal.`;
  });
  protected readonly incomeParts = computed<UiShareLine[]>(() =>
    (this.computedView()?.income.parts ?? []).map((p) => ({
      label: p.labelFr,
      amount: p.amount,
      percent: p.percent,
    })),
  );
  protected readonly expenseParts = computed<UiShareLine[]>(() =>
    (this.computedView()?.expenses.parts ?? []).map((p) => ({
      label: p.labelFr,
      amount: p.amount,
      percent: p.percent,
    })),
  );

  constructor() {
    const follow = (e: MediaQueryListEvent) => {
      this.closeConfirmation();
      this.wide.set(e.matches);
    };
    this.media.addEventListener('change', follow);
    inject(DestroyRef).onDestroy(() => this.media.removeEventListener('change', follow));
    effect(() => {
      const year = Number(this.year());
      untracked(() => {
        this.closeConfirmation();
        this.message.set('');
        void this.load(year);
      });
    });
    void this.loadYears();
    void this.loadStatuses();
  }

  get groups(): FormArray<GroupForm> {
    return this.form.controls.expenseGroups;
  }

  protected panel = (value: string) => `transparency-panel-${value}`;

  protected togglePart(part: string): void {
    this.tab.set(this.tab() === part ? 'publication' : part);
  }

  /** Phrase qui s'applique au résultat calculé : après le montant restant, ou s'il ne reste rien. */
  protected resultControl(): FormControl<string> {
    const { remaining, remainingNone } = this.form.controls.fr.controls;
    return (this.computedView()?.remaining ?? 0) > 0 ? remaining : remainingNone;
  }

  /** Phrase telle qu'elle sera publiée, avec la saisie en cours. */
  protected resultPhrase(): string {
    const c = this.computedView();
    if (!c) {
      return '';
    }
    const text = this.resultControl()
      .value.trim()
      .replaceAll('{exercice}', c.label)
      .replaceAll('{suivant}', `${c.fiscalYear + 1}-${c.fiscalYear + 2}`);
    const shown = text || '[À CONFIRMER]';
    return c.remaining > 0 ? `${formatMru(c.remaining)} MRU ${shown}` : shown;
  }

  protected thanks(): string {
    const names = (this.editor()?.candidateFunders ?? []).filter((n) => !this.isHidden(n));
    return names.length ? `Merci à ${names.join(', ')}` : 'Aucun nom cité';
  }

  protected donations(): string {
    // Le total d'un ou deux dons révélerait un montant individuel (FR-001).
    if (this.editor()?.donationsGrouped) {
      return 'Moins de trois dons : ils sont comptés avec « Autre », sans en publier le nombre.';
    }
    const n = this.computedView()?.donationCount ?? 0;
    return `${n} don${n > 1 ? 's' : ''} de particuliers, sans nom.`;
  }

  protected mru(amount: number): string {
    return formatMru(amount);
  }

  protected toggleCategory(index: number, categoryId: string, checked: boolean): void {
    // Une catégorie n'appartient qu'à un groupe : la cocher ici la retire de l'autre.
    this.groups.controls.forEach((g, i) => {
      const ids = g.controls.categoryIds.value.filter((id) => id !== categoryId);
      g.controls.categoryIds.setValue(i === index && checked ? [...ids, categoryId] : ids);
    });
    this.form.markAsDirty();
  }

  protected toggleDirect(categoryId: string, checked: boolean): void {
    const ids = this.form.controls.directCategoryIds.value.filter((id) => id !== categoryId);
    this.form.controls.directCategoryIds.setValue(checked ? [...ids, categoryId] : ids);
    this.form.markAsDirty();
  }

  protected isHidden(name: string): boolean {
    return this.form.controls.hiddenFunders.value.some((n) => sameName(n, name));
  }

  protected toggleFunder(name: string): void {
    const hidden = this.form.controls.hiddenFunders.value;
    this.form.controls.hiddenFunders.setValue(
      this.isHidden(name) ? hidden.filter((n) => !sameName(n, name)) : [...hidden, name],
    );
    this.form.markAsDirty();
  }

  protected addGroup(): void {
    if (this.groups.length < MAX_GROUPS) {
      this.groups.push(this.group({ labelFr: '', labelAr: '', categoryIds: [] }));
      this.form.markAsDirty();
    }
  }

  protected removeGroup(index: number): void {
    if (this.groups.length > 1) {
      this.groups.removeAt(index);
      this.form.markAsDirty();
    }
  }

  async save(): Promise<Editor | null> {
    const editor = this.editor();
    if (!editor) {
      return null;
    }
    return this.run(async () => {
      const saved = await this.service.saveTransparency(
        editor.status.year,
        this.draft(editor.draft.version),
      );
      this.message.set('Réglages enregistrés. Rien n’est encore publié.');
      return saved;
    });
  }

  async preview(): Promise<void> {
    const focused = document.activeElement?.id;
    const editor = this.form.dirty ? await this.save() : this.editor();
    if (!editor) {
      return;
    }
    await this.run(async () => {
      const preview = await this.service.previewTransparency(editor.status.year);
      window.open(preview.url, '_blank', 'noopener');
      this.message.set('Aperçu ouvert dans un nouvel onglet (valable 10 minutes).');
      return null;
    });
    this.showFeedback(focused);
  }

  /** Changer d'exercice garde la saisie en cours : elle est d'abord enregistrée. */
  protected async chooseYear(event: Event): Promise<void> {
    const select = event.target as HTMLSelectElement;
    const current = this.editor()?.status.year;
    if (this.form.dirty && !(await this.save())) {
      select.value = String(current);
      return;
    }
    await this.router.navigate(['/reports/transparency', select.value]);
  }

  /** Enregistre la saisie en cours, puis ouvre la confirmation sur les chiffres recalculés. */
  async askPublication(): Promise<void> {
    if (this.busy() || this.confirming()) {
      return;
    }
    const editor = this.form.dirty ? await this.save() : this.editor();
    if (!editor) {
      return;
    }
    this.message.set('');
    this.error.set(null);
    const gaps = this.frenchGaps(editor);
    if (gaps.length) {
      this.tab.set('texts');
      this.error.set(
        `Complétez les textes français avant de publier : ${gaps.map((g) => g.label).join(', ')}.`,
      );
      this.focus(`transparency-fr-${gaps[0].key}`);
      return;
    }
    if (this.wide()) {
      this.tab.set('publication');
      this.confirming.set(true);
      this.focus('transparency-confirm-cancel');
    } else {
      this.publishDialog()?.open();
    }
  }

  protected cancelPublication(): void {
    // Envoi parti : « Retour » ne l'annulerait pas, la boîte reste ouverte jusqu'à la réponse.
    if (this.busy()) {
      return;
    }
    this.closeConfirmation();
    this.focus('transparency-publish');
  }

  async publish(): Promise<void> {
    const editor = this.editor();
    if (!editor || this.busy()) {
      return;
    }
    const published = await this.run(async () => {
      const result = await this.service.publishTransparency(
        editor.status.year,
        editor.draft.version,
        editor.figuresToken,
      );
      const languages = result.status.languages.includes('ar')
        ? 'en français et en arabe'
        : 'en français';
      const done = `Bilan ${result.computed.label} publié ${languages}`;
      // Ordinateur (planche) : confirmation dans la colonne et message bref ; le site d'un exercice plus récent reste dit.
      if (this.wide() && result.status.onSite) {
        this.toast.show(done);
        this.message.set('Publié aujourd’hui. La section Transparence du site affiche ce bilan.');
      } else {
        this.message.set(
          result.status.onSite
            ? `${done}. La section Transparence du site l’affiche dans la minute.`
            : `${done}. Le site continue d’afficher un exercice plus récent.`,
        );
      }
      return result;
    });
    this.closeConfirmation();
    this.focus('transparency-publish');
    if (published) {
      await this.loadStatuses();
    }
  }

  async unpublish(): Promise<void> {
    this.unpublishDialog().close();
    if (this.busy()) {
      return;
    }
    const editor = this.editor();
    if (!editor) {
      return;
    }
    // Un retrait ne dépend pas de la saisie en cours, même invalide : elle reste à l'écran, à enregistrer.
    const pending = this.form.dirty ? this.draft(editor.draft.version) : null;
    const result = await this.run(async () => {
      const done = await this.service.unpublishTransparency(
        editor.status.year,
        editor.draft.version,
      );
      this.message.set('Bilan retiré du site. Les réglages sont conservés.');
      return pending ? { ...done, draft: { ...pending, version: done.draft.version } } : done;
    });
    if (result && pending) {
      this.form.markAsDirty();
    }
    this.focus(result ? 'transparency-year' : 'transparency-unpublish');
    if (result) {
      await this.loadStatuses();
    }
  }

  protected cancelUnpublish(): void {
    this.unpublishDialog().close();
    this.focus('transparency-unpublish');
  }

  /** Amène le résultat à l'écran ; rend le focus perdu par un bouton désactivé pendant l'envoi, ou disparu. */
  private showFeedback(focused: string | undefined): void {
    afterNextRender(
      () => {
        if (document.activeElement === document.body && focused) {
          // Un exercice en cours ne se publie pas : le bouton y est désactivé, le choix de l'exercice le remplace.
          [focused, 'transparency-publish', 'transparency-year']
            .map((id) => document.getElementById(id))
            .find((el) => el && !el.matches(':disabled'))
            ?.focus({ preventScroll: true });
        }
        if (this.error() || this.message()) {
          document.getElementById('transparency-feedback')?.scrollIntoView?.({ block: 'center' });
        }
      },
      { injector: this.injector },
    );
  }

  private closeConfirmation(): void {
    this.confirming.set(false);
    this.publishDialog()?.close();
  }

  private focus(id: string): void {
    afterNextRender(
      () => document.getElementById(id)?.focus({ preventScroll: id === 'transparency-publish' }),
      { injector: this.injector },
    );
  }

  private frenchGaps(editor: Editor): { key: TextKey; label: string }[] {
    const { fr, remaining } = editor.computed;
    const required: { key: TextKey; label: string }[] = [
      { key: 'intro', label: 'introduction' },
      { key: 'directShare', label: 'part aux élèves' },
      { key: remaining > 0 ? 'remaining' : 'remainingNone', label: 'phrase de résultat' },
    ];
    return required.filter(({ key }) => !fr[key].trim());
  }

  async reload(): Promise<void> {
    await this.load(Number(this.year()));
  }

  private async run(action: () => Promise<Editor | null>): Promise<Editor | null> {
    const focused = document.activeElement?.id;
    this.busy.set(true);
    this.error.set(null);
    this.message.set('');
    this.stale.set(false);
    try {
      const result = await action();
      if (result) {
        this.apply(result);
      }
      return result;
    } catch (e) {
      if (e instanceof HttpErrorResponse && e.error?.code === 'FIGURES_CHANGED') {
        await this.load(Number(this.year()));
        if (!this.error()) {
          this.error.set(
            'Les chiffres ont changé depuis l’affichage. Rien n’est publié : vérifiez les nouveaux chiffres, puis publiez.',
          );
        }
      } else if (
        e instanceof HttpErrorResponse &&
        e.status === 409 &&
        !(e.error?.code === 'NOT_PUBLISHED')
      ) {
        this.stale.set(true);
        this.error.set(
          'Le bilan a été modifié par quelqu’un d’autre. Rechargez pour voir sa version.',
        );
      } else {
        this.error.set(cashError(e));
      }
      return null;
    } finally {
      this.busy.set(false);
      this.showFeedback(focused);
    }
  }

  private async load(year: number): Promise<void> {
    this.error.set(null);
    this.stale.set(false);
    try {
      const editor = await this.service.transparency(year);
      // Une réponse tardive d'un exercice quitté ne remplace pas celui affiché.
      if (Number(this.year()) === year) {
        this.apply(editor);
      }
    } catch (e) {
      // Un échec tardif ne concerne plus l'exercice affiché.
      if (Number(this.year()) !== year) {
        return;
      }
      // Les chiffres d'un autre exercice ne restent pas sous l'exercice demandé.
      if (this.editor()?.status.year !== year) {
        this.editor.set(null);
      }
      this.error.set(cashError(e));
    }
  }

  private async loadYears(): Promise<void> {
    try {
      this.years.set(await this.service.years());
    } catch (e) {
      this.error.set(cashError(e));
    }
  }

  /** Sert à prévenir qu'un exercice plus récent est en ligne ; sans elle, la publication reste possible. */
  private async loadStatuses(): Promise<void> {
    try {
      this.statuses.set(await this.service.transparencyStatuses());
    } catch {
      this.statuses.set([]);
    }
  }

  private apply(editor: Editor): void {
    this.editor.set(editor);
    const d = editor.draft;
    this.groups.clear();
    d.expenseGroups.forEach((g) => this.groups.push(this.group(g)));
    this.form.patchValue({
      directCategoryIds: d.directCategoryIds,
      hiddenFunders: d.hiddenFunders,
      fr: d.texts.fr,
      ar: d.texts.ar,
    });
    this.form.markAsPristine();
  }

  private draft(version: number): TransparencyDraft {
    const v = this.form.getRawValue();
    return {
      version,
      expenseGroups: v.expenseGroups,
      directCategoryIds: v.directCategoryIds,
      hiddenFunders: v.hiddenFunders,
      texts: { fr: v.fr, ar: v.ar },
    };
  }

  private group(g: { labelFr: string; labelAr: string; categoryIds: string[] }): GroupForm {
    return this.fb.group({
      labelFr: this.fb.control(g.labelFr),
      labelAr: this.fb.control(g.labelAr),
      categoryIds: this.fb.control<string[]>([...g.categoryIds]),
    });
  }

  private texts(): TextsForm {
    return this.fb.group({
      intro: this.fb.control(''),
      directShare: this.fb.control(''),
      remaining: this.fb.control(''),
      remainingNone: this.fb.control(''),
    });
  }
}
