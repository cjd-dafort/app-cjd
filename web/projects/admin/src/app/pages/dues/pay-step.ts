import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
  afterNextRender,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { SessionService } from '../../auth/session.service';
import { problemOf } from '../../shared/api-errors';
import { UndoToast } from '../../shared/undo-toast';
import { Account } from '../cash/cash.models';
import { CashService, cashError } from '../cash/cash.service';
import { AMOUNT_PLACEHOLDER, DueLine, MONTHS, dueFor, formatMru, todayIso } from './dues.models';
import { DuesService } from './dues.service';

const ARM_DELAY = 600;
const UNDO_REASON = 'Annulé juste après la saisie';

/**
 * Étape « Encaisser » du panneau (SPEC 014.4, FR-003 ; BO-PC-Registre et BO-PC-Cotisations) : mois dus déjà choisis,
 * trois mois d'avance, compte, et une recette créée en caisse. Montant partiel ou autre date : le formulaire complet.
 */
@Component({
  selector: 'bo-pay-step',
  imports: [RouterLink],
  host: { class: 'flex min-h-0 flex-1 flex-col', '(keydown.escape)': 'escape($event)' },
  template: `
    <div class="relative flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-[18px] py-3.5">
      @if (position(); as p) {
        <span class="self-start rounded-full bg-blue-soft px-3 py-0.5 text-[12.5px] text-navy">{{
          p
        }}</span>
      }
      <div class="flex items-baseline justify-between gap-2.5">
        <h3 #heading tabindex="-1" class="font-body text-[15px] font-semibold">
          À encaisser<span class="sr-only"> pour {{ line().name }} {{ position() }}</span>
        </h3>
        <span class="text-[26px] font-semibold whitespace-nowrap tabular-nums">{{
          formatMru(total())
        }}</span>
      </div>
      <div role="alert" class="empty:hidden">
        @if (error(); as e) {
          <p class="rounded-field bg-error-bg p-3 text-error">{{ e }}</p>
        }
      </div>
      @if (unknown()) {
        <p class="rounded-field bg-warning-bg p-3 text-warning-ink">
          {{ placeholder }} : rien à encaisser tant que la catégorie ou le barème manque.
        </p>
      } @else {
        <div role="group" aria-label="Mois à payer" class="grid grid-cols-3 gap-2">
          @for (m of choices(); track m.index) {
            <button
              type="button"
              [id]="'pay-month-' + m.index"
              [attr.aria-pressed]="m.on"
              class="flex min-h-[52px] flex-col justify-center rounded-field border-[1.5px] px-2.5 py-2 text-start"
              [class]="m.on ? 'border-navy bg-navy text-white' : 'border-line bg-white'"
              (click)="toggle(m.index)"
            >
              <span class="text-[14px] font-semibold">{{ m.label }}</span>
              <span class="text-[12.5px]">{{ m.note }}</span>
            </button>
          }
        </div>
        <div class="flex flex-col gap-1">
          <span id="pay-account-label" class="text-[13px] text-gray">Reçu sur le compte</span>
          <div
            role="group"
            aria-labelledby="pay-account-label"
            class="grid auto-cols-fr grid-flow-col gap-[3px] rounded-[11px] bg-track p-[3px]"
          >
            @for (a of accounts(); track a.id) {
              <button
                type="button"
                [id]="'pay-account-' + a.id"
                [attr.aria-pressed]="a.id === accountId()"
                class="min-h-11 min-w-0 rounded-lg px-1 text-[14px] leading-tight break-words"
                [class]="a.id === accountId() ? 'bg-navy font-semibold text-white' : 'text-neutral'"
                (click)="accountId.set(a.id)"
              >
                {{ a.name }}
              </button>
            }
          </div>
          @if (noAccount()) {
            <p class="text-[14px] text-gray">
              Aucun compte actif.
              <a routerLink="/cash" class="font-medium text-blue underline"
                >Créer un compte dans la caisse</a
              >
            </p>
          }
        </div>
        <p class="text-[13px] leading-normal text-gray">
          Une recette « Cotisations » est créée dans la caisse. Montant partiel ou autre date :
          <a
            id="pay-full-form"
            routerLink="/dues/pay"
            [queryParams]="{ member: line().memberId, year: year() }"
            class="text-blue underline"
            >formulaire complet</a
          >.
        </p>
      }
    </div>
    <div class="flex shrink-0 gap-2 border-t border-line-soft px-[18px] py-3">
      @if (position()) {
        <button
          id="pay-skip"
          type="button"
          [class]="secondary"
          [attr.aria-disabled]="busy()"
          (click)="leave(skip)"
        >
          Passer
        </button>
      }
      <button
        id="pay-back"
        type="button"
        [class]="secondary"
        [attr.aria-disabled]="busy()"
        (click)="leave(back)"
      >
        Retour
      </button>
      <button
        id="pay-confirm"
        type="button"
        class="min-h-11 flex-[2] rounded-field bg-gold px-2 font-bold whitespace-nowrap text-navy disabled:opacity-60 aria-disabled:opacity-60"
        [disabled]="!ready()"
        [attr.aria-disabled]="busy()"
        [attr.aria-label]="chosen().length ? 'Encaisser ' + formatMru(total()) : null"
        (click)="pay()"
      >
        {{
          chosen().length ? 'Encaisser ' + total().toLocaleString('fr-FR') : 'Choisissez un mois'
        }}
      </button>
    </div>
  `,
})
export class PayStep {
  private readonly dues = inject(DuesService);
  private readonly cash = inject(CashService);
  private readonly toast = inject(UndoToast);
  private destroyed = false;
  private readonly session = inject(SessionService);

  readonly line = input.required<DueLine>();
  readonly year = input.required<number>();
  readonly position = input<string | null>(null);
  /** Cotisation modifiée (encaissée, annulée, ou changée ailleurs) : l'écran relit sa liste. */
  readonly changed = input.required<() => void>();
  readonly paid = output<void>();
  readonly skip = output<void>();
  readonly back = output<void>();

  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');

  protected readonly formatMru = formatMru;
  protected readonly placeholder = AMOUNT_PLACEHOLDER;
  protected readonly secondary =
    'min-h-11 flex-1 rounded-field border-[1.5px] border-line bg-white px-2 font-medium text-navy aria-disabled:opacity-60';

  protected readonly accounts = signal<Account[]>([]);
  protected readonly noAccount = signal(false);
  protected readonly accountId = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = linkedSignal<string, string | null>({
    source: () => this.line().memberId,
    computation: () => null,
  });

  protected readonly unknown = computed(() => this.line().status === 'UNKNOWN_AMOUNT');

  /** Mois dus d'avance cochés ; sans dette, le premier mois à venir. Recalculé quand la cotisation change. */
  protected readonly chosen = linkedSignal<readonly number[]>(() => {
    const line = this.line();
    if (line.dueMonths.length) {
      return line.dueMonths;
    }
    const next = line.months.findIndex((m) => m.state === 'UPCOMING');
    return next < 0 ? [] : [next];
  });

  protected readonly choices = computed(() => {
    const months = this.line().months.map((month, index) => ({ ...month, index }));
    const due = months.filter((m) => m.state === 'DUE' || m.state === 'PARTIAL');
    const ahead = months.filter((m) => m.state === 'UPCOMING').slice(0, due.length ? 3 : 4);
    return [...due, ...ahead].map((m) => ({
      index: m.index,
      label: MONTHS[m.index],
      on: this.chosen().includes(m.index),
      note:
        m.state === 'PARTIAL'
          ? `Reste ${m.remaining.toLocaleString('fr-FR')}`
          : m.state === 'DUE'
            ? `${m.remaining.toLocaleString('fr-FR')} dus`
            : `Avance ${m.remaining.toLocaleString('fr-FR')}`,
    }));
  });

  protected readonly total = computed(() => dueFor(this.line(), this.chosen()));
  /** Faux un instant sur un membre enchaîné : un double-clic ne l'encaisse pas avec le précédent. */
  private readonly armed = signal(true);
  protected readonly ready = computed(
    () => this.armed() && !this.unknown() && this.total() > 0 && this.accountId() !== null,
  );
  /** Rien de saisi que « Échap » ferait perdre. */
  private edited(): boolean {
    return false;
  }

  ngOnInit(): void {
    if (this.position() && !this.position()!.startsWith('Membre 1 ')) {
      this.armed.set(false);
      setTimeout(() => this.armed.set(true), ARM_DELAY);
    }
  }

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.destroyed = true));
    afterNextRender(() => this.heading()?.nativeElement.focus());
    void this.loadAccounts();
  }

  private async loadAccounts(): Promise<void> {
    try {
      const active = (await this.cash.accounts()).accounts.filter((a) => a.active);
      this.accounts.set(active);
      this.noAccount.set(!active.length);
      // « Espèces » présélectionné, comme sur la planche.
      this.accountId.set((active.find((a) => a.type === 'CASH') ?? active[0])?.id ?? null);
    } catch (error) {
      this.error.set(cashError(error));
    }
  }

  protected toggle(month: number): void {
    this.chosen.update((chosen) =>
      chosen.includes(month)
        ? chosen.filter((m) => m !== month)
        : [...chosen, month].sort((a, b) => a - b),
    );
  }

  /** Pas de départ pendant l'envoi : sa réponse concernerait alors un autre membre. */
  protected leave(to: { emit(): void }): void {
    if (!this.busy()) {
      to.emit();
    }
  }

  protected escape(event: Event): void {
    event.stopPropagation();
    if (!(event as KeyboardEvent).isComposing && !this.edited()) {
      this.leave(this.back);
    }
  }

  protected async pay(): Promise<void> {
    if (this.busy() || !this.ready()) {
      return;
    }
    const { memberId, name } = this.line();
    const total = this.total();
    const changed = this.changed();
    this.busy.set(true);
    this.error.set(null);
    try {
      const recorded = await this.dues.pay(memberId, this.year(), {
        months: [...this.chosen()],
        amount: total,
        expectedDue: total,
        paidOn: todayIso(),
        accountId: this.accountId()!,
        note: null,
      });
      this.cash.changed();
      changed();
      // Seul l'administrateur annule un paiement (SPEC 014, FR-002) : « Annuler » n'est proposé qu'à lui.
      this.toast.show(
        `${formatMru(total)} encaissés pour ${name}`,
        this.session.isAdmin() ? () => void this.undo(recorded.id, changed) : undefined,
      );
      this.paid.emit();
    } catch (error) {
      // Étape quittée entre-temps : l'échec doit quand même se voir, avec le nom du membre.
      if (this.destroyed) {
        this.toast.fail(`${name} : ${cashError(error)}`);
      }
      this.error.set(cashError(error));
      if (problemOf(error)?.['code'] === 'DUES_CHANGED') {
        changed();
      }
    } finally {
      this.busy.set(false);
    }
  }

  /** Les mois redeviennent dus et la contre-opération est créée en caisse (FR-002). */
  private async undo(payment: string, changed: () => void): Promise<void> {
    try {
      await this.dues.cancelPayment(payment, UNDO_REASON);
      this.cash.changed();
      changed();
      this.toast.show('Encaissement annulé : la contre-opération est en caisse.');
    } catch (error) {
      this.toast.fail(cashError(error));
    }
  }
}
