import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';

/** Un onglet : sa valeur, son libellé, sa langue (« العربية ») et une marque d'alerte facultative. */
export interface UiTab {
  value: string;
  label: string;
  lang?: string;
  /** Texte lu par les lecteurs d'écran pour la pastille orange (« Traduction incomplète ») ; aucune pastille si vide. */
  marker?: string | null;
}

/**
 * Sélecteur segmenté à onglets (motif WAI-ARIA « tabs ») : langues de saisie du backoffice (`BO-Mobile-Page`,
 * `BO-Mobile-Constat`, `BO-Mobile-Action`), années scolaires du backoffice (`BO-PC-Actions`) et du site (`Main`,
 * `Desktop`). Tabindex itinérant ; flèches gauche / droite selon le sens d'écriture, Début et Fin ; le focus suit la
 * sélection. Chaque onglet a l'identifiant `idPrefix-valeur` ; `panelFor` donne l'identifiant du panneau contrôlé.
 */
@Component({
  selector: 'ui-segmented-tabs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div
      role="tablist"
      [attr.aria-label]="label()"
      [class]="underline() ? 'flex' : 'grid gap-1 rounded-xl bg-track p-1'"
      [style.grid-template-columns]="underline() ? null : columns()"
      (keydown)="key($event)"
    >
      @for (tab of tabs(); track tab.value) {
        <button
          type="button"
          role="tab"
          [id]="idPrefix() + '-' + tab.value"
          [attr.lang]="tab.lang ?? null"
          [attr.aria-selected]="selected() === tab.value"
          [attr.aria-controls]="panelFor()(tab.value)"
          [attr.tabindex]="selected() === tab.value ? 0 : -1"
          class="flex items-center justify-center gap-2 px-3 text-sm"
          [class]="
            underline()
              ? 'min-h-9 border-b-[3px] ' +
                (selected() === tab.value
                  ? 'border-gold font-semibold text-navy'
                  : 'border-transparent text-gray')
              : 'min-h-11 rounded-[10px] ' + segment(tab)
          "
          (click)="selected.set(tab.value)"
        >
          {{ tab.label }}
          @if (tab.marker) {
            <span
              class="size-2 shrink-0 rounded-full bg-warning-dot"
              role="img"
              [attr.aria-label]="tab.marker"
            ></span>
          }
        </button>
      }
    </div>
  `,
})
export class UiSegmentedTabs {
  readonly tabs = input.required<readonly UiTab[]>();
  /** Valeur de l'onglet sélectionné (liaison à double sens). */
  readonly selected = model.required<string>();
  /** Nom accessible de la liste d'onglets (« Langue de saisie », « Année scolaire »). */
  readonly label = input.required<string>();
  readonly idPrefix = input.required<string>();
  /** Onglet choisi en blanc, ou en bleu nuit (`BO-*-Action`). */
  readonly tone = input<'white' | 'navy'>('white');
  /** Onglets soulignés d'or, sans fond (fiche carte, `BO-PC-Cartes`). */
  readonly underline = input(false);
  readonly panelFor = input<(value: string) => string | null>(() => null);
  /**
   * Nombre maximal de colonnes ; les onglets suivants passent à la ligne (années scolaires du backoffice, qui
   * s'accumulent). Sans valeur : tous les onglets sur une seule ligne.
   */
  readonly maxColumns = input<number | null>(null);

  protected readonly columns = computed(() => {
    const max = this.maxColumns();
    const count =
      max === null ? this.tabs().length : Math.min(this.tabs().length, Math.max(1, max));
    return `repeat(${count}, minmax(0, 1fr))`;
  });

  protected segment(tab: UiTab): string {
    if (this.selected() !== tab.value) {
      return 'font-medium text-neutral';
    }
    return this.tone() === 'navy'
      ? 'bg-navy font-semibold text-white'
      : 'bg-white font-semibold text-navy shadow-sm';
  }

  protected key(event: KeyboardEvent): void {
    const tabs = this.tabs();
    const current = tabs.findIndex((t) => t.value === this.selected());
    const rtl =
      (event.target as HTMLElement | null)?.closest('[dir]')?.getAttribute('dir') === 'rtl';
    const next = (current + 1) % tabs.length;
    const previous = (current + tabs.length - 1) % tabs.length;
    const target = {
      ArrowRight: rtl ? previous : next,
      ArrowLeft: rtl ? next : previous,
      Home: 0,
      End: tabs.length - 1,
    }[event.key];
    if (target === undefined) {
      return;
    }
    event.preventDefault();
    const value = tabs[target].value;
    this.selected.set(value);
    const list = (event.currentTarget as HTMLElement).ownerDocument;
    queueMicrotask(() => list.getElementById(`${this.idPrefix()}-${value}`)?.focus());
  }
}
