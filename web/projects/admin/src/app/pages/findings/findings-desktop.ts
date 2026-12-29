import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { UiIcon } from 'ui';
import { LIMITS, Language } from './findings.models';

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
export type FindingsForm = FormGroup<{
  title: TextGroup;
  explanation: TextGroup;
  keyFigures: FormArray<KeyFigureGroup>;
  examResults: FormArray<ExamResultGroup>;
}>;
export type ListKind = 'keyFigures' | 'examResults';

export interface Move {
  kind: ListKind;
  index: number;
  delta: -1 | 1;
  /** Déplacement aux flèches depuis la poignée : le focus y reste. */
  grip?: boolean;
}

/**
 * « Constat et résultats » sur ordinateur (SPEC 032, planche `BO-PC-Constat`) : en-tête d'actions, saisie dans une
 * langue à la fois à gauche, aperçu en direct à droite. La logique (enregistrement, publication, erreurs) reste dans
 * l'écran parent ; un nombre d'admis vide ou entre crochets est « à confirmer ».
 */
@Component({
  selector: 'bo-findings-desktop',
  imports: [ReactiveFormsModule, UiIcon, CdkDropList, CdkDrag, CdkDragHandle],
  templateUrl: './findings-desktop.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-h-0 flex-col gap-3' },
})
export class FindingsDesktop {
  readonly form = input.required<FindingsForm>();
  /** Change à chaque saisie : les listes et l'aperçu se recalculent. */
  readonly revision = input.required<number>();
  readonly language = input.required<Language>();
  readonly errors = input.required<Record<string, string>>();
  readonly toConfirmCount = input.required<number>();
  readonly status = input<string | null>(null);
  readonly dirty = input(false);
  /** Raison qui grise « Publier », ou `null`. */
  readonly blocked = input<string | null>(null);
  readonly busy = input(false);

  readonly languageChange = output<Language>();
  readonly added = output<ListKind>();
  readonly removed = output<{ kind: ListKind; index: number }>();
  readonly moved = output<Move>();
  readonly dropped = output<CdkDragDrop<unknown>>();
  readonly cancelled = output<void>();
  readonly saved = output<void>();
  readonly published = output<void>();

  protected readonly limits = LIMITS;
  protected readonly languages = [
    { value: 'fr' as const, label: 'Français' },
    { value: 'ar' as const, label: 'العربية' },
  ];

  protected readonly keyFigures = computed(() => {
    this.revision();
    return [...this.form().controls.keyFigures.controls];
  });
  protected readonly examResults = computed(() => {
    this.revision();
    return [...this.form().controls.examResults.controls];
  });
  protected readonly preview = computed(() => {
    this.revision();
    const fr = this.language() === 'fr';
    const value = this.form().getRawValue();
    return {
      title: (fr ? value.title.fr : value.title.ar) || null,
      figures: value.keyFigures.map((f) => ({
        value: f.value,
        label: fr ? f.labelFr : f.labelAr,
      })),
      results: value.examResults.map((r) => ({
        admitted: r.admitted,
        total: r.total,
        label: fr ? r.labelFr : r.labelAr,
      })),
    };
  });

  protected control(group: FormGroup, fr: string, ar: string): FormControl<string> {
    return group.get(this.language() === 'fr' ? fr : ar) as FormControl<string>;
  }

  protected id(path: string): string {
    return 'findings-' + path.replace(/\[(\d+)\]/g, '-$1').replace(/\./g, '-');
  }

  protected errorOf(path: string): string | null {
    return this.errors()[path] ?? null;
  }

  /** Saisie des admis : vide ou entre crochets vaut « à confirmer ». */
  protected admittedTyped(group: ExamResultGroup, event: Event): void {
    const text = (event.target as HTMLInputElement).value.trim();
    group.controls.toConfirm.setValue(text === '' || text.includes('['));
  }

  /** Identifiant du message d'erreur du champ, pour `aria-describedby`. */
  protected describedBy(path: string): string | null {
    return this.errorOf(path) ? `${this.id(path)}-error` : null;
  }

  protected gripKey(event: KeyboardEvent, index: number): void {
    const delta = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
    if (delta) {
      event.preventDefault();
      this.moved.emit({ kind: 'examResults', index, delta, grip: true });
    }
  }
}
