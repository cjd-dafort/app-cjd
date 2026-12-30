import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiIcon } from 'ui';

/**
 * Coque d'une page dédiée ouverte depuis une liste (planches `BO-*-Bureau-Partenaire`, `BO-*-Bureau-Membre`,
 * `BO-*-Anciens`) : retour au téléphone, fil d'Ariane dès 1024 px, chargement, erreur, « Recharger » après un conflit.
 * Avec `formId`, « Annuler » et « Enregistrer » sont dans l'en-tête sur ordinateur, dans une barre en bas au téléphone.
 */
@Component({
  selector: 'bo-form-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, RouterLink, UiIcon],
  template: `
    <ng-template #trail>
      <nav aria-label="Fil d’Ariane" class="text-[13px] text-gray">
        <a [routerLink]="parentLink()" class="text-blue underline underline-offset-2">{{
          parentLabel()
        }}</a>
        <span aria-hidden="true"> › </span>{{ crumb() }}
      </nav>
    </ng-template>

    <ng-template #actions>
      @if (wide()) {
        <p [id]="idPrefix() + '-save-reason'" role="status" class="me-1.5 text-[13px] text-gray">
          {{ saveReason() }}
        </p>
      }
      <a
        [id]="idPrefix() + '-cancel'"
        [routerLink]="parentLink()"
        [fragment]="parentFragment()"
        class="flex min-h-13 flex-1 items-center justify-center rounded-xl border-[1.5px] border-line-strong bg-white px-4 text-[15px] font-medium text-navy lg:min-h-11 lg:flex-none"
        >Annuler</a
      >
      <button
        [id]="idPrefix() + '-save'"
        type="submit"
        [attr.form]="formId()"
        class="flex min-h-13 flex-2 items-center justify-center gap-2 rounded-xl bg-navy px-4 text-[15px] font-semibold text-white disabled:opacity-60 lg:min-h-11 lg:flex-none"
        [class.lg:bg-gold]="gold()"
        [class.lg:text-navy]="gold()"
        [disabled]="saveDisabled() || loading() || (wide() && !!saveReason())"
        [attr.aria-describedby]="wide() && saveReason() ? idPrefix() + '-save-reason' : null"
      >
        @if (wide() && !gold()) {
          <ui-icon name="check" [size]="18" />
        }
        Enregistrer
      </button>
    </ng-template>

    <main class="flex min-h-full flex-col pb-28 lg:pb-8">
      <header
        class="flex items-center gap-1 border-b border-line bg-white py-2 ps-1 pe-4 lg:items-end lg:justify-between lg:gap-6 lg:bg-sand lg:px-8 lg:pt-5 lg:pb-4"
      >
        @if (!wide()) {
          <a
            [id]="idPrefix() + '-back'"
            [routerLink]="parentLink()"
            [fragment]="parentFragment()"
            aria-label="Retour"
            class="flex size-11 shrink-0 items-center justify-center text-ink"
          >
            <ui-icon name="chevron" [size]="22" class="rotate-180 rtl:rotate-0" />
          </a>
        }
        <div class="flex min-w-0 flex-col gap-1">
          @if (wide() && !crumbBelow()) {
            <ng-container [ngTemplateOutlet]="trail" />
          }
          <h1
            [id]="idPrefix() + '-heading'"
            tabindex="-1"
            class="text-[17px] font-semibold text-ink lg:font-heading lg:text-[26px] lg:font-extrabold"
          >
            {{ heading() }}
          </h1>
          @if (wide() && crumbBelow()) {
            <ng-container [ngTemplateOutlet]="trail" />
          }
        </div>
        @if (wide() && formId()) {
          <div class="flex items-center gap-2">
            <ng-container [ngTemplateOutlet]="actions" />
          </div>
        }
      </header>

      <div class="flex flex-col gap-4 px-4 pt-4.5 lg:px-8 lg:pt-5.5">
        <div role="status" class="empty:hidden">
          @if (loading()) {
            <p class="text-gray">Chargement…</p>
          } @else if (message()) {
            <p
              [id]="idPrefix() + '-message'"
              class="rounded-field bg-success-bg p-3 text-sm text-success"
            >
              {{ message() }}
            </p>
          }
        </div>
        <div role="alert" class="empty:hidden">
          @if (error(); as text) {
            <p class="rounded-field bg-warning-bg p-3 text-sm text-error">{{ text }}</p>
          }
        </div>
        @if (conflicted()) {
          <button
            id="reload-conflict"
            type="button"
            class="min-h-12 self-start rounded-field border border-navy bg-white px-4 text-base font-semibold text-navy"
            (click)="reload.emit()"
          >
            Recharger
          </button>
        }
        <ng-content />
      </div>

      @if (!wide() && formId()) {
        <div
          class="fixed inset-x-0 bottom-[var(--tabbar-h)] z-10 flex gap-2.5 border-t border-line bg-white px-4 py-3"
        >
          <ng-container [ngTemplateOutlet]="actions" />
        </div>
      }
    </main>
  `,
})
export class BoFormPage {
  /** Préfixe des identifiants : `partner` → `partner-save`, `partner-cancel`, `partner-back`… */
  readonly idPrefix = input.required<string>();
  readonly heading = input.required<string>();
  /** Dernier maillon du fil d'Ariane. */
  readonly crumb = input.required<string>();
  readonly parentLabel = input.required<string>();
  readonly parentLink = input.required<string>();
  readonly parentFragment = input<string | undefined>(undefined);
  /** Formulaire envoyé par « Enregistrer » ; nul : page sans barre d'actions. */
  readonly formId = input<string | null>(null);
  readonly saveDisabled = input(false);
  /** Planche `BO-PC-Subvention-Form` : « Enregistrer » en or et fil d'Ariane sous le titre. */
  readonly gold = input(false);
  readonly crumbBelow = input(false);
  /** Ordinateur : pourquoi « Enregistrer » est grisé, écrit à côté (SPEC 015.5) ; nul : aucune raison. */
  readonly saveReason = input<string | null>(null);
  readonly loading = input(false);
  readonly message = input<string | null>(null);
  readonly error = input<string | null>(null);
  readonly conflicted = input(false);
  readonly reload = output<void>();

  /** Dès 1024 px, les actions sont dans l'en-tête ; en dessous, dans une barre en bas (le balisage diffère). */
  protected readonly wide = signal(false);

  constructor() {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const query = window.matchMedia('(min-width: 64rem)');
      const follow = (e: { matches: boolean }) => this.wide.set(e.matches);
      follow(query);
      query.addEventListener('change', follow);
      inject(DestroyRef).onDestroy(() => query.removeEventListener('change', follow));
    }
  }
}
