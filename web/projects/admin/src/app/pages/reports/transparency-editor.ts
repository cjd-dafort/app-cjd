import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import {
  FormArray,
  FormControl,
  FormGroup,
  NonNullableFormBuilder,
  ReactiveFormsModule,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  CountedField,
  UiSegmentedTabs,
  UiShareBars,
  UiShareLine,
  UiStackedBar,
  UiTab,
  formatMru,
} from 'ui';
import { cashError } from '../cash/cash.service';
import {
  TransparencyDraft,
  TransparencyEditor as Editor,
  TransparencyTexts,
  publishedLabel,
} from './reports.models';
import { ReportsService } from './reports.service';

const MAX_GROUPS = 8;
const LABEL_MAX = 80;
const TEXT_MAX = 400;
type TextKey = keyof TransparencyTexts;

type GroupForm = FormGroup<{
  labelFr: FormControl<string>;
  labelAr: FormControl<string>;
  categoryIds: FormControl<string[]>;
}>;
type TextsForm = FormGroup<Record<TextKey, FormControl<string>>>;

/**
 * Préparation de la synthèse publique (US6 ; écran sans planche, research R-13) : groupes de dépenses, part « directement
 * aux élèves », bailleurs cités, textes FR et AR, aperçu chiffré ; Enregistrer, Aperçu sur le site, Publier, Dépublier.
 * Au téléphone : onglets « Réglages / Textes / Aperçu » ; sur ordinateur : réglages et textes à gauche, aperçu à droite.
 */
@Component({
  selector: 'bo-transparency-editor',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    CountedField,
    UiSegmentedTabs,
    UiShareBars,
    UiStackedBar,
  ],
  templateUrl: './transparency-editor.html',
})
export class TransparencyEditor {
  private readonly service = inject(ReportsService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly media = matchMedia('(min-width: 64rem)');

  readonly year = input.required<string>();
  readonly editor = signal<Editor | null>(null);
  readonly error = signal<string | null>(null);
  readonly message = signal('');
  readonly stale = signal(false);
  readonly busy = signal(false);
  readonly wide = signal(this.media.matches);
  readonly tab = signal('settings');

  protected readonly LABEL_MAX = LABEL_MAX;
  protected readonly TEXT_MAX = TEXT_MAX;
  protected readonly MAX_GROUPS = MAX_GROUPS;
  protected readonly TABS: UiTab[] = [
    { value: 'settings', label: 'Réglages' },
    { value: 'texts', label: 'Textes' },
    { value: 'preview', label: 'Aperçu' },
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
    const e = this.editor();
    return e ? publishedLabel(e.status) : '';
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
    this.media.addEventListener('change', (e) => this.wide.set(e.matches));
    effect(() => {
      const year = Number(this.year());
      untracked(() => void this.load(year));
    });
  }

  get groups(): FormArray<GroupForm> {
    return this.form.controls.expenseGroups;
  }

  protected panel = (value: string) => `transparency-panel-${value}`;

  /** Une section est visible sur ordinateur, ou au téléphone si son onglet est choisi. */
  protected shown(tab: string): boolean {
    return this.wide() || this.tab() === tab;
  }

  protected mru(amount: number): string {
    return formatMru(amount);
  }

  protected groupOf(categoryId: string): number {
    return this.groups.controls.findIndex((g) => g.controls.categoryIds.value.includes(categoryId));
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
    return this.form.controls.hiddenFunders.value.includes(name);
  }

  protected toggleFunder(name: string): void {
    const hidden = this.form.controls.hiddenFunders.value;
    this.form.controls.hiddenFunders.setValue(
      hidden.includes(name) ? hidden.filter((n) => n !== name) : [...hidden, name],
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
      this.message.set('Synthèse enregistrée.');
      return saved;
    });
  }

  async preview(): Promise<void> {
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
  }

  async publish(): Promise<void> {
    const editor = this.form.dirty ? await this.save() : this.editor();
    if (!editor) {
      return;
    }
    await this.run(async () => {
      const published = await this.service.publishTransparency(
        editor.status.year,
        editor.draft.version,
      );
      const ar = published.status.languages.includes('ar');
      this.message.set(
        ar
          ? 'Synthèse publiée en français et en arabe : le site est à jour dans la minute.'
          : 'Synthèse publiée en français. Elle restera masquée en arabe tant que les textes arabes manquent.',
      );
      return published;
    });
  }

  async unpublish(): Promise<void> {
    const editor = this.editor();
    if (!editor) {
      return;
    }
    await this.run(async () => {
      const result = await this.service.unpublishTransparency(
        editor.status.year,
        editor.draft.version,
      );
      this.message.set('Synthèse retirée du site. Le brouillon est conservé.');
      return result;
    });
  }

  async reload(): Promise<void> {
    const editor = this.editor();
    if (editor) {
      await this.load(editor.status.year);
    }
  }

  private async run(action: () => Promise<Editor | null>): Promise<Editor | null> {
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
      if (
        e instanceof HttpErrorResponse &&
        e.status === 409 &&
        !(e.error?.code === 'NOT_PUBLISHED')
      ) {
        this.stale.set(true);
        this.error.set(
          'La synthèse a été modifiée par quelqu’un d’autre. Rechargez pour voir sa version.',
        );
      } else {
        this.error.set(cashError(e));
      }
      return null;
    } finally {
      this.busy.set(false);
    }
  }

  private async load(year: number): Promise<void> {
    this.error.set(null);
    this.stale.set(false);
    try {
      this.apply(await this.service.transparency(year));
    } catch (e) {
      this.error.set(cashError(e));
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
