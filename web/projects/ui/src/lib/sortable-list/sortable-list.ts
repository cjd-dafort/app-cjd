import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList } from '@angular/cdk/drag-drop';
import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  TemplateRef,
  afterNextRender,
  contentChild,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { UiIcon } from '../icon/icon';

/** Un élément de liste ordonnable : au minimum un identifiant stable. */
export interface SortableItem {
  id: string;
}

/**
 * Liste ordonnable (SPEC 006 « Actions », SPEC 007 « Bureau et partenaires ») : glisser-déposer au pointeur
 * (`dragEnabled`) et boutons « Monter » / « Descendre » au toucher et au clavier (WCAG 2.5.7), avec annonce du
 * déplacement aux lecteurs d'écran et focus conservé sur le bouton utilisé. Le contenu d'une ligne est un
 * `<ng-template let-item let-index="index">` projeté ; le composant ne fait que **proposer** le nouvel ordre
 * (`reordered`), c'est l'écran qui l'enregistre. `listClass` remplace la disposition du conteneur (par défaut une
 * colonne espacée), par exemple pour en faire une carte à lignes séparées (SPEC 006.1).
 */
@Component({
  selector: 'ui-sortable-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CdkDropList, CdkDrag, CdkDragHandle, NgTemplateOutlet, UiIcon],
  host: { class: 'block' },
  template: `
    <p [id]="announcementId() || idPrefix() + '-announcement'" class="sr-only" aria-live="polite">
      {{ announcement() }}
    </p>
    <ul
      cdkDropList
      [class]="listClass() || 'flex flex-col gap-1.5'"
      class="motion-reduce:[&_.cdk-drag-animating]:transition-none"
      [cdkDropListDisabled]="!dragActive()"
      (cdkDropListDropped)="dropped($event)"
    >
      @for (item of items(); track item.id; let i = $index; let first = $first; let last = $last) {
        <li
          cdkDrag
          [cdkDragDisabled]="!dragActive()"
          class="flex items-center gap-2"
          [class]="itemClass()"
        >
          @if (dragActive()) {
            <span
              cdkDragHandle
              class="flex min-h-11 w-11 shrink-0 cursor-grab items-center justify-center text-gray"
              ><ui-icon name="grip" [size]="18" /><span class="sr-only"
                >Glisser pour déplacer</span
              ></span
            >
          }
          <div class="min-w-0 grow">
            <ng-container
              [ngTemplateOutlet]="row()"
              [ngTemplateOutletContext]="{ $implicit: item, index: i }"
            />
          </div>
          @if (reorderable() && items().length > 1) {
            <span class="flex shrink-0 flex-col">
              <button
                type="button"
                [id]="idPrefix() + '-' + item.id + '-up'"
                class="flex size-11 items-center justify-center rounded-field text-navy aria-disabled:opacity-40"
                [attr.aria-disabled]="first ? 'true' : null"
                [attr.aria-label]="'Monter « ' + label()(item) + ' »'"
                (click)="move(i, -1)"
              >
                <ui-icon name="arrow-up" [size]="18" />
              </button>
              <button
                type="button"
                [id]="idPrefix() + '-' + item.id + '-down'"
                class="flex size-11 items-center justify-center rounded-field text-navy aria-disabled:opacity-40"
                [attr.aria-disabled]="last ? 'true' : null"
                [attr.aria-label]="'Descendre « ' + label()(item) + ' »'"
                (click)="move(i, 1)"
              >
                <ui-icon name="arrow-down" [size]="18" />
              </button>
            </span>
          }
        </li>
      }
    </ul>
  `,
})
export class UiSortableList<T extends SortableItem> {
  private readonly injector = inject(Injector);

  readonly items = input.required<readonly T[]>();
  /** Nom lisible d'un élément, pour les libellés des boutons et l'annonce. */
  readonly label = input.required<(item: T) => string>();
  /** Préfixe des identifiants (`prefix-<id>-up`, `prefix-<id>-down`). */
  readonly idPrefix = input.required<string>();
  /** Identifiant de la région d'annonce, s'il doit différer de `<idPrefix>-announcement`. */
  readonly announcementId = input('');
  /** Classes supplémentaires de chaque ligne (carte, bordure). */
  readonly itemClass = input('');
  /** Classes du conteneur `<ul>` (carte, séparateurs) ; vide : colonne espacée par défaut. */
  readonly listClass = input('');
  /** Le glisser-déposer est offert (ordinateur) ; sinon seuls les boutons le sont. */
  readonly dragEnabled = input(false);
  /** Faux quand la liste est filtrée : l'ordre d'une sous-liste n'a pas de sens. */
  readonly reorderable = input(true);

  readonly row = contentChild.required(TemplateRef);
  /** Identifiants dans le nouvel ordre ; à enregistrer par l'écran. */
  readonly reordered = output<string[]>();

  protected readonly announcement = signal('');

  protected dragActive(): boolean {
    return this.dragEnabled() && this.reorderable() && this.items().length > 1;
  }

  protected move(index: number, delta: -1 | 1): void {
    const target = index + delta;
    if (target < 0 || target >= this.items().length) {
      return;
    }
    const item = this.items()[index];
    this.propose(index, target);
    afterNextRender(
      () =>
        document
          .getElementById(`${this.idPrefix()}-${item.id}-${delta < 0 ? 'up' : 'down'}`)
          ?.focus(),
      { injector: this.injector },
    );
  }

  protected dropped(event: CdkDragDrop<unknown>): void {
    if (event.previousIndex !== event.currentIndex) {
      this.propose(event.previousIndex, event.currentIndex);
    }
  }

  private propose(from: number, to: number): void {
    const ids = this.items().map((item) => item.id);
    const [moved] = ids.splice(from, 1);
    ids.splice(to, 0, moved);
    const name = this.label()(this.items()[from]);
    this.announcement.set('');
    afterNextRender(
      () => this.announcement.set(`« ${name} » déplacé en position ${to + 1} sur ${ids.length}.`),
      { injector: this.injector },
    );
    this.reordered.emit(ids);
  }
}
