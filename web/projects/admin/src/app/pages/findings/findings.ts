import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList } from '@angular/cdk/drag-drop';
import { NgTemplateOutlet } from '@angular/common';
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
import { FormArray, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CountedField, UiIcon, UiSegmentedTabs, UiTab } from 'ui';
import { messageError } from '../../auth/errors';
import { Conflict, conflictOf, errorsFields } from '../../shared/api-errors';
import { BoConfirmDialog } from '../../shared/bo-confirm-dialog';
import { BoPublicationHeader } from '../../shared/bo-publication-header';
import { BoPublishBar } from '../../shared/bo-publish-bar';
import { HasUnsavedChanges, warnBeforeUnload } from '../../shared/unsaved-changes';
import {
  BilingualText,
  ExamResult,
  FindingsAdmin,
  FindingsContent,
  KeyFigure,
  LIMITS,
  Language,
  Warning,
} from './findings.models';
import { FindingsDesktop } from './findings-desktop';
import { FindingsService } from './findings.service';

type TextGroup = FormGroup<{ fr: FormControl<string>; ar: FormControl<string> }>;
type KeyFigureGroup = FormGroup<{
  value: FormControl<string>;
  labelFr: FormControl<string>;
  labelAr: FormControl<string>;
}>;
type ExamResultGroup = FormGroup<{
  admitted: FormControl<string>;
  total: FormControl<string>;
  labelFr: FormControl<string>;
  labelAr: FormControl<string>;
  toConfirm: FormControl<boolean>;
}>;
type ListKind = 'keyFigures' | 'examResults';

const LANGUAGES: readonly Language[] = ['fr', 'ar'];
const CONFLICT_FALLBACK = 'Une autre personne a modifié le constat. Rechargez la page.';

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
 * Écran « Constat et résultats » (maquettes `BO-Mobile-Constat` et `BO-PC-Constat`) : titre et texte FR / AR, 0 à 2
 * chiffres de départ, 0 à 4 résultats « admis / total » avec indicateur « à confirmer », cycle Enregistrer / Aperçu /
 * Publier. Sous 1024 px : cartes et onglets de langue ; au-delà : colonnes FR | AR et tableaux, glisser-déposer des
 * résultats. Les boutons Monter / Descendre restent disponibles partout (toucher, clavier : WCAG 2.5.7).
 */
@Component({
  selector: 'bo-findings',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    NgTemplateOutlet,
    CountedField,
    UiIcon,
    UiSegmentedTabs,
    CdkDropList,
    CdkDrag,
    CdkDragHandle,
    BoPublicationHeader,
    BoPublishBar,
    BoConfirmDialog,
    FindingsDesktop,
  ],
  templateUrl: './findings.html',
})
export class Findings implements OnInit, HasUnsavedChanges {
  hasUnsavedChanges(): boolean {
    return this.findings() !== null && this.dirty();
  }

  private readonly service = inject(FindingsService);
  private readonly injector = inject(Injector);
  private readonly confirmation = viewChild.required(BoConfirmDialog);

  protected readonly languages = LANGUAGES;
  protected readonly languageTabs: UiTab[] = [
    { value: 'fr', label: 'Français', lang: 'fr' },
    { value: 'ar', label: 'العربية', lang: 'ar' },
  ];
  protected readonly panelOf = () => 'findings-panel';
  protected readonly limits = LIMITS;

  /** Au-delà de 1024 px : tableaux et colonnes (le balisage diffère, d'où le signal, voir web/CLAUDE.md). */
  readonly wide = signal(false);
  readonly findings = signal<FindingsAdmin | null>(null);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly warnings = signal<Warning[]>([]);
  readonly conflict = signal<Conflict | null>(null);
  /** Erreurs de validation par chemin d'API (`title.fr`, `examResults[2].admitted`…). */
  readonly errors = signal<Record<string, string>>({});
  /** Langue des libellés affichée au téléphone ; langue de l'aperçu partout. */
  readonly languageActive = signal<Language>('fr');
  /** Annonce des déplacements pour les lecteurs d'écran (« Résultat déplacé en position 2 sur 3 »). */
  readonly announcement = signal('');
  /** Version du formulaire, pour recalculer ce qui dépend des listes (signaux dérivés). */
  protected readonly revision = signal(0);

  readonly form = new FormGroup({
    title: textGroup(),
    explanation: textGroup(),
    keyFigures: new FormArray<KeyFigureGroup>([]),
    examResults: new FormArray<ExamResultGroup>([]),
  });

  protected readonly keyFigureRows = computed(() => {
    this.revision();
    return [...this.form.controls.keyFigures.controls]; // copie : le tableau du FormArray est modifié sur place
  });
  protected readonly examResultRows = computed(() => {
    this.revision();
    return [...this.form.controls.examResults.controls];
  });
  protected readonly canAddKeyFigure = computed(
    () => this.keyFigureRows().length < LIMITS.keyFigures,
  );
  protected readonly canAddExamResult = computed(
    () => this.examResultRows().length < LIMITS.examResults,
  );

  /** Résultats « à confirmer » dans la saisie en cours (pastille de l'en-tête, FR-007). */
  protected readonly toConfirmCount = computed(() => {
    this.revision();
    return this.contentEntered().examResults.filter((r) => r.toConfirm).length;
  });

  protected readonly dirty = computed(() => {
    this.revision();
    this.findings();
    return this.isUpdated();
  });

  protected readonly statusLabel = computed(() => {
    const status = this.findings()?.status;
    return status ? (status === 'DRAFT' ? 'Brouillon' : 'Publié') : null;
  });

  /** Raison qui grise « Publier » sur ordinateur (planche `BO-PC-Constat`). */
  protected readonly blocked = computed(() => {
    if (this.toConfirmCount() > 0) {
      return 'Un chiffre reste à confirmer';
    }
    return !this.dirty() && this.findings()?.status === 'PUBLISHED' ? 'Aucune modification' : null;
  });

  protected readonly neverPublished = computed(() => {
    const f = this.findings();
    return f !== null && f.publishedAt === null;
  });

  /** Champs arabes vides de la version enregistrée, en libellés lisibles. */
  protected readonly emptyArLabels = computed(() =>
    (this.findings()?.emptyArFields ?? []).map((field) => this.fieldLabel(field)),
  );

  constructor() {
    warnBeforeUnload(() => this.hasUnsavedChanges());
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const query = window.matchMedia('(min-width: 64rem)');
      const follow = (e: { matches: boolean }) => this.wide.set(e.matches);
      follow(query);
      query.addEventListener('change', follow);
      inject(DestroyRef).onDestroy(() => query.removeEventListener('change', follow));
    }
  }

  async ngOnInit(): Promise<void> {
    this.form.valueChanges.subscribe(() => this.revision.update((n) => n + 1));
    await this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const findings = await this.service.read();
      this.findings.set(findings);
      this.apply(findings.working);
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

  // --- Identifiants et erreurs -------------------------------------------------------------------------------------

  /** Identifiant DOM d'un champ à partir de son chemin d'API : `examResults[2].label.fr` → `examResults-2-label-fr`. */
  protected id(path: string): string {
    return 'findings-' + path.replace(/\[(\d+)\]/g, '-$1').replace(/\./g, '-');
  }

  protected errorOf(path: string): string | null {
    return this.errors()[path] ?? null;
  }

  /** `aria-describedby` d'un champ : son erreur éventuelle et son compteur s'il en a un. */
  protected describedBy(path: string): string | null {
    const ids = [
      this.errorOf(path) ? this.id(path) + '-error' : null,
      this.limitOf(path) ? this.id(path) + '-counter' : null,
      this.toConfirmAt(path) ? this.id(path) + '-hint' : null,
    ].filter((v) => v !== null);
    return ids.length > 0 ? ids.join(' ') : null;
  }

  /** Vrai pour le champ « Admis » d'un résultat coché « à confirmer » (son message lui est relié). */
  private toConfirmAt(path: string): boolean {
    const match = /^examResults\[(\d+)\]\.admitted$/.exec(path);
    return (
      !!match && !!this.form.controls.examResults.at(Number(match[1]))?.controls.toConfirm.value
    );
  }

  /** Limite d'un champ de liste (valeur 12, libellé de chiffre 80, de résultat 160) ; `null` sans compteur ici. */
  protected limitOf(path: string): number | null {
    if (path.endsWith('.value')) return LIMITS.value;
    if (!/\.label\.(fr|ar)$/.test(path)) return null;
    return path.startsWith('keyFigures') ? LIMITS.keyFigureLabel : LIMITS.examResultLabel;
  }

  /** Longueur saisie (points de code, blancs réduits comme le fait l'API) du champ désigné par son chemin. */
  protected lengthAt(path: string): number {
    this.revision();
    const match = /^(keyFigures|examResults)\[(\d+)\]\.(value|label\.(fr|ar))$/.exec(path);
    if (!match) return 0;
    const group = this.form.controls[match[1] as ListKind].at(Number(match[2])) as
      FormGroup | undefined;
    const key = match[3] === 'value' ? 'value' : match[4] === 'fr' ? 'labelFr' : 'labelAr';
    const text = clean(group?.get(key)?.value as string | undefined) ?? '';
    return [...text].length;
  }

  protected text(field: 'title' | 'explanation', language: Language): FormControl<string> {
    return this.form.controls[field].controls[language];
  }

  /** Libellé lisible d'un chemin : « Titre », « Texte d'explication », « Chiffre de départ 1 », « Résultat 2 ». */
  protected fieldLabel(path: string): string {
    if (path.startsWith('title')) {
      return 'Titre de la section';
    }
    if (path.startsWith('explanation')) {
      return 'Texte d’explication';
    }
    const index = Number(/\[(\d+)\]/.exec(path)?.[1] ?? 0) + 1;
    return path.startsWith('keyFigures') ? `Chiffre de départ ${index}` : `Résultat ${index}`;
  }

  // --- Langue -------------------------------------------------------------------------------------------------------

  protected chooseLanguage(language: Language): void {
    this.languageActive.set(language);
  }

  // --- Listes -------------------------------------------------------------------------------------------------------

  protected addKeyFigure(): void {
    if (!this.canAddKeyFigure()) {
      return;
    }
    this.form.controls.keyFigures.push(
      this.keyFigureGroup({ value: null, label: { fr: null, ar: null } }),
    );
    this.focusLater(this.id(`keyFigures[${this.keyFigureRows().length - 1}].value`));
  }

  protected addExamResult(): void {
    if (!this.canAddExamResult()) {
      return;
    }
    this.form.controls.examResults.push(
      this.examResultGroup({
        admitted: null,
        total: null,
        label: { fr: null, ar: null },
        toConfirm: false,
      }),
    );
    this.focusLater(this.id(`examResults[${this.examResultRows().length - 1}].admitted`));
  }

  protected remove(kind: ListKind, index: number): void {
    const list = this.list(kind);
    list.removeAt(index);
    this.errors.set({});
    this.announce(`${kind === 'keyFigures' ? 'Chiffre de départ' : 'Résultat'} supprimé.`);
    const next = Math.min(index, list.length - 1);
    this.focusLater(
      next >= 0
        ? `findings-${kind}-${next}-remove`
        : kind === 'keyFigures'
          ? 'findings-add-keyFigure'
          : 'findings-add-examResult',
    );
  }

  /** Monter / Descendre : alternative au glisser-déposer, au toucher et au clavier (FR-006, WCAG 2.5.7). */
  protected move(kind: ListKind, index: number, delta: -1 | 1, grip = false): void {
    const target = index + delta;
    if (target < 0 || target >= this.list(kind).length) {
      return;
    }
    this.reorder(kind, index, target);
    // Les boutons aux extrémités restent focalisables (aria-disabled) : le focus suit la ligne déplacée.
    this.focusLater(`findings-${kind}-${target}-${grip ? 'grip' : delta < 0 ? 'up' : 'down'}`);
  }

  /** Dépôt d'une ligne glissée (desktop). */
  protected dropped(event: CdkDragDrop<unknown>): void {
    if (event.previousIndex !== event.currentIndex) {
      this.reorder('examResults', event.previousIndex, event.currentIndex);
    }
  }

  private reorder(kind: ListKind, from: number, to: number): void {
    const list = this.list(kind) as FormArray<FormGroup>;
    const control = list.at(from);
    list.removeAt(from, { emitEvent: false });
    list.insert(to, control);
    this.errors.set({}); // les chemins d'erreur ne correspondent plus aux lignes
    const noun = kind === 'keyFigures' ? 'Chiffre de départ' : 'Résultat';
    this.announce(`${noun} déplacé en position ${to + 1} sur ${list.length}.`);
  }

  private list(kind: ListKind): FormArray<KeyFigureGroup> | FormArray<ExamResultGroup> {
    return kind === 'keyFigures' ? this.form.controls.keyFigures : this.form.controls.examResults;
  }

  // --- Cycle Enregistrer / Aperçu / Publier ---------------------------------------------------------------------------

  protected async save(event?: Event): Promise<void> {
    event?.preventDefault();
    if (this.busy() || this.loading()) {
      return;
    }
    this.busy.set(true);
    try {
      if (await this.persist()) {
        this.message.set('Brouillon enregistré');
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
      const f = this.findings();
      // Confirmation seulement si la publication peut aboutir : sinon l'API liste tout de suite ce qui manque.
      if (f && this.publishable(f.working) && f.emptyArFields.length > 0) {
        this.confirmation().open(); // arabe incomplet (US4-5)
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
    this.confirmation().close();
    this.busy.set(true);
    try {
      await this.executePublication();
    } finally {
      this.busy.set(false);
    }
  }

  /** « Revenir à la saisie » : ferme la confirmation et ramène sur le premier élément signalé. */
  protected backToInput(): void {
    this.confirmation().close();
    const field = this.findings()?.emptyArFields[0];
    if (field) {
      this.languageActive.set('ar');
      this.focusLater(this.id(`${field}.ar`));
      return;
    }
    this.focusLater('button-publish');
  }

  /** Titre, texte et libellés français requis pour publier (FR-012), dans la version enregistrée. */
  private publishable(content: FindingsContent): boolean {
    return (
      !!content.title.fr &&
      !!content.explanation.fr &&
      content.keyFigures.every((f) => !!f.label.fr) &&
      content.examResults.every((r) => !!r.label.fr && !r.toConfirm)
    );
  }

  private async executePublication(): Promise<void> {
    this.message.set(null);
    this.error.set(null);
    this.errors.set({});
    try {
      const result = await this.service.publish(this.findings()!.version);
      this.findings.set(result.findings);
      this.apply(result.findings.working);
      this.warnings.set(result.warnings);
      this.message.set('Constat publié');
    } catch (e) {
      this.processError(e, 'publication');
    }
  }

  private async saveIfUpdated(): Promise<boolean> {
    return this.isUpdated() ? this.persist() : true;
  }

  private async persist(): Promise<boolean> {
    this.message.set(null);
    this.error.set(null);
    this.errors.set({});
    this.conflict.set(null);
    this.warnings.set([]);
    try {
      const findings = await this.service.save({
        version: this.findings()!.version,
        ...this.contentEntered(),
      });
      this.findings.set(findings);
      this.apply(findings.working);
      return true;
    } catch (e) {
      this.processError(e);
      return false;
    }
  }

  private processError(e: unknown, action: 'save' | 'publication' = 'save'): void {
    const conflict = conflictOf(e, CONFLICT_FALLBACK);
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
    const order = Object.keys(fields).sort((a, b) => this.rank(a) - this.rank(b));
    const first = order[0];
    if (!first) {
      return;
    }
    if (first.endsWith('.ar')) {
      this.languageActive.set('ar');
    } else if (first.endsWith('.fr')) {
      this.languageActive.set('fr');
    }
    // Une erreur de liste (« 2 maximum ») n'a pas de champ : on vise le bouton d'ajout.
    const target =
      first === 'keyFigures'
        ? 'findings-add-keyFigure'
        : first === 'examResults'
          ? 'findings-add-examResult'
          : this.id(first);
    this.focusLater(target);
  }

  private rank(path: string): number {
    const index = Number(/\[(\d+)\]/.exec(path)?.[1] ?? 0);
    if (path.startsWith('title')) return 0;
    if (path.startsWith('explanation')) return 1;
    if (path.startsWith('keyFigures')) return 10 + index;
    return 100 + index;
  }

  protected isUpdated(): boolean {
    const server = this.findings();
    return (
      !server ||
      JSON.stringify(this.normalized(this.contentEntered())) !==
        JSON.stringify(this.normalized(server.working))
    );
  }

  /** Saisie telle que l'API l'attend, listes dans l'ordre de l'écran. */
  protected contentEntered(): FindingsContent {
    const v = this.form.getRawValue();
    return {
      title: { fr: v.title.fr, ar: v.title.ar },
      explanation: { fr: v.explanation.fr, ar: v.explanation.ar },
      keyFigures: v.keyFigures.map((f) => ({
        value: f.value,
        label: { fr: f.labelFr, ar: f.labelAr },
      })),
      examResults: v.examResults.map((r) => ({
        admitted: integer(r.admitted.replace(/[[\]]/g, '')),
        total: integer(r.total),
        label: { fr: r.labelFr, ar: r.labelAr },
        // Sur ordinateur, un nombre vide ou entre crochets est « à confirmer » (planche).
        toConfirm:
          r.toConfirm || r.admitted.includes('[') || (this.wide() && r.admitted.trim() === ''),
      })),
    };
  }

  private normalized(content: FindingsContent): unknown {
    const n = (t: BilingualText) => ({ fr: clean(t.fr), ar: clean(t.ar) });
    return {
      title: n(content.title),
      explanation: n(content.explanation),
      keyFigures: content.keyFigures.map((f) => ({ value: clean(f.value), label: n(f.label) })),
      examResults: content.examResults.map((r) => ({
        admitted: r.admitted,
        total: r.total,
        label: n(r.label),
        toConfirm: !!r.toConfirm,
      })),
    };
  }

  private apply(content: FindingsContent): void {
    this.form.controls.title.setValue(
      { fr: content.title.fr ?? '', ar: content.title.ar ?? '' },
      { emitEvent: false },
    );
    this.form.controls.explanation.setValue(
      { fr: content.explanation.fr ?? '', ar: content.explanation.ar ?? '' },
      { emitEvent: false },
    );
    const figures = this.form.controls.keyFigures;
    figures.clear({ emitEvent: false });
    content.keyFigures.forEach((f) => figures.push(this.keyFigureGroup(f), { emitEvent: false }));
    const results = this.form.controls.examResults;
    results.clear({ emitEvent: false });
    content.examResults.forEach((r) => results.push(this.examResultGroup(r), { emitEvent: false }));
    this.revision.update((n) => n + 1);
  }

  private keyFigureGroup(f: KeyFigure): KeyFigureGroup {
    return new FormGroup({
      value: new FormControl(f.value ?? '', { nonNullable: true }),
      labelFr: new FormControl(f.label.fr ?? '', { nonNullable: true }),
      labelAr: new FormControl(f.label.ar ?? '', { nonNullable: true }),
    });
  }

  private examResultGroup(r: ExamResult): ExamResultGroup {
    return new FormGroup({
      admitted: new FormControl(this.admittedText(r), { nonNullable: true }),
      total: new FormControl(r.total === null ? '' : String(r.total), { nonNullable: true }),
      labelFr: new FormControl(r.label.fr ?? '', { nonNullable: true }),
      labelAr: new FormControl(r.label.ar ?? '', { nonNullable: true }),
      toConfirm: new FormControl(!!r.toConfirm, { nonNullable: true }),
    });
  }

  private admittedText(r: ExamResult): string {
    if (r.admitted === null) {
      return '';
    }
    return this.wide() && r.toConfirm ? `[${r.admitted}]` : String(r.admitted);
  }

  /** « Annuler » : revient à la version enregistrée. */
  protected cancel(): void {
    const working = this.findings()?.working;
    if (working) {
      this.errors.set({});
      this.apply(working);
      this.message.set('Modifications annulées');
    }
  }

  /** Vide puis remplit la région annoncée : deux annonces identiques de suite sont bien relues. */
  private announce(text: string): void {
    this.announcement.set('');
    afterNextRender(() => this.announcement.set(text), { injector: this.injector });
  }

  private focusLater(id: string): void {
    afterNextRender(() => document.getElementById(id)?.focus(), { injector: this.injector });
  }
}
