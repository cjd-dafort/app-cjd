import { Component, computed, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { startWith, switchMap } from 'rxjs';

/**
 * Longueur d'un texte telle que l'API la compte (FR-007) : NFC, blancs réduits à un espace, espaces de bord retirés,
 * en points de code (une lettre hors plan de base compte pour un).
 */
export function lengthInput(text: string | null | undefined): number {
  if (!text) {
    return 0;
  }
  return Array.from(text.normalize('NFC').replace(/\s+/g, ' ').trim()).length;
}

/**
 * Champ de texte de l'accroche avec libellé, compteur `n / limite` (rouge au-delà), aide et erreur liées par
 * `aria-describedby`. Une ligne (`input`) ou une zone de texte ; `dir="rtl"` pour l'arabe. Zone tactile ≥ 44 px.
 */
@Component({
  selector: 'ui-counted-field',
  imports: [ReactiveFormsModule],
  template: `
    <div class="relative flex flex-col gap-1.5">
      <label [for]="identifier()" class="font-medium text-gray" [attr.lang]="arabic() ? 'ar' : null"
        >{{ label()
        }}<span class="font-normal text-gray">{{
          labelNote() ? ' ' + labelNote() : ''
        }}</span></label
      >
      @if (multiline()) {
        <textarea
          [id]="identifier()"
          [rows]="rows()"
          [formControl]="check()"
          [attr.dir]="arabic() ? 'rtl' : null"
          [attr.lang]="arabic() ? 'ar' : null"
          [attr.aria-invalid]="invalid() ? 'true' : null"
          [attr.aria-describedby]="describes()"
          [class]="classes()"
          class="min-h-12 rounded-field border px-4 py-3 text-base text-ink"
        ></textarea>
      } @else {
        <input
          [id]="identifier()"
          type="text"
          autocomplete="off"
          [formControl]="check()"
          [attr.inputmode]="url() ? 'url' : null"
          [attr.dir]="arabic() ? 'rtl' : url() ? 'ltr' : null"
          [attr.lang]="arabic() ? 'ar' : null"
          [attr.aria-invalid]="invalid() ? 'true' : null"
          [attr.aria-describedby]="describes()"
          [class]="classes()"
          class="min-h-12 rounded-field border px-4 text-base text-ink"
        />
      }
      @if (error(); as textError) {
        <p [id]="identifier() + '-error'" class="text-sm text-error">
          <bdi dir="ltr" lang="fr">{{ textError }}</bdi>
        </p>
      }
      @if (help(); as textHelp) {
        <p
          [id]="identifier() + '-help'"
          class="text-sm"
          [class]="attention() ? 'text-warning' : 'text-gray'"
        >
          <!-- Aide en français, même sous un champ arabe : ponctuation à sa place. -->
          <bdi dir="ltr" lang="fr">{{ textHelp }}</bdi>
        </p>
      }
      @if (counted()) {
        <p
          [id]="identifier() + '-counter'"
          class="text-sm tabular-nums"
          [class.absolute]="compact()"
          [class.end-0]="compact()"
          [class.top-0]="compact()"
          [class]="exceeded() ? 'font-semibold text-error' : 'text-gray'"
          [class.text-end]="true"
        >
          <bdi dir="ltr" lang="fr"
            ><span class="sr-only">Caractères : </span>{{ length() }} / {{ limit() }}</bdi
          >
          @if (exceeded()) {
            <span class="sr-only"> — {{ length() - limit() }} en trop</span>
          }
        </p>
      }
    </div>
  `,
})
export class CountedField {
  readonly identifier = input.required<string>();
  readonly label = input.required<string>();
  readonly check = input.required<FormControl<string>>();
  readonly limit = input.required<number>();
  readonly multiline = input(false);
  readonly rows = input(2);
  /** Compteur sur la ligne du libellé, au lieu d'une ligne sous le champ (éditeurs denses, `BO-PC-Action`). */
  readonly compact = input(false);
  /** `over` : le compteur n'apparaît qu'en cas de dépassement (planches sans compteur, `BO-*-Actualite`). */
  readonly counter = input<'always' | 'over'>('always');
  /** Précision du libellé, en graisse normale (« (liste et partage WhatsApp) »). */
  readonly labelNote = input('');
  readonly arabic = input(false);
  /** Adresse web (une ligne) : clavier d'adresses et écriture de gauche à droite, même en contexte arabe. */
  readonly url = input(false);
  readonly error = input<string | null>(null);
  readonly help = input<string | null>(null);
  /** Champ à compléter sans être en erreur (traduction arabe manquante, maquette `BO-*-Action`)  : bordure orange foncé (contraste 3:1, la teinte claire de la maquette ne l'atteint pas). */
  readonly attention = input(false);

  private readonly value = toSignal(
    toObservable(this.check).pipe(
      switchMap((check) => check.valueChanges.pipe(startWith(check.value))),
    ),
    { initialValue: '' },
  );

  protected readonly length = computed(() => lengthInput(this.value()));
  protected readonly exceeded = computed(() => this.length() > this.limit());
  protected readonly counted = computed(() => this.counter() === 'always' || this.exceeded());
  protected readonly invalid = computed(() => this.exceeded() || !!this.error());
  protected readonly classes = computed(() =>
    this.invalid()
      ? 'border-error bg-white'
      : this.attention()
        ? 'border-warning bg-warning-field'
        : 'border-field bg-white',
  );
  protected readonly describes = computed(() =>
    [
      this.error() ? this.identifier() + '-error' : null,
      this.help() ? this.identifier() + '-help' : null,
      this.counted() ? this.identifier() + '-counter' : null,
    ]
      .filter((id) => id !== null)
      .join(' '),
  );
}
