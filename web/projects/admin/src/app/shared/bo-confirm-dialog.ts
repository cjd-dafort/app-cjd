import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

/**
 * Confirmation avant publication (SPEC 004 : arabe incomplet ; SPEC 005 : chiffres à confirmer) : élément `<dialog>`
 * natif, donc focus piégé, Échap qui ferme et fond inerte. À l'ouverture le focus va sur le bouton qui ne change rien
 * (SPEC 027), sauf `initialFocus="confirm"` ; l'ordre des boutons dans le DOM est celui de l'écran. À la fermeture
 * (Échap, annulation) il revient à ce qui a ouvert la boîte, ou à `returnFocusId`.
 */
@Component({
  selector: 'bo-confirm-dialog',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dialog
      [id]="dialogId()"
      [attr.aria-labelledby]="dialogId() + '-title'"
      [attr.aria-describedby]="dialogId() + '-text'"
      [class]="dialogClasses()"
      (cancel)="nativeCancel($event)"
      (close)="closed()"
    >
      @if (isOpen()) {
        <div class="flex items-center justify-between gap-3">
          <h2 [id]="dialogId() + '-title'" [class]="titleClasses()">
            {{ heading() }}
          </h2>
          @if (sheet()) {
            <!-- Ordinateur seulement (BO-PC-Actions) : au téléphone la feuille se ferme par « Annuler ». -->
            <button
              [id]="cancelId() + '-close'"
              type="button"
              aria-label="Fermer"
              class="hidden size-11 shrink-0 items-center justify-center text-gray lg:flex"
              (click)="cancel.emit()"
            >
              <svg
                aria-hidden="true"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          }
        </div>
        <div [id]="dialogId() + '-text'" [class]="textClasses()"><ng-content /></div>
        <div [class]="buttonsClasses()">
          <ng-container [ngTemplateOutlet]="sheet() ? cancelButton : confirmButton" />
          <ng-container [ngTemplateOutlet]="sheet() ? confirmButton : cancelButton" />
        </div>
        <ng-template #confirmButton>
          <button
            [id]="confirmId()"
            type="button"
            [class]="confirmClasses()"
            [class.opacity-60]="busy()"
            [attr.aria-disabled]="busy() || null"
            (click)="busy() || confirm.emit()"
          >
            @if (confirmLabelWide(); as wide) {
              <span class="lg:hidden">{{ confirmLabel() }}</span>
              <span class="hidden lg:inline">{{ wide }}</span>
            } @else {
              {{ confirmLabel() }}
            }
          </button>
        </ng-template>
        <ng-template #cancelButton>
          <button
            [id]="cancelId()"
            type="button"
            [class]="cancelClasses()"
            [class.opacity-60]="busy()"
            [attr.aria-disabled]="busy() || null"
            (click)="busy() || cancel.emit()"
          >
            {{ cancelLabel() }}
          </button>
        </ng-template>
      }
    </dialog>
  `,
})
export class BoConfirmDialog {
  private readonly injector = inject(Injector);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private trigger: HTMLElement | null = null;
  /** Vrai quand la fermeture est demandée par l'écran (il gère lui-même le focus ensuite). */
  private closingByScreen = false;

  readonly dialogId = input.required<string>();
  readonly heading = input.required<string>();
  readonly confirmLabel = input.required<string>();
  readonly confirmId = input.required<string>();
  readonly cancelLabel = input.required<string>();
  readonly cancelId = input.required<string>();
  /** Cible du focus à la fermeture si l'élément déclencheur n'est pas connu (Safari ne focalise pas un bouton cliqué). */
  readonly returnFocusId = input<string | null>(null);
  /**
   * Libellé de confirmation à partir de 1024 px, quand il diffère de celui du téléphone (« Supprimer » → « Supprimer
   * l'action », BO-Mobile-Action et BO-PC-Actions).
   */
  readonly confirmLabelWide = input<string | null>(null);
  /**
   * Bouton qui reçoit le focus à l'ouverture (SPEC 027, FR-005). Par défaut l'annulation, pour qu'une touche Entrée par
   * réflexe ne perde rien ; `confirm` seulement si la validation ne supprime, ne retire et n'abandonne rien.
   */
  readonly initialFocus = input<'cancel' | 'confirm'>('cancel');
  /** `danger` : confirmation en rouge d'erreur (suppression) ; `navy` : en bleu nuit (BO-Mobile-Transparence) ; sinon or. */
  readonly tone = input<'default' | 'danger' | 'navy'>('default');
  /**
   * Feuille en bas d'écran sous 1024 px (boutons côte à côte), boîte centrée de 520 px au-delà, avec une croix et des
   * boutons alignés à droite. Faux : boîte centrée sur toute la largeur, boutons empilés (publication).
   */
  readonly sheet = input(false);
  /** Envoi en cours : ni l'annulation ni Échap ne ferment la boîte, elles n'arrêteraient pas l'envoi. */
  readonly busy = input(false);
  readonly confirm = output<void>();
  /** Fermeture par Échap ou `dismiss()` : rien n'a été choisi, le focus est déjà rendu. */
  readonly dismissed = output<void>();

  protected readonly dialogClasses = computed(() =>
    this.sheet()
      ? 'm-0 mt-auto w-full max-w-none rounded-t-[22px] rounded-b-none border-0 bg-white px-4 pt-5.5 pb-6.5 text-ink backdrop:bg-navy/45 lg:m-auto lg:w-130 lg:rounded-[20px] lg:border lg:border-line lg:p-6'
      : 'm-auto w-[calc(100%-2rem)] max-w-md rounded-card border border-line bg-white p-5 text-ink backdrop:bg-navy/50',
  );
  protected readonly titleClasses = computed(() =>
    this.sheet()
      ? 'text-[19px] font-bold lg:text-xl lg:font-semibold'
      : 'font-heading text-[20px] font-extrabold',
  );
  /** Texte : gris au téléphone ; encre sur ordinateur pour la feuille de suppression (BO-PC-Actions). */
  protected readonly textClasses = computed(() =>
    this.sheet() ? 'mt-2 text-[15px] leading-normal text-gray lg:text-ink' : 'mt-2 text-gray',
  );
  protected readonly buttonsClasses = computed(() =>
    this.sheet()
      ? 'mt-3.5 grid grid-cols-2 gap-2.5 lg:mt-4 lg:flex lg:justify-end lg:gap-2'
      : 'mt-4 flex flex-col gap-2',
  );
  protected readonly confirmClasses = computed(() => {
    const color = {
      default: 'bg-gold text-navy',
      danger: 'bg-error text-white',
      navy: 'bg-navy text-white',
    }[this.tone()];
    return this.sheet()
      ? `min-h-13 rounded-[14px] px-4 text-[15.5px] font-semibold lg:min-h-11 lg:rounded-xl lg:text-[15px] ${color}`
      : `min-h-12 rounded-field px-4 text-base font-bold ${color}`;
  });
  protected readonly cancelClasses = computed(() =>
    this.sheet()
      ? 'min-h-13 rounded-[14px] border-[1.5px] border-field bg-white px-4 text-[15.5px] font-semibold text-navy lg:min-h-11 lg:rounded-xl lg:text-[15px] lg:font-medium'
      : 'min-h-12 rounded-field border border-navy bg-white px-4 text-base font-bold text-navy',
  );
  readonly cancel = output<void>();

  readonly isOpen = signal(false);

  open(): void {
    const active = document.activeElement;
    this.trigger = active instanceof HTMLElement && active !== document.body ? active : null;
    this.isOpen.set(true);
    afterNextRender(
      () => {
        const dialog = this.dialog().nativeElement;
        if (!dialog.open) {
          typeof dialog.showModal === 'function'
            ? dialog.showModal()
            : dialog.setAttribute('open', '');
        }
        const first = this.initialFocus() === 'confirm' ? this.confirmId() : this.cancelId();
        document.getElementById(first)?.focus();
      },
      { injector: this.injector },
    );
  }

  /** Ferme sans rendre le focus : l'écran le place lui-même (ex. sur un champ à compléter). */
  close(): void {
    this.closingByScreen = true;
    this.isOpen.set(false);
    const dialog = this.dialog().nativeElement;
    if (dialog.open) {
      typeof dialog.close === 'function' ? dialog.close() : dialog.removeAttribute('open');
    }
    this.closingByScreen = false;
  }

  /** Ferme comme Échap : le focus revient à ce qui a ouvert la boîte. */
  dismiss(): void {
    const dialog = this.dialog().nativeElement;
    typeof dialog.close === 'function' ? dialog.close() : this.closed();
  }

  /** Méthode sans valeur de retour : Angular annule l'événement si l'expression du gabarit vaut `false`. */
  protected nativeCancel(event: Event): void {
    if (this.busy()) {
      event.preventDefault();
    }
  }

  /** Échap ou fermeture native : le focus revient à ce qui a ouvert la boîte. */
  protected closed(): void {
    if (this.closingByScreen || !this.isOpen()) {
      return;
    }
    // Un second Échap ferme malgré tout l'élément natif : la boîte est rouverte jusqu'à la réponse.
    if (this.busy()) {
      this.dialog().nativeElement.showModal?.();
      return;
    }
    this.isOpen.set(false);
    this.dismissed.emit();
    const returnId = this.returnFocusId();
    const target = this.trigger ?? (returnId ? document.getElementById(returnId) : null);
    afterNextRender(() => target?.focus(), { injector: this.injector });
  }
}
