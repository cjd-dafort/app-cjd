import { Component, computed, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { startWith, switchMap } from 'rxjs';

/**
 * Longueur d'un texte telle que l'API la compte (FR-007) : NFC, blancs réduits à un espace, espaces de bord retirés,
 * en points de code (une lettre hors plan de base compte pour un).
 */
export function longueurSaisie(texte: string | null | undefined): number {
  if (!texte) {
    return 0;
  }
  return Array.from(texte.normalize('NFC').replace(/\s+/g, ' ').trim()).length;
}

/**
 * Champ de texte de l'accroche avec libellé, compteur `n / limite` (rouge au-delà), aide et erreur liées par
 * `aria-describedby`. Une ligne (`input`) ou une zone de texte ; `dir="rtl"` pour l'arabe. Zone tactile ≥ 44 px.
 */
@Component({
  selector: 'bo-champ-compteur',
  imports: [ReactiveFormsModule],
  template: `
    <div class="flex flex-col gap-1.5">
      <label [for]="identifiant()" class="font-medium text-gris">{{ libelle() }}</label>
      @if (multiligne()) {
        <textarea
          [id]="identifiant()"
          [rows]="lignes()"
          [formControl]="controle()"
          [attr.dir]="arabe() ? 'rtl' : null"
          [attr.lang]="arabe() ? 'ar' : null"
          [attr.aria-invalid]="invalide() ? 'true' : null"
          [attr.aria-describedby]="decrit()"
          [class]="classes()"
          class="min-h-12 rounded-champ border bg-white px-4 py-3 text-base text-encre"
        ></textarea>
      } @else {
        <input
          [id]="identifiant()"
          type="text"
          autocomplete="off"
          [formControl]="controle()"
          [attr.dir]="arabe() ? 'rtl' : null"
          [attr.lang]="arabe() ? 'ar' : null"
          [attr.aria-invalid]="invalide() ? 'true' : null"
          [attr.aria-describedby]="decrit()"
          [class]="classes()"
          class="min-h-12 rounded-champ border bg-white px-4 text-base text-encre"
        />
      }
      @if (erreur(); as texteErreur) {
        <p [id]="identifiant() + '-erreur'" class="text-sm text-erreur">
          {{ texteErreur }}
        </p>
      }
      @if (aide(); as texteAide) {
        <p [id]="identifiant() + '-aide'" class="text-sm text-gris">{{ texteAide }}</p>
      }
      <p
        [id]="identifiant() + '-compteur'"
        class="text-sm tabular-nums"
        [class]="depasse() ? 'font-semibold text-erreur' : 'text-gris'"
        [class.text-end]="true"
      >
        <span class="sr-only">Caractères : </span>{{ longueur() }} / {{ limite() }}
        @if (depasse()) {
          <span class="sr-only"> — {{ longueur() - limite() }} en trop</span>
        }
      </p>
    </div>
  `,
})
export class ChampCompteur {
  readonly identifiant = input.required<string>();
  readonly libelle = input.required<string>();
  readonly controle = input.required<FormControl<string>>();
  readonly limite = input.required<number>();
  readonly multiligne = input(false);
  readonly lignes = input(2);
  readonly arabe = input(false);
  readonly erreur = input<string | null>(null);
  readonly aide = input<string | null>(null);

  private readonly valeur = toSignal(
    toObservable(this.controle).pipe(
      switchMap((controle) => controle.valueChanges.pipe(startWith(controle.value))),
    ),
    { initialValue: '' },
  );

  protected readonly longueur = computed(() => longueurSaisie(this.valeur()));
  protected readonly depasse = computed(() => this.longueur() > this.limite());
  protected readonly invalide = computed(() => this.depasse() || !!this.erreur());
  protected readonly classes = computed(() => (this.invalide() ? 'border-erreur' : 'border-champ'));
  protected readonly decrit = computed(() =>
    [
      this.erreur() ? this.identifiant() + '-erreur' : null,
      this.aide() ? this.identifiant() + '-aide' : null,
      this.identifiant() + '-compteur',
    ]
      .filter((id) => id !== null)
      .join(' '),
  );
}
