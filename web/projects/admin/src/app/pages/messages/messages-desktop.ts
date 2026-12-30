import { DOCUMENT } from '@angular/common';
import { Component, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter } from 'rxjs';
import { ListColumn, ListExportFormat, ListFilter, ListTab, UiCell, UiDataList } from 'ui';
import { messageError } from '../../auth/errors';
import { SessionService } from '../../auth/session.service';
import { ListState } from '../../shared/list/list-state';
import { saveBlob } from '../../shared/save-blob';
import { UndoToast } from '../../shared/undo-toast';
import { LeaveConfirm, warnBeforeUnload } from '../../shared/unsaved-changes';
import { receivedLabel } from './date-format';
import { MessagePanel, STATUS_PILLS } from './message-panel';
import { MessagesCounter } from './messages-counter';
import {
  MessageList,
  MessageStatus,
  MessageSummary,
  MessageView,
  PROFILE_LABELS,
  Profile,
  STATUS_LABELS,
  StatusChange,
} from './messages.models';
import { MessagesService } from './messages.service';

const COLUMNS: ListColumn[] = [
  { key: 'name', label: 'De', width: '20%', sortable: true, title: true },
  { key: 'profile', label: 'Profil', width: '15%', sortable: true, priority: 'compact' },
  { key: 'message', label: 'Message', width: 'auto' },
  { key: 'received', label: 'Reçu', width: '11rem', sortable: true },
  { key: 'status', label: 'Statut', width: '7.5rem', sortable: true },
];

const TABS = [
  { key: 'ALL', label: 'Tous', count: 'all' },
  { key: 'UNREAD', label: 'Non lus', count: 'unread' },
  { key: 'TO_HANDLE', label: 'À traiter', count: 'toHandle' },
  { key: 'HANDLED', label: 'Traités', count: 'handled' },
] as const;

const PROFILES = Object.entries(PROFILE_LABELS).map(([value, label]) => ({ value, label }));
const LANGUAGES = [
  { value: 'FR', label: 'Français' },
  { value: 'AR', label: 'Arabe' },
];

const plural = (count: number, one: string, many: string) =>
  count > 1 ? `${count} ${many}` : `${count} ${one}`;

/**
 * Messages sur ordinateur (SPEC 034, planche `BO-PC-Messages`) : la liste commune (SPEC 011.2) et la fiche à droite.
 * La fiche ouverte suit l'adresse `/messages/:id`, celle du lien de la copie e-mail.
 */
@Component({
  selector: 'bo-messages-desktop',
  imports: [MessagePanel, RouterLink, UiCell, UiDataList],
  host: { class: 'block' },
  templateUrl: './messages-desktop.html',
})
export class MessagesDesktop {
  private readonly service = inject(MessagesService);
  private readonly counter = inject(MessagesCounter);
  private readonly leave = inject(LeaveConfirm);
  private readonly toast = inject(UndoToast);
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly isAdmin = inject(SessionService).isAdmin;

  private readonly panel = viewChild(MessagePanel);
  private readonly table = viewChild.required<UiDataList<MessageSummary>>(UiDataList);
  /** Alertes et adresse de réception, lues avec la liste. */
  protected readonly meta = signal<MessageList | null>(null);
  protected readonly exporting = signal(false);
  protected readonly busy = signal(false);

  readonly list = new ListState<MessageSummary>(
    {
      id: (row) => row.id,
      load: async (query) => {
        let found = await this.service.page(query);
        const last = Math.max(0, Math.ceil(found.total / query.size) - 1);
        if (found.page > last) {
          found = await this.service.page({ ...query, page: last });
        }
        this.meta.set(found);
        const tabs = Object.fromEntries(TABS.map((t) => [t.key, found.counts[t.count]]));
        return { items: found.items, page: found.page, total: found.total, tabs };
      },
      ids: (query) => this.service.ids(query),
      message: messageError,
      // Ouvrir un message le sort de « Non lus » : sa fiche reste ouverte.
      holds: () => true,
    },
    { tab: 'ALL', sort: 'received', direction: 'desc' },
  );

  protected readonly tabs = computed<ListTab[]>(() =>
    TABS.map((t) => ({ key: t.key, label: t.label, count: this.list.tabs()[t.key] ?? null })),
  );
  protected readonly filters = computed<ListFilter[]>(() => [
    {
      key: 'profile',
      label: 'Profil',
      value: this.list.filters()['profile'] ?? '',
      options: PROFILES,
    },
    {
      key: 'language',
      label: 'Langue',
      value: this.list.filters()['language'] ?? '',
      options: LANGUAGES,
    },
  ]);
  protected readonly columns = computed(() =>
    this.list.openId() === null ? COLUMNS : COLUMNS.filter((c) => c.key !== 'profile'),
  );
  protected readonly actions = computed(() => [
    { key: 'handle', label: 'Marquer traités' },
    ...(this.isAdmin() ? [{ key: 'delete', label: 'Supprimer' }] : []),
  ]);
  private readonly opened = computed(() => this.panel()?.message() ?? this.list.openRow());
  protected readonly detailTitle = computed(() => this.opened()?.name ?? 'Message');
  protected readonly detailSubtitle = computed(() => {
    const m = this.opened();
    return m ? `${PROFILE_LABELS[m.profile]} · ${receivedLabel(m.receivedAt)}` : '';
  });

  protected readonly profileLabel = (profile: Profile) => PROFILE_LABELS[profile];
  protected readonly statusLabel = (status: MessageStatus) => STATUS_LABELS[status];
  protected readonly pillOf = (status: MessageStatus) => STATUS_PILLS[status];
  protected readonly received = receivedLabel;
  protected readonly rowId = (row: MessageSummary) => row.id;
  protected readonly rowLabel = (row: MessageSummary) => row.name;

  constructor() {
    warnBeforeUnload(() => this.hasUnsavedChanges());
    this.leave.watch(() => this.hasUnsavedChanges());
    this.follow();
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.follow());
    let seen = this.service.changes();
    effect(() => {
      const changes = this.service.changes();
      untracked(() => {
        if (changes !== seen) {
          seen = changes;
          void this.list.reload();
        }
      });
    });
  }

  /** La fiche affichée est celle de l'adresse. */
  private follow(): void {
    const id = this.route.snapshot.firstChild?.paramMap.get('id') ?? null;
    if (id === null) {
      this.list.close();
    } else {
      this.list.open(id);
    }
  }

  hasUnsavedChanges(): boolean {
    return !!this.panel()?.dirty();
  }

  /** Ce qui remplace la fiche abandonne la saisie : la question d'abord (SPEC 011.3). */
  private async leaving(next: () => unknown): Promise<void> {
    if (this.hasUnsavedChanges()) {
      if (!(await this.leave.ask())) {
        return;
      }
      this.panel()?.discard();
    }
    await next();
  }

  private show(id: string | null): Promise<boolean> {
    return this.router.navigate(id === null ? ['/messages'] : ['/messages', id]);
  }

  protected openRow(id: string): void {
    void this.leaving(() => this.show(id));
  }

  protected closeDetail(): void {
    void this.leaving(() => this.show(null));
  }

  protected step(way: -1 | 1): void {
    void this.leaving(async () => {
      await this.list.step(way);
      await this.show(this.list.openId());
    });
  }

  protected setTab(tab: string): void {
    void this.list.setTab(tab);
  }

  private changed(): void {
    this.service.changes.update((n) => n + 1);
    void this.counter.refresh();
  }

  /** Fait le changement puis propose de l'annuler 8 secondes. */
  private async act(
    action: () => Promise<{ message: string; undo?: () => Promise<unknown> }>,
  ): Promise<void> {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    try {
      const done = await action();
      const undo = done.undo;
      this.toast.show(done.message, undo && (() => void this.undo(undo)));
    } catch (e) {
      if ((e as { status?: number } | null)?.status === 404) {
        this.panel()?.markMissing();
      }
      this.toast.fail(messageError(e));
    } finally {
      this.busy.set(false);
      this.changed();
    }
  }

  private async undo(action: () => Promise<unknown>): Promise<void> {
    try {
      const refused = await action();
      this.toast.show(typeof refused === 'string' ? refused : 'Modification annulée');
    } catch (e) {
      this.toast.fail(messageError(e));
    }
    this.changed();
  }

  // ------------------------------------------------------------------ fiche

  private async patch(id: string, change: { handled?: boolean; note?: string | null }) {
    this.panel()?.apply(await this.service.patch(id, change));
  }

  protected toggle(message: MessageView): void {
    const handled = message.status !== 'HANDLED';
    void this.act(async () => {
      await this.patch(message.id, { handled });
      return {
        message: handled ? 'Message marqué comme traité' : 'Message à traiter',
        undo: () => this.patch(message.id, { handled: !handled }),
      };
    });
  }

  protected saveNote({ message, note }: { message: MessageView; note: string | null }): void {
    void this.act(async () => {
      const sent = this.panel()?.draft();
      const updated = await this.service.patch(message.id, { note });
      // Le serveur normalise la note : sa version remplace la saisie, si elle n'a pas bougé.
      if (this.panel()?.draft() === sent) {
        this.panel()?.discard();
      }
      this.panel()?.apply(updated);
      return {
        message: 'Note enregistrée',
        undo: () => this.patch(message.id, { note: message.note }),
      };
    });
  }

  /** Sans confirmation (SPEC 009.2) : « Annuler » reste proposé. */
  protected remove(message: MessageView): void {
    void this.act(async () => {
      await this.service.delete(message.id);
      this.panel()?.discard();
      await this.show(null);
      // La ligne part avant de placer le focus : il ne doit pas rester sur elle (WCAG 2.4.3).
      await this.list.reload();
      this.table().focusList();
      return { message: 'Message supprimé', undo: () => this.service.restore([message.id]) };
    });
  }

  protected replied(way: 'whatsapp' | 'mail'): void {
    this.toast.show(
      `Réponse prête dans ${way === 'whatsapp' ? 'WhatsApp' : 'votre messagerie'} : à vous de l’envoyer`,
    );
  }

  // ------------------------------------------------------------------ sélection

  protected run(action: string): void {
    const ids = [...this.list.selection()];
    if (action === 'handle') {
      void this.act(async () => {
        const previous = await this.service.setStatus(
          ids.map((id) => ({ id, status: 'HANDLED' }) satisfies StatusChange),
        );
        this.list.unselect();
        this.table().focusList();
        previous.forEach((p) => this.panel()?.apply({ id: p.id, status: 'HANDLED' }));
        return {
          message: plural(previous.length, 'message traité', 'messages traités'),
          undo: previous.length
            ? async () => {
                const done = await this.service.setStatus(previous);
                if (!done.length) {
                  return 'Ces messages n’existent plus.';
                }
                previous.forEach((p) => this.panel()?.apply(p));
                return undefined;
              }
            : undefined,
        };
      });
    } else {
      const open = this.list.openId();
      const remove = () =>
        this.act(async () => {
          const deleted = await this.service.deleteAll(ids);
          this.list.unselect();
          this.table().focusList();
          if (open !== null && deleted.includes(open)) {
            await this.show(null);
          }
          return {
            message: plural(deleted.length, 'message supprimé', 'messages supprimés'),
            undo: () => this.service.restore(deleted),
          };
        });
      void (open !== null && ids.includes(open) ? this.leaving(remove) : remove());
    }
  }

  protected async export(format: ListExportFormat): Promise<void> {
    if (this.exporting()) {
      return;
    }
    this.exporting.set(true);
    try {
      const file = await this.service.export(format, await this.list.exportIds());
      saveBlob(file, `messages.${format}`, this.document);
      this.toast.show(`Export ${format === 'pdf' ? 'PDF' : 'Excel'} téléchargé.`);
    } catch {
      this.toast.fail('La liste n’a pas pu être exportée. Réessayez.');
    } finally {
      this.exporting.set(false);
    }
  }
}
