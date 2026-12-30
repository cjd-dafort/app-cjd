import {
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { UiAvatar, UiBadge, UiIcon } from 'ui';
import { messageError } from '../../auth/errors';
import { SessionService } from '../../auth/session.service';
import { BoConfirmDialog } from '../../shared/bo-confirm-dialog';
import { AssociationName } from './association-name';
import { longDate } from './date-format';
import { LANGUAGE_LABELS, MessageView, PROFILE_LABELS } from './messages.models';
import { MessagesCounter } from './messages-counter';
import { MessagesService } from './messages.service';
import { callLink, mailtoLink, whatsappLink } from './reply-links';

const NOTE_MAX = 2000;

/**
 * Détail d'un message au téléphone (maquette `BO-Mobile-Message` ; l'ordinateur a sa fiche, `message-panel`) : expéditeur, profil, date et
 * langue du site, texte, réponse en un geste (WhatsApp pour un téléphone, e-mail pour une adresse), « Marquer comme
 * traité » réversible, note interne, suppression (administrateurs, après confirmation). L'ouvrir fait passer un message
 * « Nouveau » à « Lu ».
 */
@Component({
  selector: 'bo-message-detail',
  imports: [FormsModule, RouterLink, UiAvatar, UiBadge, UiIcon, BoConfirmDialog],
  templateUrl: './message-detail.html',
})
export class MessageDetail {
  private readonly service = inject(MessagesService);
  private readonly counter = inject(MessagesCounter);
  private readonly association = inject(AssociationName);
  private readonly router = inject(Router);
  protected readonly isAdmin = inject(SessionService).isAdmin;

  /** Lié depuis le paramètre de route `:id`. */
  readonly id = input.required<string>();

  readonly message = signal<MessageView | null>(null);
  readonly loading = signal(true);
  readonly missing = signal(false);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly busy = signal(false);
  readonly draft = signal('');
  private readonly associationName = signal('');
  private readonly confirmDeletion = viewChild.required<BoConfirmDialog>('confirmDeletion');

  protected readonly noteMax = NOTE_MAX;
  protected readonly profileLabels = PROFILE_LABELS;
  protected readonly languageLabels = LANGUAGE_LABELS;

  protected readonly initials = computed(() => {
    const words = (this.message()?.name ?? '').split(/\s+/).filter((w) => /\p{L}/u.test(w));
    return (
      words
        .slice(0, 2)
        .map((w) => Array.from(w)[0].toLocaleUpperCase('fr'))
        .join('') || '?'
    );
  });
  protected readonly received = computed(() => {
    const m = this.message();
    return m
      ? `Reçu ${longDate(m.receivedAt)} · depuis la version ${LANGUAGE_LABELS[m.language]} du site`
      : '';
  });
  /** « Dernière modification : Salou Camara, hier à 10:24 » ; rien tant qu'aucune note n'a été écrite. */
  protected readonly noteLine = computed(() => {
    const m = this.message();
    return m?.noteUpdatedAt
      ? `Dernière modification : ${m.noteUpdatedBy ?? 'un membre de l’équipe'}, ${longDate(m.noteUpdatedAt)}`
      : null;
  });
  protected readonly whatsapp = computed(() => {
    const m = this.message();
    return m ? whatsappLink(m, this.associationName() || this.generic(m)) : null;
  });
  protected readonly mail = computed(() => {
    const m = this.message();
    return m ? mailtoLink(m, this.associationName() || this.generic(m)) : null;
  });
  protected readonly call = computed(() => {
    const m = this.message();
    return m ? callLink(m) : null;
  });
  protected readonly handled = computed(() => this.message()?.status === 'HANDLED');
  protected readonly noteChanged = computed(() => this.draft() !== (this.message()?.note ?? ''));
  protected readonly noteTooLong = computed(() => Array.from(this.draft()).length > NOTE_MAX);

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => void this.load(id));
    });
  }

  private generic(m: MessageView): string {
    return m.language === 'AR' ? 'النادي' : 'le club';
  }

  private async load(id: string): Promise<void> {
    this.loading.set(true);
    this.missing.set(false);
    this.error.set(null);
    this.notice.set(null);
    try {
      const message = await this.service.read(id);
      this.message.set(message);
      this.draft.set(message.note ?? '');
      void this.association.read(message.language).then((name) => this.associationName.set(name));
      // L'ouverture a pu faire passer le message à « Lu » : la liste et la pastille de l'onglet se mettent à jour.
      this.service.changes.update((n) => n + 1);
      void this.counter.refresh();
    } catch (e) {
      this.message.set(null);
      if (typeof e === 'object' && e !== null && (e as { status?: number }).status === 404) {
        this.missing.set(true);
      } else {
        this.error.set(messageError(e));
      }
    } finally {
      this.loading.set(false);
    }
  }

  /** « Marquer comme traité » / « Traité · annuler » : le statut bascule, sans confirmation (réversible). */
  protected async toggleHandled(): Promise<void> {
    await this.change(
      { handled: !this.handled() },
      this.handled() ? 'Traitement annulé.' : 'Message marqué comme traité.',
    );
  }

  protected async saveNote(): Promise<void> {
    if (this.noteTooLong()) {
      return;
    }
    await this.change(
      { note: this.draft().trim() === '' ? null : this.draft() },
      'Note enregistrée.',
    );
  }

  private async change(
    change: { handled?: boolean; note?: string | null },
    notice: string,
  ): Promise<void> {
    const current = this.message();
    if (!current || this.busy()) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    try {
      const updated = await this.service.patch(current.id, change);
      this.message.set(updated);
      this.draft.set(updated.note ?? '');
      this.notice.set(notice);
      this.service.changes.update((n) => n + 1);
      void this.counter.refresh();
    } catch (e) {
      this.error.set(messageError(e));
    } finally {
      this.busy.set(false);
    }
  }

  protected askDeletion(): void {
    this.confirmDeletion().open();
  }

  protected cancelDeletion(): void {
    this.confirmDeletion().close();
  }

  protected async confirmDeletionNow(): Promise<void> {
    const current = this.message();
    this.confirmDeletion().close();
    if (!current) {
      return;
    }
    try {
      await this.service.delete(current.id);
      this.service.changes.update((n) => n + 1);
      void this.counter.refresh();
      await this.router.navigate(['/messages']);
    } catch (e) {
      this.error.set(messageError(e));
    }
  }
}
