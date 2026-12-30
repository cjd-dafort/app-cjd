import {
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { UiIcon } from 'ui';
import { messageError } from '../../auth/errors';
import { SessionService } from '../../auth/session.service';
import { SHEET } from '../board/desktop/sheet';
import { AssociationName } from './association-name';
import { MessagesCounter } from './messages-counter';
import { MessageView, STATUS_LABELS } from './messages.models';
import { MessagesService } from './messages.service';
import { UNSAVED_MESSAGE } from '../../shared/unsaved-changes';
import { mailtoLink, whatsappLink } from './reply-links';

const NOTE_MAX = 2000;

export const STATUS_PILLS = {
  NEW: 'bg-blue-soft text-blue',
  READ: 'bg-warning-bg text-warning',
  HANDLED: 'bg-success-bg text-success',
};

/**
 * Fiche d'un message sur ordinateur (SPEC 009.2, planche `BO-PC-Messages`). Elle lit le message et garde la saisie de
 * la note ; les changements sont faits par l'écran, qui propose de les annuler.
 */
@Component({
  selector: 'bo-message-panel',
  imports: [UiIcon],
  host: { class: 'flex min-h-0 flex-1 flex-col' },
  templateUrl: './message-panel.html',
})
export class MessagePanel {
  private readonly service = inject(MessagesService);
  private readonly counter = inject(MessagesCounter);
  private readonly association = inject(AssociationName);
  protected readonly isAdmin = inject(SessionService).isAdmin;

  readonly id = input.required<string>();
  readonly busy = input(false);

  readonly toggled = output<MessageView>();
  readonly noteSaved = output<{ message: MessageView; note: string | null }>();
  readonly removed = output<MessageView>();
  readonly replied = output<'whatsapp' | 'mail'>();
  readonly back = output<void>();

  readonly message = signal<MessageView | null>(null);
  readonly missing = signal(false);
  readonly error = signal<string | null>(null);
  readonly draft = signal('');
  /** La question posée au pied de la fiche, en attente de réponse. */
  protected readonly leaving = signal<((leave: boolean) => void) | null>(null);
  protected readonly unsavedMessage = UNSAVED_MESSAGE;
  private readonly associationName = signal('');

  protected readonly sheet = SHEET;
  protected readonly noteMax = NOTE_MAX;
  protected readonly statusLabels = STATUS_LABELS;
  protected readonly pills = STATUS_PILLS;

  readonly dirty = computed(() => {
    const m = this.message();
    return !!m && this.draft() !== (m.note ?? '');
  });
  protected readonly tooLong = computed(() => Array.from(this.draft()).length > NOTE_MAX);
  private readonly from = computed(() => {
    const m = this.message();
    return this.associationName() || (m?.language === 'AR' ? 'النادي' : 'le club');
  });
  protected readonly whatsapp = computed(() => {
    const m = this.message();
    return m ? whatsappLink(m, this.from()) : null;
  });
  protected readonly mail = computed(() => {
    const m = this.message();
    return m ? mailtoLink(m, this.from()) : null;
  });

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => void this.load(id));
    });
  }

  /** Demande dans la fiche s'il faut abandonner la saisie ; une nouvelle demande remplace la précédente. */
  confirmLeave(): Promise<boolean> {
    this.answer(false);
    setTimeout(() => document.getElementById('unsaved-stay')?.focus());
    return new Promise((resolve) => this.leaving.set(resolve));
  }

  protected answer(leave: boolean): void {
    const reply = this.leaving();
    this.leaving.set(null);
    reply?.(leave);
    if (reply && !leave) {
      setTimeout(() => document.getElementById('message-note')?.focus());
    }
  }

  private async load(id: string): Promise<void> {
    this.answer(false);
    this.message.set(null);
    this.missing.set(false);
    this.error.set(null);
    try {
      const message = await this.service.read(id);
      if (id !== this.id()) {
        return;
      }
      this.message.set(message);
      this.draft.set(message.note ?? '');
      void this.association.read(message.language).then((name) => this.associationName.set(name));
      // L'ouverture a pu faire passer le message à « À traiter » : tableau et pastille du menu suivent.
      this.service.changes.update((n) => n + 1);
      void this.counter.refresh();
    } catch (e) {
      if (id !== this.id()) {
        return;
      }
      if (typeof e === 'object' && e !== null && (e as { status?: number }).status === 404) {
        this.missing.set(true);
      } else {
        this.error.set(messageError(e));
      }
    }
  }

  /** Reprend le message changé par l'écran ; une note en cours de saisie est gardée. */
  apply(change: Partial<MessageView> & { id: string }): void {
    const current = this.message();
    if (!current || current.id !== change.id) {
      return;
    }
    const keep = this.dirty();
    this.message.set({ ...current, ...change });
    if (!keep && 'note' in change) {
      this.draft.set(change.note ?? '');
    }
  }

  /** Supprimé ailleurs pendant sa lecture. */
  markMissing(): void {
    this.message.set(null);
    this.missing.set(true);
  }

  /** La saisie est abandonnée : la question a été posée. */
  discard(): void {
    this.draft.set(this.message()?.note ?? '');
  }

  protected save(message: MessageView): void {
    if (this.dirty() && !this.tooLong() && !this.busy()) {
      const note = this.draft().trim() === '' ? null : this.draft();
      this.noteSaved.emit({ message, note });
    }
  }
}
