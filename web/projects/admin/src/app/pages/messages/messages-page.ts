import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink, RouterOutlet } from '@angular/router';
import { UiBadge, UiIcon } from 'ui';
import { messageError } from '../../auth/errors';
import { SessionService } from '../../auth/session.service';
import { wideScreen } from '../../shared/wide-screen';
import { shortDate } from './date-format';
import { MessagesDesktop } from './messages-desktop';
import { MessageFilter, MessageList, MessageSummary, PROFILE_LABELS } from './messages.models';
import { MessagesService } from './messages.service';

const PAGE_SIZE = 20;

/**
 * Messages du formulaire de contact (SPEC 009 ; maquettes `BO-Mobile-Messages` et `BO-PC-Messages`) : recherche, filtres
 * Tous / Non lus / Traités avec leurs effectifs, liste du plus récent au plus ancien, export CSV pour les administrateurs.
 * Sur ordinateur, le détail s'ouvre à droite de la liste (`router-outlet`) ; au téléphone, il remplace la liste.
 */
@Component({
  selector: 'bo-messages-page',
  imports: [FormsModule, MessagesDesktop, RouterLink, RouterOutlet, UiBadge, UiIcon],
  templateUrl: './messages-page.html',
})
export class MessagesPage {
  private readonly service = inject(MessagesService);
  protected readonly isAdmin = inject(SessionService).isAdmin;

  /** Au-delà de 1024 px : le tableau commun et la fiche (SPEC 034). */
  readonly wide = wideScreen();
  /** Un message est ouvert dans le `router-outlet`. */
  readonly editing = signal(false);
  readonly list = signal<MessageList | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly filter = signal<MessageFilter>('ALL');
  /** Texte saisi, et texte appliqué à la liste après une courte pause de frappe. */
  readonly search = signal('');
  private readonly applied = signal('');
  readonly page = signal(0);
  private typing: ReturnType<typeof setTimeout> | null = null;

  protected readonly profileLabels = PROFILE_LABELS;
  protected readonly exportAddress = computed(() =>
    this.service.exportAddress(this.filter(), this.applied()),
  );
  protected readonly pages = computed(() => {
    const list = this.list();
    return list ? Math.max(1, Math.ceil(list.total / list.size)) : 1;
  });
  protected readonly filters = computed<{ value: MessageFilter; label: string }[]>(() => {
    const counts = this.list()?.counts;
    const number = (n: number | undefined) => (n === undefined ? '' : ` (${n})`);
    return [
      { value: 'ALL', label: `Tous${number(counts?.all)}` },
      { value: 'UNREAD', label: `Non lus${number(counts?.unread)}` },
      { value: 'HANDLED', label: `Traités${number(counts?.handled)}` },
    ];
  });

  private readonly desktop = viewChild(MessagesDesktop);

  /** Note saisie dans la fiche de l'ordinateur (garde de la route). */
  hasUnsavedChanges(): boolean {
    return !!this.desktop()?.hasUnsavedChanges();
  }

  constructor() {
    inject(DestroyRef).onDestroy(() => this.typing && clearTimeout(this.typing));
    // Chargement initial, puis à chaque filtre, recherche, page ou changement fait dans le détail.
    effect(() => {
      this.filter();
      this.applied();
      this.page();
      this.service.changes();
      // Sur ordinateur, le tableau fait ses propres lectures.
      if (!this.wide()) {
        untracked(() => void this.load());
      }
    });
  }

  protected async load(): Promise<void> {
    this.error.set(null);
    try {
      this.list.set(await this.service.list(this.filter(), this.applied(), this.page(), PAGE_SIZE));
    } catch (e) {
      this.error.set(messageError(e));
    } finally {
      this.loading.set(false);
    }
  }

  protected choose(filter: MessageFilter): void {
    this.filter.set(filter);
    this.page.set(0);
  }

  /** Applique la recherche après 250 ms sans frappe (un champ vidé s'applique tout de suite). */
  protected onSearch(text: string): void {
    this.search.set(text);
    if (this.typing) {
      clearTimeout(this.typing);
    }
    const apply = () => {
      this.applied.set(text);
      this.page.set(0);
    };
    if (text.trim() === '') {
      apply();
    } else {
      this.typing = setTimeout(apply, 250);
    }
  }

  protected date(item: MessageSummary): string {
    return shortDate(item.receivedAt);
  }

  protected isNew(item: MessageSummary): boolean {
    return item.status === 'NEW';
  }
}
