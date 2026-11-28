import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/**
 * Barre « Aperçu / Enregistrer / Publier » des contenus publiables (SPEC 004, 005 ; maquettes `BO-*-Page`,
 * `BO-*-Constat`). Placée après le formulaire dans le DOM (ordre de tabulation, WCAG 2.4.3) et collée en bas de l'écran,
 * au-dessus de la barre d'onglets ; sur ordinateur elle commence après le menu latéral (264 px), qu'elle ne doit jamais
 * masquer (WCAG 2.4.11). « Enregistrer » soumet le formulaire désigné par `formId`. Pendant un traitement, les
 * boutons restent focalisables mais signalés `aria-disabled` (l'écran ignore alors les clics).
 */
@Component({
  selector: 'bo-publish-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      role="group"
      [attr.aria-label]="label()"
      class="fixed inset-x-0 bottom-[var(--tabbar-h)] z-10 lg:start-[264px] flex gap-2 border-t border-line bg-sand px-4 py-3 lg:justify-end lg:px-8"
    >
      <button
        id="button-preview"
        type="button"
        class="min-h-12 flex-1 rounded-field border border-navy bg-white px-4 text-base font-bold text-navy aria-disabled:opacity-60 lg:flex-none"
        [attr.aria-disabled]="busy() ? 'true' : null"
        (click)="preview.emit()"
      >
        Aperçu
      </button>
      <button
        id="button-save"
        type="submit"
        [attr.form]="formId()"
        class="min-h-12 flex-1 rounded-field border border-line bg-white px-4 text-base font-bold text-navy aria-disabled:opacity-60 lg:flex-none"
        [attr.aria-disabled]="busy() ? 'true' : null"
      >
        Enregistrer
      </button>
      <button
        id="button-publish"
        type="button"
        class="min-h-12 flex-1 rounded-field bg-gold px-4 text-base font-bold text-navy aria-disabled:opacity-60 lg:flex-none"
        [attr.aria-disabled]="busy() ? 'true' : null"
        (click)="publish.emit()"
      >
        {{ publishLabel() }}
      </button>
    </div>
  `,
})
export class BoPublishBar {
  /** Nom accessible du groupe (« Actions sur l'accroche »). */
  readonly label = input.required<string>();
  /** Identifiant du formulaire que « Enregistrer » soumet. */
  readonly formId = input.required<string>();
  readonly busy = input(false);
  /** Libellé du bouton principal : « Publier », ou « Programmer » pour une actualité programmée (SPEC 010). */
  readonly publishLabel = input('Publier');
  readonly preview = output<void>();
  readonly publish = output<void>();
}
