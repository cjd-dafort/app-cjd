import {
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { UiIcon, UiSegmentedTabs, UiTab } from 'ui';
import { UndoToast } from '../../shared/undo-toast';
import { cashError } from '../cash/cash.service';
import {
  DueLine,
  DueReminderDraft,
  PreferredLanguage,
  reminderDate,
  todayIso,
} from './dues.models';
import { DuesService } from './dues.service';
import { NO_PHONE, PopupBlockedError, openWhatsapp } from './whatsapp';

const PAYMENT_NAMES = { BANKILY: 'Bankily', MASRVI: 'Masrvi' } as const;

/**
 * Étape « Relancer » du panneau (SPEC 014.4, FR-004 ; mêmes règles que la SPEC 014.3) : message modifiable dans la
 * langue du membre, puis WhatsApp. Rien n'est envoyé automatiquement ; seule l'ouverture est notée.
 */
@Component({
  selector: 'bo-remind-step',
  imports: [UiIcon, UiSegmentedTabs],
  host: { class: 'flex min-h-0 flex-1 flex-col', '(keydown.escape)': 'escape($event)' },
  template: `
    <div class="relative flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-[18px] py-3.5">
      @if (position(); as p) {
        <span class="self-start rounded-full bg-blue-soft px-3 py-0.5 text-[12.5px] text-navy">{{
          p
        }}</span>
      }
      <h3 #heading tabindex="-1" class="sr-only">Relancer {{ line().name }} {{ position() }}</h3>
      <div role="alert" class="empty:hidden">
        @if (error(); as e) {
          <p class="rounded-field bg-error-bg p-3 text-error">{{ e }}</p>
        }
      </div>
      @if (draft(); as d) {
        <ui-segmented-tabs
          idPrefix="remind-language"
          label="Langue du message"
          tone="navy"
          [tabs]="languages"
          [selected]="language()"
          [panelFor]="panel"
          (selectedChange)="changeLanguage($event)"
        />
        <div
          id="remind-panel"
          role="tabpanel"
          [attr.aria-labelledby]="'remind-language-' + language()"
          class="flex flex-col gap-1"
        >
          <label for="remind-text" class="text-[13px] text-gray">Message, modifiable</label>
          <textarea
            id="remind-text"
            rows="9"
            class="w-full rounded-field border-[1.5px] border-field bg-success-bg px-3 py-2.5 text-[14px] leading-relaxed"
            [attr.lang]="language() === 'AR' ? 'ar' : 'fr'"
            [attr.dir]="language() === 'AR' ? 'rtl' : 'ltr'"
            [attr.aria-invalid]="textError() ? 'true' : null"
            [attr.aria-describedby]="textError() ? 'remind-text-error' : null"
            [value]="text()"
            (input)="edit($any($event.target).value)"
          ></textarea>
          @if (textError(); as e) {
            <p id="remind-text-error" class="text-[14px] text-error">{{ e }}</p>
          }
        </div>
        @if (missing().length) {
          <p class="rounded-field bg-warning-bg p-3 text-[13px] text-warning-ink">
            Numéro {{ missing().join(' et ') }} [À CONFIRMER] : il n’est pas cité dans le message.
          </p>
        }
        <p class="text-[13px] leading-normal text-gray">
          {{ last() }}. WhatsApp s’ouvre avec ce texte ; c’est vous qui l’envoyez.
        </p>
      } @else if (!error()) {
        <p role="status" class="text-gray">Chargement…</p>
      }
    </div>
    <div
      class="grid shrink-0 auto-cols-fr grid-flow-col gap-2 border-t border-line-soft px-[18px] py-3"
    >
      @if (position()) {
        <button
          id="remind-skip"
          type="button"
          [class]="secondary"
          [attr.aria-disabled]="busy()"
          (click)="leave(skip)"
        >
          Passer
        </button>
      }
      <button
        id="remind-back"
        type="button"
        [class]="secondary"
        [attr.aria-disabled]="busy()"
        (click)="leave(back)"
      >
        Retour
      </button>
      <button
        id="remind-send"
        type="button"
        class="flex min-h-11 items-center justify-center gap-2 rounded-field bg-success px-2 font-medium text-white disabled:opacity-60 aria-disabled:opacity-60"
        [disabled]="!draft()"
        [attr.aria-disabled]="busy()"
        (click)="send()"
      >
        <ui-icon name="whatsapp" [size]="17" />WhatsApp
      </button>
    </div>
  `,
})
export class RemindStep {
  private readonly dues = inject(DuesService);
  private readonly toast = inject(UndoToast);
  private destroyed = false;
  private readonly document = inject(DOCUMENT);

  readonly line = input.required<DueLine>();
  readonly year = input.required<number>();
  readonly position = input<string | null>(null);
  /** Relance notée : l'écran relit la fiche. */
  readonly changed = input.required<() => void>();
  readonly sent = output<void>();
  readonly skip = output<void>();
  readonly back = output<void>();

  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');

  protected readonly secondary =
    'min-h-11 rounded-field border-[1.5px] border-line bg-white px-2 font-medium text-navy aria-disabled:opacity-60';
  protected readonly languages: UiTab[] = [
    { value: 'FR', label: 'Français' },
    { value: 'AR', label: 'العربية', lang: 'ar' },
  ];
  protected readonly panel = () => 'remind-panel';

  protected readonly draft = signal<DueReminderDraft | null>(null);
  protected readonly language = signal<PreferredLanguage>('FR');
  private readonly edits = signal<Partial<Record<PreferredLanguage, string>>>({});
  protected readonly error = signal<string | null>(null);
  protected readonly textError = signal<string | null>(null);
  protected readonly busy = signal(false);

  private readonly memberId = computed(() => this.line().memberId);
  private sequence = 0;

  protected readonly text = computed(
    () => this.edits()[this.language()] ?? this.draft()?.texts[this.language()] ?? '',
  );
  protected readonly missing = computed(() =>
    (this.draft()?.missingPaymentNumbers ?? []).map((n) => PAYMENT_NAMES[n]),
  );
  protected readonly last = computed(() => {
    const at = this.draft()?.lastRemindedAt;
    if (!at) {
      return 'Jamais relancé cette année';
    }
    return at.slice(0, 10) === todayIso()
      ? 'Relance préparée aujourd’hui'
      : `Dernière relance : ${reminderDate(at)}`;
  });

  private edited(): boolean {
    return Object.keys(this.edits()).length > 0;
  }

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.destroyed = true));
    afterNextRender(() => this.heading()?.nativeElement.focus());
    effect(() => {
      const id = this.memberId();
      const year = this.year();
      untracked(() => void this.load(id, year));
    });
  }

  private async load(id: string, year: number): Promise<void> {
    const sequence = ++this.sequence;
    this.draft.set(null);
    this.edits.set({});
    this.error.set(null);
    this.textError.set(null);
    try {
      const draft = await this.dues.reminder(id, year);
      if (sequence === this.sequence) {
        this.language.set(draft.language);
        this.draft.set(draft);
      }
    } catch (error) {
      if (sequence === this.sequence) {
        this.error.set(cashError(error));
      }
    }
  }

  protected edit(text: string): void {
    this.edits.update((edits) => ({ ...edits, [this.language()]: text }));
    this.textError.set(null);
  }

  protected changeLanguage(value: string): void {
    this.language.set(value as PreferredLanguage);
    this.textError.set(null);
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

  /** La relance est notée avant que WhatsApp reçoive le message : refusée, la fenêtre se referme. */
  protected async send(): Promise<void> {
    const draft = this.draft();
    if (!draft || this.busy()) {
      return;
    }
    const text = this.text().trim();
    if (!text) {
      this.textError.set('Écrivez un message avant d’ouvrir WhatsApp');
      this.document.getElementById('remind-text')?.focus();
      return;
    }
    if (!draft.whatsappNumber) {
      this.error.set(NO_PHONE);
      return;
    }
    const url = `https://wa.me/${draft.whatsappNumber}?text=${encodeURIComponent(text)}`;
    const { memberId, name } = this.line();
    const changed = this.changed();
    this.busy.set(true);
    this.error.set(null);
    try {
      await openWhatsapp(
        this.document,
        async () => {
          await this.dues.recordReminder(memberId, this.year(), this.language());
          return { whatsappUrl: url };
        },
        true,
      );
      changed();
      this.toast.show(`Message prêt pour ${name} : envoyez-le dans WhatsApp`);
      this.sent.emit();
    } catch (error) {
      const message =
        error instanceof PopupBlockedError
          ? 'Le navigateur a bloqué la fenêtre de WhatsApp. Autorisez les fenêtres pour ce site, puis réessayez : rien n’a été noté.'
          : cashError(error);
      if (this.destroyed) {
        this.toast.fail(`${name} : ${message}`);
      }
      this.error.set(message);
    } finally {
      this.busy.set(false);
    }
  }
}
