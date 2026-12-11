import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SessionService } from '../../auth/session.service';
import { cashError } from '../cash/cash.service';
import { TransparencyStatus, publishedLabel } from './reports.models';
import { ReportsService } from './reports.service';

/**
 * Carte « Transparence sur le site » (US6.5, FR-012 ; BO-Mobile-Rapports et BO-PC-Rapports) : état de la synthèse de
 * l'exercice affiché, « Voir sur le site » et, pour l'administrateur, « Republier » et l'accès à la préparation.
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
      <p id="reports-transparency-state" class="text-[14px] text-neutral">{{ stateLabel() }}</p>
      @if (status()?.figuresChanged) {
        <p id="reports-transparency-changed" class="text-[13.5px] font-medium text-warning">
          Chiffres modifiés depuis la publication : republiez pour mettre le site à jour.
        </p>
      }
      @if (status()?.publishedAt && !status()?.onSite) {
        <p class="text-[13px] text-gray">Le site montre la synthèse d’un exercice plus récent.</p>
      }
      <div role="status" class="text-[13.5px] text-success empty:hidden">{{ message() }}</div>
      <div class="flex flex-wrap gap-2">
        @if (status()?.onSite) {
          <a
            id="reports-transparency-site"
            href="/fr/transparence"
            target="_blank"
            rel="noopener"
            class="flex min-h-11 items-center rounded-field border-[1.5px] border-line bg-white px-4 text-[14px] font-medium text-navy"
            >Voir sur le site<span class="sr-only"> (nouvel onglet)</span></a
          >
        }
        @if (isAdmin()) {
          @if (status()?.publishedAt) {
            <button
              id="reports-transparency-republish"
              type="button"
              class="min-h-11 rounded-field bg-navy px-4 text-[14px] font-semibold text-white"
              [disabled]="busy()"
              (click)="republish()"
            >
              Republier
            </button>
          }
          <a
            id="reports-transparency-edit"
            [routerLink]="['/reports/transparency', year()]"
            class="flex min-h-11 items-center px-1 text-[14px] font-medium text-blue"
            >{{ status()?.publishedAt ? 'Modifier la synthèse' : 'Préparer la synthèse' }}</a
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
  readonly status = signal<TransparencyStatus | null>(null);
  readonly error = signal<string | null>(null);
  readonly message = signal('');
  readonly busy = signal(false);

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

  private async load(year: number): Promise<void> {
    this.error.set(null);
    try {
      const all = await this.service.transparencyStatuses();
      this.status.set(all.find((s) => s.year === year) ?? null);
    } catch (e) {
      this.error.set(cashError(e));
    }
  }

  protected async republish(): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    this.message.set('');
    try {
      const editor = await this.service.transparency(this.year());
      const published = await this.service.publishTransparency(this.year(), editor.draft.version);
      this.status.set(published.status);
      this.message.set('Synthèse republiée : le site est à jour dans la minute.');
    } catch (e) {
      this.error.set(cashError(e));
    } finally {
      this.busy.set(false);
    }
  }
}
