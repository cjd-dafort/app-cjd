import { DOCUMENT } from '@angular/common';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ListColumn, ListExportFormat, ListFilter, ListTab, UiCell, UiDataList } from 'ui';
import { messageError } from '../../../auth/errors';
import { ListQuery, ListState } from '../../../shared/list/list-state';
import { saveBlob } from '../../../shared/save-blob';
import { UndoToast } from '../../../shared/undo-toast';
import { NewsAdmin } from '../news.models';
import { NewsService } from '../news.service';

const COLUMNS: ListColumn[] = [
  { key: 'title', label: 'Titre', width: 'auto', sortable: true, title: true },
  { key: 'status', label: 'Statut', width: '10rem', sortable: true },
  { key: 'arabic', label: 'Version arabe', width: '9rem', sortable: true, priority: 'compact' },
  { key: 'date', label: 'Date', width: '10rem', sortable: true, priority: 'secondary' },
];

const ARABIC = {
  key: 'arabic',
  label: 'Version arabe',
  options: [
    { value: 'COMPLETE', label: 'Complet' },
    { value: 'TODO', label: 'À compléter' },
  ],
};

const TABS = [
  { key: 'ALL', label: 'Toutes' },
  { key: 'PUBLISHED', label: 'Publiées' },
  { key: 'SCHEDULED', label: 'Programmées' },
  { key: 'DRAFT', label: 'Brouillons' },
];

const DATE = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr');

const group = (item: NewsAdmin) =>
  item.status === 'PUBLISHED_MODIFIED' ? 'PUBLISHED' : item.status;

const arabicComplete = (item: NewsAdmin) => !item.emptyArFields.length && !!item.working.title.ar;

/** Instant trié ; sans date, l'actualité vient en tête (planche). */
const moment = (item: NewsAdmin) =>
  (item.status === 'SCHEDULED' ? item.scheduledFor : item.working.displayDate) ?? '9999';

/**
 * Liste des actualités sur ordinateur (SPEC 032 vue 010.3, planche `BO-PC-Actualites`) : tableau et « Aperçu du
 * partage » à droite. « Modifier » ouvre l'éditeur sur toute la largeur.
 */
@Component({
  selector: 'bo-news-desktop',
  imports: [RouterLink, UiCell, UiDataList],
  host: { class: 'flex h-dvh min-h-[560px] flex-col gap-3 px-6 pt-[18px] pb-4 text-[14px]' },
  templateUrl: './news-desktop.html',
})
export class NewsDesktop {
  private readonly service = inject(NewsService);
  private readonly toast = inject(UndoToast);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);

  private readonly items = signal<NewsAdmin[]>([]);
  private loading: Promise<void> | null = null;
  protected readonly exporting = signal(false);
  protected readonly busy = signal(false);
  protected readonly siteAddress = `${this.document.location.host}/fr/actualites`;

  readonly list = new ListState<NewsAdmin>(
    {
      id: (item) => item.id,
      load: async (query) => {
        await (this.loading ??= this.refresh());
        const found = this.matching(query);
        const tabs = TABS.map(
          ({ key }) => [key, this.matching({ ...query, tab: key }).length] as const,
        );
        const page = Math.min(query.page, Math.max(0, Math.ceil(found.length / query.size) - 1));
        return {
          items: found.slice(page * query.size, (page + 1) * query.size),
          page,
          total: found.length,
          tabs: Object.fromEntries(tabs),
        };
      },
      ids: async (query) => this.matching(query).map((item) => item.id),
      message: messageError,
    },
    { tab: 'ALL', sort: 'date', direction: 'desc' },
  );

  protected readonly tabs = computed<ListTab[]>(() =>
    TABS.map((tab) => ({ ...tab, count: this.list.tabs()[tab.key] ?? null })),
  );
  protected readonly filters = computed<ListFilter[]>(() => [
    { ...ARABIC, value: this.list.filters()[ARABIC.key] ?? '' },
  ]);
  protected readonly columns = computed(() =>
    this.list.openId() === null ? COLUMNS : COLUMNS.filter((c) => c.key !== 'date'),
  );
  protected readonly actions = [{ key: 'draft', label: 'Repasser en brouillon' }];
  protected readonly rowId = (item: NewsAdmin) => item.id;
  protected readonly rowLabel = (item: NewsAdmin) => this.name(item);

  protected readonly open = computed(() =>
    this.items().find((item) => item.id === this.list.openId()),
  );
  protected readonly detailSubtitle = computed(() => {
    const item = this.open();
    if (!item) {
      return '';
    }
    if (!item.updatedBy) {
      return this.date(item);
    }
    const day = item.updatedAt ? ` le ${DATE.format(new Date(item.updatedAt))}` : '';
    return `Modifié par ${item.updatedBy}${day}`;
  });
  protected readonly lines = computed(() => {
    const item = this.open();
    if (!item) {
      return [];
    }
    const { title, summary, body } = item.working;
    return [
      ['Date affichée', this.date(item)],
      ['Français', title.fr && summary.fr && body.fr ? 'Complet' : 'À compléter'],
      ['Arabe', arabicComplete(item) ? 'Complet' : 'À compléter'],
    ];
  });
  protected readonly online = computed(() => {
    const item = this.open();
    return !!item && group(item) === 'PUBLISHED';
  });

  constructor() {
    let seen = this.service.changes();
    effect(() => {
      const changes = this.service.changes();
      untracked(() => {
        if (changes !== seen) {
          void this.reload();
        }
        seen = changes;
      });
    });
  }

  private async refresh(): Promise<void> {
    this.items.set(await this.service.list());
  }

  protected async reload(): Promise<void> {
    try {
      await (this.loading = this.refresh());
    } catch (e) {
      this.loading = null;
      this.toast.fail(messageError(e));
    }
    await this.list.reload();
  }

  private matching(query: ListQuery): NewsAdmin[] {
    const wanted = fold(query.q);
    const arabic = query.filters['arabic'];
    const found = this.items().filter(
      (item) =>
        (!query.tab || query.tab === 'ALL' || group(item) === query.tab) &&
        (!wanted ||
          fold(`${item.working.title.fr ?? ''} ${item.working.summary.fr ?? ''}`).includes(
            wanted,
          )) &&
        (!arabic || (arabic === 'COMPLETE') === arabicComplete(item)),
    );
    const keys: Record<string, (item: NewsAdmin) => string> = {
      title: (item) => this.name(item),
      status: group,
      arabic: (item) => String(!arabicComplete(item)),
      date: moment,
    };
    const key = keys[query.sort] ?? moment;
    found.sort((a, b) => key(a).localeCompare(key(b), 'fr'));
    return query.direction === 'asc' ? found : found.reverse();
  }

  protected name(item: NewsAdmin): string {
    return item.working.title.fr ?? '[Sans titre]';
  }

  protected status(item: NewsAdmin): string {
    return { DRAFT: 'Brouillon', SCHEDULED: 'Programmé', PUBLISHED: 'Publié' }[group(item)];
  }

  protected tone(item: NewsAdmin): string {
    return {
      DRAFT: 'bg-sand text-gray',
      SCHEDULED: 'bg-blue-soft text-blue',
      PUBLISHED: 'bg-success-bg text-success',
    }[group(item)];
  }

  protected date(item: NewsAdmin): string {
    if (item.status === 'SCHEDULED' && item.scheduledFor) {
      const at = item.scheduledFor.slice(11, 16);
      return `${DATE.format(new Date(item.scheduledFor))} à ${at}`;
    }
    return item.working.displayDate
      ? DATE.format(new Date(item.working.displayDate))
      : 'Pas de date';
  }

  protected edit(id: string): void {
    void this.router.navigate(['/news', id]);
  }

  protected async publish(item: NewsAdmin): Promise<void> {
    await this.once(async () => {
      let published: NewsAdmin;
      try {
        published = await this.service.act(item.id, 'publish', item.version);
      } catch (e) {
        const status = (e as { status?: number }).status;
        if (status !== 422 && status !== 400) {
          throw e;
        }
        this.toast.show('À compléter avant de publier : textes en français et photo');
        this.edit(item.id);
        return;
      }
      // Une programmation annulée ne se rétablit pas d'un « Annuler ».
      this.toast.show(
        'Actualité publiée',
        item.status === 'DRAFT'
          ? () => void this.undoing(() => this.service.act(item.id, 'unpublish', published.version))
          : undefined,
      );
    });
    this.document.getElementById('list-detail-title')?.focus();
  }

  protected async unpublish(item: NewsAdmin): Promise<void> {
    await this.once(async () => {
      const result = await this.service.act(item.id, 'unpublish', item.version);
      // Republier enverrait aussi les modifications en attente : « Annuler » n'est alors pas proposé.
      this.toast.show(
        'Actualité repassée en brouillon',
        item.hasDraft
          ? undefined
          : () => void this.undoing(() => this.service.act(item.id, 'publish', result.version)),
      );
    });
    this.document.getElementById('list-detail-title')?.focus();
  }

  protected async share(item: NewsAdmin): Promise<void> {
    try {
      const preview = await this.service.sharePreview(item.id, 'fr');
      await this.document.defaultView!.navigator.clipboard.writeText(preview.url);
      this.toast.show('Lien de partage copié');
    } catch {
      this.toast.fail('Le lien n’a pas pu être copié.');
    }
  }

  /** « Repasser en brouillon » sur la sélection : dépublie les publiées, déprogramme les programmées. */
  protected async draftSelection(): Promise<void> {
    const chosen = new Set(this.list.selection());
    const targets = this.items().filter((item) => chosen.has(item.id) && item.status !== 'DRAFT');
    await this.once(async () => {
      const done: NewsAdmin[] = [];
      for (const item of targets) {
        const action = item.status === 'SCHEDULED' ? 'unschedule' : 'unpublish';
        done.push(await this.service.act(item.id, action, item.version));
      }
      const undoable = targets.every((item) => item.status === 'PUBLISHED' && !item.hasDraft);
      this.toast.show(
        done.length > 1
          ? `${done.length} actualités repassées en brouillon`
          : 'Actualité repassée en brouillon',
        done.length && undoable
          ? () =>
              void this.undoing(async () => {
                for (const item of done) {
                  await this.service.act(item.id, 'publish', item.version);
                }
              })
          : undefined,
      );
    });
    this.list.unselect();
  }

  private async once(operation: () => Promise<void>): Promise<void> {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    try {
      await operation();
    } catch (e) {
      this.toast.fail(messageError(e));
    } finally {
      this.busy.set(false);
      this.service.notifyChange();
    }
  }

  private async undoing(undo: () => Promise<unknown>): Promise<void> {
    try {
      await undo();
      this.toast.show('Modifications annulées');
    } catch (e) {
      this.toast.fail(messageError(e));
    }
    this.service.notifyChange();
  }

  protected async export(format: ListExportFormat): Promise<void> {
    if (this.exporting()) {
      return;
    }
    this.exporting.set(true);
    try {
      const selection = this.list.selection();
      const ids = selection.length
        ? selection
        : this.matching(this.list.current()).map((item) => item.id);
      const file = await this.service.export(format, ids);
      saveBlob(file, `actualites.${format}`, this.document);
      this.toast.show(`Export ${format === 'pdf' ? 'PDF' : 'Excel'} téléchargé.`);
    } catch {
      this.toast.fail('La liste n’a pas pu être exportée. Réessayez.');
    } finally {
      this.exporting.set(false);
    }
  }
}
