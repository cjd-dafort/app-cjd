import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SessionService } from '../../auth/session.service';
import { cashError } from '../cash/cash.service';
import { TransparencyStatus, publishedLabel } from './reports.models';
import { ReportsService } from './reports.service';

/**
 * Carte « Transparence sur le site » (US6.5, FR-012 ; BO-Mobile-Rapports et BO-PC-Rapports) : état de la synthèse de
 * l'exercice affiché, « Voir sur le site » et, pour l'administrateur, l'accès à l'écran qui le vérifie et le publie
 * (SPEC 015.2 : aucune publication sans confirmation).
 */
@Component({
  selector: 'bo-transparency-card',
  imports: [RouterLink],
  template: `
    <section
      aria-labelledby="reports-transparency-title"
      class="flex flex-col gap-2.5 rounded-card border border-line bg-white p-4"
    >
      <div class="flex items-center justify-between gap-2">
        <h2 id="reports-transparency-title" class="text-base font-semibold">
          Transparence sur le site
        </h2>
        <span
          id="reports-transparency-pill"
          class="inline-flex items-center rounded-full px-2.5 py-0.5 text-[12.5px] font-medium whitespace-nowrap"
          [class]="pill().classes"
          >{{ pill().label }}</span
        >
      </div>
      <div role="alert" class="empty:hidden">
        @if (error(); as e) {
          <p class="rounded-field bg-error-bg p-3 text-[14px] text-error">{{ e }}</p>
        }
      </div>
      <p id="reports-transparency-state" class="text-[14px] text-neutral">
        {{ wide() ? wideStateLabel() : stateLabel() }}
      </p>
      @if (status()?.figuresChanged) {
        <p id="reports-transparency-changed" class="text-[13.5px] font-medium text-warning">
          Chiffres modifiés depuis la publication : republiez pour mettre le site à jour.
        </p>
      }
      @if (status()?.publishedAt && !status()?.onSite) {
        <p class="text-[13px] text-gray">Le site montre la synthèse d’un exercice plus récent.</p>
      }
      <!-- Téléphone : boutons empilés ; ordinateur : colonnes égales (BO-Mobile-Rapports, BO-PC-Rapports). -->
      <div class="grid gap-2 lg:auto-cols-fr lg:grid-flow-col">
        @if (status()?.onSite) {
          <a
            id="reports-transparency-site"
            href="/fr/transparence"
            target="_blank"
            rel="noopener"
            class="flex min-h-12 items-center justify-center rounded-field border-[1.5px] border-navy bg-white px-4 text-[14px] font-medium text-navy lg:min-h-11 lg:border-button-line"
            >Voir<span class="lg:sr-only">&nbsp;sur le site</span
            ><span class="sr-only"> (nouvel onglet)</span></a
          >
        }
        @if (isAdmin()) {
          <a
            id="reports-transparency-edit"
            [routerLink]="['/reports/transparency', year()]"
            class="flex min-h-12 items-center justify-center rounded-field bg-navy px-4 text-[14px] font-semibold text-white lg:min-h-11 lg:border-[1.5px] lg:border-button-line lg:bg-white lg:font-medium lg:text-navy"
            >{{ status()?.publishedAt ? 'Republier' : 'Préparer le bilan' }}</a
          >
        }
      </div>
    </section>
  `,
})
export class TransparencyCard {
  private readonly service = inject(ReportsService);
  protected readonly isAdmin = inject(SessionService).isAdmin;

  readonly year = input.required<number>();
  /** Planche `BO-PC-Rapports`. */
  readonly wide = input(false);
  readonly status = signal<TransparencyStatus | null>(null);
  readonly error = signal<string | null>(null);

  constructor() {
    effect(() => {
      const year = this.year();
      untracked(() => void this.load(year));
    });
  }

  protected pill() {
    const s = this.status();
    if (!s?.publishedAt) {
      return { label: 'Non publié', classes: 'bg-neutral-bg text-neutral' };
    }
    if (s.figuresChanged || s.status === 'PUBLISHED_MODIFIED') {
      return { label: 'Modifié', classes: 'bg-warning-bg text-warning' };
    }
    return { label: 'Publié', classes: 'bg-success-bg text-success' };
  }

  protected stateLabel(): string {
    const s = this.status();
    if (s === null) {
      return 'Synthèse non publiée sur le site.';
    }
    const label = publishedLabel(s);
    return s.status === 'PUBLISHED_MODIFIED'
      ? `${label} La version de travail a changé depuis.`
      : label;
  }

  /** La planche parle des donateurs ayant accepté d'être cités ; aucun ne l'est (SPEC 015, FR-010). */
  protected wideStateLabel(): string {
    const s = this.status();
    if (!s?.publishedAt) {
      return this.stateLabel();
    }
    return `${this.stateLabel()} Aucun donateur particulier n’est nommé.`;
  }

  private async load(year: number): Promise<void> {
    this.error.set(null);
    try {
      const all = await this.service.transparencyStatuses();
      this.status.set(all.find((s) => s.year === year) ?? null);
    } catch (e) {
      this.error.set(cashError(e));
    }
  }
}
