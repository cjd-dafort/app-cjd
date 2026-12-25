import {
  Component,
  DOCUMENT,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiAvatar, UiIcon, UiSegmentedTabs, UiTab } from 'ui';
import { cashError } from '../cash/cash.service';
import {
  DueLine,
  DueReminderDraft,
  PreferredLanguage,
  STATUS_TONES,
  currentFiscalYear,
  formatMru,
  initials,
  isBehind,
  lineDetail,
  monthList,
  reminderDate,
} from './dues.models';
import { DuesService } from './dues.service';
import { NO_PHONE, openWhatsapp } from './whatsapp';

const PAYMENT_NAMES = { BANKILY: 'Bankily', MASRVI: 'Masrvi' } as const;

/**
 * Relance WhatsApp (SPEC 014.3, planches BO-Mobile-Relance et BO-PC-Relance) : message en français ou en arabe, relu et
 * modifiable, puis ouvert dans WhatsApp par la personne. Sur ordinateur, la liste des retards permet d'en relancer
 * plusieurs à la suite. Seule l'ouverture est notée ; le texte ne quitte pas l'écran.
 */
@Component({
  selector: 'bo-reminder-page',
  imports: [RouterLink, UiAvatar, UiIcon, UiSegmentedTabs],
  templateUrl: './reminder-page.html',
})
export class ReminderPage {
  private readonly service = inject(DuesService);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);

  /** Membre demandé (`?member=`) ; sans lui, tous les membres joignables sont sélectionnés. */
  readonly member = input<string | undefined>(undefined);
  readonly year = input<string | undefined>(undefined);

  private readonly heading = viewChild<ElementRef<HTMLElement>>('current');

  readonly fiscalYear = signal(currentFiscalYear());
  /** Membres en retard ou partiels de l'exercice. */
  readonly lines = signal<DueLine[] | null>(null);
  readonly selected = signal<ReadonlySet<string>>(new Set());
  readonly currentId = signal<string | null>(null);
  readonly draft = signal<DueReminderDraft | null>(null);
  readonly language = signal<PreferredLanguage>('FR');
  /** Textes modifiés, par membre et par langue. */
  private readonly edits = signal<Readonly<Record<string, string>>>({});
  readonly error = signal<string | null>(null);
  readonly textError = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly busy = signal(false);
  private draftSequence = 0;

  protected readonly languages: UiTab[] = [
    { value: 'FR', label: 'Français' },
    { value: 'AR', label: 'العربية', lang: 'ar' },
  ];
  protected readonly panel = () => 'reminder-panel';
  protected readonly initials = initials;
  protected readonly detail = lineDetail;
  protected readonly reminderDate = reminderDate;
  protected readonly tone = (line: DueLine) => STATUS_TONES[line.status];

  protected readonly queue = computed(() =>
    (this.lines() ?? []).filter((l) => this.selected().has(l.memberId)),
  );
  protected readonly current = computed(
    () => this.lines()?.find((l) => l.memberId === this.currentId()) ?? null,
  );
  protected readonly position = computed(
    () => this.queue().findIndex((l) => l.memberId === this.currentId()) + 1,
  );
  protected readonly next = computed(() => this.queue()[this.position()] ?? null);

  readonly text = computed(
    () => this.edits()[this.editKey()] ?? this.draft()?.texts[this.language()] ?? '',
  );
  protected readonly missing = computed(() =>
    (this.draft()?.missingPaymentNumbers ?? []).map((n) => PAYMENT_NAMES[n]).join(' et '),
  );

  async ngOnInit(): Promise<void> {
    const year = Number(this.year());
    if ([currentFiscalYear(), currentFiscalYear() - 1].includes(year)) {
      this.fiscalYear.set(year);
    }
    try {
      const overview = await this.service.overview(this.fiscalYear());
      const lines = overview.lines.filter((l) => isBehind(l.status));
      this.lines.set(lines);
      const asked = this.member();
      const chosen = lines.filter((l) => l.phone && (!asked || l.memberId === asked));
      this.selected.set(new Set(chosen.map((l) => l.memberId)));
      if (chosen.length > 0) {
        await this.show(chosen[0].memberId, false);
      } else if (asked) {
        const line = lines.find((l) => l.memberId === asked);
        this.error.set(line ? NO_PHONE : 'Ce membre ne doit rien à ce jour : rien à relancer.');
      }
    } catch (error) {
      this.error.set(cashError(error));
    }
  }

  /** « 1 000 MRU · sept. et oct. », « reste 200 MRU · oct. » (planche PC). */
  protected owes(line: DueLine): string {
    const rest = line.status === 'PARTIAL' ? 'reste ' : '';
    return `${rest}${formatMru(line.remainingDue)} · ${monthList(line.dueMonths)}`;
  }

  protected toggle(line: DueLine, checked: boolean): void {
    const before = this.queue();
    const selected = new Set(this.selected());
    if (checked) {
      selected.add(line.memberId);
    } else {
      selected.delete(line.memberId);
    }
    this.selected.set(selected);
    if (!checked && line.memberId === this.currentId()) {
      // Le membre affiché quitte la sélection : le suivant prend sa place, sinon le premier restant.
      const index = before.indexOf(line);
      const target = before.slice(index + 1)[0] ?? this.queue()[0];
      void this.show(target?.memberId ?? null, false);
    } else if (checked && this.currentId() === null) {
      void this.show(line.memberId, false);
    }
  }

  protected skip(): void {
    const next = this.next();
    if (next) {
      void this.show(next.memberId, true);
    }
  }

  private async show(id: string | null, focus: boolean): Promise<void> {
    const sequence = ++this.draftSequence;
    this.currentId.set(id);
    this.draft.set(null);
    this.error.set(null);
    this.textError.set(null);
    this.message.set(null);
    if (focus) {
      afterNextRender(() => this.heading()?.nativeElement.focus(), { injector: this.injector });
    }
    if (id === null) {
      return;
    }
    try {
      const draft = await this.service.reminder(id, this.fiscalYear());
      if (sequence === this.draftSequence) {
        this.language.set(draft.language);
        this.draft.set(draft);
      }
    } catch (error) {
      if (sequence === this.draftSequence) {
        this.error.set(cashError(error));
      }
    }
  }

  private editKey(): string {
    return `${this.currentId()}:${this.language()}`;
  }

  protected edit(text: string): void {
    this.edits.update((edits) => ({ ...edits, [this.editKey()]: text }));
    this.textError.set(null);
  }

  protected changeLanguage(value: string): void {
    this.language.set(value as PreferredLanguage);
    this.textError.set(null);
  }

  /** La relance est notée avant que WhatsApp reçoive le message : refusée, la fenêtre se referme. */
  protected async openWhatsapp(): Promise<void> {
    const draft = this.draft();
    const id = this.currentId();
    if (!draft || !id || this.busy()) {
      return;
    }
    const text = this.text().trim();
    this.error.set(null);
    this.message.set(null);
    if (!text) {
      this.textError.set('Écrivez un message avant d’ouvrir WhatsApp');
      this.document.getElementById('reminder-text')?.focus();
      return;
    }
    if (!draft.whatsappNumber) {
      this.error.set(NO_PHONE);
      return;
    }
    const url = `https://wa.me/${draft.whatsappNumber}?text=${encodeURIComponent(text)}`;
    this.busy.set(true);
    try {
      await openWhatsapp(this.document, async () => {
        const { remindedAt } = await this.service.recordReminder(
          id,
          this.fiscalYear(),
          this.language(),
        );
        if (this.currentId() === id) {
          this.draft.set({ ...draft, lastRemindedAt: remindedAt });
          this.message.set('Relance notée. Envoyez le message dans WhatsApp.');
        }
        return { whatsappUrl: url };
      });
    } catch (error) {
      if (this.currentId() === id) {
        this.error.set(cashError(error));
      }
    } finally {
      this.busy.set(false);
    }
  }
}
