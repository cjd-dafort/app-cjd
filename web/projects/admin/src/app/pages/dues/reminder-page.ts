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
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { UiAvatar, UiChoiceChips, UiIcon, UiProgressBar, UiSegmentedTabs, UiTab } from 'ui';
import { wideScreen } from '../../shared/wide-screen';
import { cashError } from '../cash/cash.service';
import {
  DueLine,
  DueReminderDraft,
  PreferredLanguage,
  STATUS_TONES,
  MONTH_NAMES,
  currentFiscalYear,
  formatMru,
  initials,
  isBehind,
  lineDetail,
  monthList,
  reminderDate,
} from './dues.models';
import { DuesService } from './dues.service';
import { NO_PHONE, PopupBlockedError, openWhatsapp } from './whatsapp';

const PAYMENT_NAMES = { BANKILY: 'Bankily', MASRVI: 'Masrvi' } as const;

/**
 * Relance WhatsApp (SPEC 014.3, planches BO-Mobile-Relance et BO-PC-Relance) : message en français ou en arabe, relu et
 * modifiable, puis ouvert dans WhatsApp par la personne. Sur ordinateur, la liste des retards permet d'en relancer
 * plusieurs à la suite. Seule l'ouverture est notée ; le texte ne quitte pas l'écran.
 */
@Component({
  selector: 'bo-reminder-page',
  imports: [
    UiChoiceChips,
    NgTemplateOutlet,
    RouterLink,
    UiAvatar,
    UiIcon,
    UiProgressBar,
    UiSegmentedTabs,
  ],
  templateUrl: './reminder-page.html',
})
export class ReminderPage {
  private readonly service = inject(DuesService);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  protected readonly wide = wideScreen();

  /** Membre demandé (`?member=`) ; sans lui, tous les membres joignables sont sélectionnés. */
  readonly member = input<string | undefined>(undefined);
  readonly year = input<string | undefined>(undefined);
  /** Sélection faite dans une liste (`?members=a,b`, SPEC 014.1 et 014.5). */
  readonly members = input<string | undefined>(undefined);

  private readonly title = viewChild<ElementRef<HTMLElement>>('title');
  private readonly heading = viewChild<ElementRef<HTMLElement>>('current');

  readonly fiscalYear = signal(currentFiscalYear());
  /** Membres en retard ou partiels de l'exercice. */
  readonly lines = signal<DueLine[] | null>(null);
  /** Membres sélectionnés, dans l'ordre où ils sont proposés : un membre coché ensuite passe à la fin. */
  readonly selected = signal<readonly string[]>([]);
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
    this.selected().flatMap((id) => this.lines()?.find((l) => l.memberId === id) ?? []),
  );
  protected readonly current = computed(
    () => this.lines()?.find((l) => l.memberId === this.currentId()) ?? null,
  );
  protected readonly position = computed(
    () => this.queue().findIndex((l) => l.memberId === this.currentId()) + 1,
  );
  /** Membres dont le message a été ouvert dans WhatsApp depuis l'arrivée sur l'écran. */
  protected readonly prepared = signal<ReadonlySet<string>>(new Set());
  protected readonly preparedCount = computed(
    () => this.queue().filter((l) => this.prepared().has(l.memberId)).length,
  );
  protected readonly percent = computed(() =>
    this.queue().length ? Math.round((this.preparedCount() / this.queue().length) * 100) : 0,
  );
  /** Prochain membre sélectionné sans message préparé : après le membre affiché, sinon depuis le début. */
  protected readonly next = computed(() => {
    const queue = this.queue();
    const index = queue.findIndex((l) => l.memberId === this.currentId());
    return (
      [...queue.slice(index + 1), ...queue.slice(0, Math.max(index, 0))].find(
        (l) => !this.prepared().has(l.memberId),
      ) ?? null
    );
  });
  protected readonly allSelected = computed(() =>
    (this.lines() ?? []).every((l) => !l.phone || this.selected().includes(l.memberId)),
  );

  readonly text = computed(
    () => this.edits()[this.editKey()] ?? this.draft()?.texts[this.language()] ?? '',
  );
  protected readonly missing = computed(() =>
    (this.draft()?.missingPaymentNumbers ?? []).map((n) => PAYMENT_NAMES[n]),
  );
  protected readonly loading = computed(
    () => !this.error() && (this.lines() === null || (this.current() !== null && !this.draft())),
  );

  async ngOnInit(): Promise<void> {
    afterNextRender(() => this.title()?.nativeElement.focus(), { injector: this.injector });
    const year = Number(this.year());
    if ([currentFiscalYear(), currentFiscalYear() - 1].includes(year)) {
      this.fiscalYear.set(year);
    }
    try {
      const overview = await this.service.overview(this.fiscalYear());
      const lines = overview.lines.filter((l) => isBehind(l.status));
      this.lines.set(lines);
      const asked = this.member();
      const listed = this.members()?.split(',');
      const chosen = lines.filter(
        (l) =>
          l.phone && (!asked || l.memberId === asked) && (!listed || listed.includes(l.memberId)),
      );
      this.selected.set(chosen.map((l) => l.memberId));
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

  /** « 1 000 MRU, septembre et octobre » (planche PC, à côté du nom). */
  protected summary(line: DueLine): string {
    const names = line.dueMonths.map((month) => MONTH_NAMES[month]);
    const months =
      names.length > 1 ? `${names.slice(0, -1).join(', ')} et ${names.at(-1)}` : (names[0] ?? '');
    const rest = line.status === 'PARTIAL' ? 'reste ' : '';
    return `${rest}${formatMru(line.remainingDue)}, ${months}`;
  }

  protected toggle(line: DueLine, checked: boolean): void {
    const before = this.queue();
    this.selected.update((ids) =>
      checked ? [...ids, line.memberId] : ids.filter((id) => id !== line.memberId),
    );
    if (!checked && line.memberId === this.currentId()) {
      // Le membre affiché quitte la sélection : le suivant prend sa place, sinon le premier restant.
      const index = before.indexOf(line);
      const target = before.slice(index + 1)[0] ?? this.queue()[0];
      void this.show(target?.memberId ?? null, false);
    } else if (checked && this.currentId() === null) {
      void this.show(line.memberId, false);
    }
  }

  /** « Tout cocher » ne prend que les membres joignables. */
  protected toggleAll(): void {
    if (this.allSelected()) {
      this.selected.set([]);
      return;
    }
    const added = (this.lines() ?? [])
      .filter((l) => l.phone && !this.selected().includes(l.memberId))
      .map((l) => l.memberId);
    this.selected.update((ids) => [...ids, ...added]);
    if (this.currentId() === null && this.queue().length) {
      void this.show(this.queue()[0].memberId, false);
    }
  }

  protected open(line: DueLine): void {
    if (line.memberId !== this.currentId() && !this.busy()) {
      void this.show(line.memberId, false);
    }
  }

  protected skip(): void {
    const next = this.next();
    if (next && !this.busy()) {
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
      // Après le rendu : le champ est alors relié à son erreur, que le lecteur d'écran annonce.
      afterNextRender(() => this.document.getElementById('reminder-text')?.focus(), {
        injector: this.injector,
      });
      return;
    }
    if (!draft.whatsappNumber) {
      this.error.set(NO_PHONE);
      return;
    }
    const url = `https://wa.me/${draft.whatsappNumber}?text=${encodeURIComponent(text)}`;
    this.busy.set(true);
    let recorded = false;
    try {
      await openWhatsapp(
        this.document,
        async () => {
          const { remindedAt } = await this.service.recordReminder(
            id,
            this.fiscalYear(),
            this.language(),
          );
          if (this.currentId() === id) {
            this.draft.set({ ...draft, lastRemindedAt: remindedAt });
            recorded = true;
          }
          return { whatsappUrl: url };
        },
        true,
      );
      if (recorded) {
        const name = this.current()?.name ?? '';
        this.prepared.update((ids) => new Set(ids).add(id));
        const next = this.next();
        if (next) {
          await this.show(next.memberId, true);
        }
        this.message.set(`Message prêt dans WhatsApp pour ${name}`);
      }
    } catch (error) {
      if (this.currentId() === id) {
        this.error.set(
          error instanceof PopupBlockedError
            ? 'Le navigateur a bloqué la fenêtre de WhatsApp. Autorisez les fenêtres pour ce site, puis réessayez : rien n’a été noté.'
            : cashError(error),
        );
      }
    } finally {
      this.busy.set(false);
    }
  }
}
