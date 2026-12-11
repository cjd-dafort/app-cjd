import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { Allocation, AllocationOptions } from '../reports/reports.models';
import { ReportsService } from '../reports/reports.service';
import { cashError } from './cash.service';
import { moment } from './dates';

/**
 * Rattachement d'une opération (SPEC 015, US2, FR-005 ; champ sans planche, research R-13) : deux listes natives
 * « Subvention » et « Action », enregistrées dès qu'on les change. L'opération elle-même n'est pas modifiée. Absent
 * pour un transfert ou une contre-passation (le parent ne l'affiche pas). Historique repliable.
 */
@Component({
  selector: 'bo-allocation-field',
  template: `
    <section
      aria-labelledby="allocation-heading"
      class="flex flex-col gap-3 rounded-card border border-line bg-white p-3"
    >
      <h3 id="allocation-heading" class="font-semibold">Subvention / Action</h3>
      <div role="alert" class="empty:hidden">
        @if (error(); as e) {
          <p class="rounded-field bg-error-bg p-3 text-[14px] text-error">{{ e }}</p>
        }
      </div>
      <div class="flex flex-col gap-1">
        <label for="allocation-grant" class="text-[14px] text-gray">Subvention</label>
        <select
          id="allocation-grant"
          class="min-h-11 rounded-field border-[1.5px] border-field bg-white px-3 text-base"
          [disabled]="busy()"
          (change)="change('grant', $any($event.target).value)"
        >
          <option value="" [selected]="!allocation()?.grantId">Aucune</option>
          @for (g of grantOptions(); track g.id) {
            <option [value]="g.id" [selected]="g.id === allocation()?.grantId">
              {{ g.label }}
            </option>
          }
        </select>
      </div>
      <div class="flex flex-col gap-1">
        <label for="allocation-action" class="text-[14px] text-gray">Action</label>
        <select
          id="allocation-action"
          class="min-h-11 rounded-field border-[1.5px] border-field bg-white px-3 text-base"
          [disabled]="busy()"
          (change)="change('action', $any($event.target).value)"
        >
          <option value="" [selected]="!allocation()?.actionId">Aucune</option>
          @for (a of options().actions; track a.id) {
            <option [value]="a.id" [selected]="a.id === allocation()?.actionId">
              {{ a.label }}
            </option>
          }
        </select>
      </div>
      <p role="status" class="text-[13px] text-gray empty:hidden">{{ saved() }}</p>
      @if (allocation()?.history?.length) {
        <details class="text-[14px]">
          <summary class="flex min-h-11 cursor-pointer items-center font-medium text-blue">
            Historique du rattachement
          </summary>
          <ol class="flex flex-col gap-1">
            @for (h of allocation()!.history; track $index) {
              <li>
                {{ moment(h.changedAt) }} · {{ h.changedBy }} :
                {{ describe(h.grantBefore, h.actionBefore) }} →
                {{ describe(h.grantAfter, h.actionAfter) }}
              </li>
            }
          </ol>
        </details>
      }
    </section>
  `,
})
export class AllocationField {
  private readonly service = inject(ReportsService);

  readonly transactionId = input.required<string>();

  readonly options = signal<AllocationOptions>({ grants: [], actions: [], partners: [] });
  readonly allocation = signal<Allocation | null>(null);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly saved = signal('');
  /** Subventions en cours, plus celle déjà rattachée si elle est clôturée (pour l'afficher). */
  readonly grantOptions = signal<{ id: string; label: string }[]>([]);
  private names = new Map<string, string>();

  protected readonly moment = moment;

  constructor() {
    effect(() => {
      const id = this.transactionId();
      untracked(() => void this.load(id));
    });
  }

  private async load(id: string): Promise<void> {
    try {
      const [options, allocation] = await Promise.all([
        this.service.allocationOptions(),
        this.service.allocation(id),
      ]);
      this.options.set(options);
      this.names = new Map([...options.grants, ...options.actions].map((o) => [o.id, o.label]));
      await this.show(allocation);
    } catch (e) {
      this.error.set(cashError(e));
    }
  }

  private async show(allocation: Allocation): Promise<void> {
    this.allocation.set(allocation);
    const grants = [...this.options().grants];
    if (allocation.grantId && !grants.some((g) => g.id === allocation.grantId)) {
      try {
        const grant = await this.service.grant(allocation.grantId);
        const label = `${grant.funder} · ${grant.title} (clôturée)`;
        grants.push({ id: grant.id, label });
        this.names.set(grant.id, label);
      } catch {
        grants.push({ id: allocation.grantId, label: 'Subvention clôturée' });
      }
    }
    this.grantOptions.set(grants);
  }

  protected describe(grantId: string | null, actionId: string | null): string {
    const parts = [
      grantId ? (this.names.get(grantId) ?? 'subvention') : null,
      actionId ? (this.names.get(actionId) ?? 'action') : null,
    ].filter((p): p is string => p !== null);
    return parts.length ? parts.join(' + ') : 'aucun';
  }

  protected async change(which: 'grant' | 'action', value: string): Promise<void> {
    const current = this.allocation();
    if (!current) {
      return;
    }
    const grantId = which === 'grant' ? value || null : current.grantId;
    const actionId = which === 'action' ? value || null : current.actionId;
    this.busy.set(true);
    this.error.set(null);
    this.saved.set('');
    try {
      await this.show(
        await this.service.allocate(current.transactionId, grantId, actionId, current.version),
      );
      this.saved.set('Rattachement enregistré.');
    } catch (e) {
      this.error.set(cashError(e));
      // La liste revient à la valeur enregistrée.
      this.allocation.set({ ...current });
    } finally {
      this.busy.set(false);
    }
  }
}
