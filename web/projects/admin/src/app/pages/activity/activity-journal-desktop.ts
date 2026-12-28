import { DOCUMENT } from '@angular/common';
import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  ListColumn,
  ListExportFormat,
  ListFilter,
  ListTab,
  UiAvatar,
  UiCell,
  UiDataList,
  activityMoment,
  capitalize,
  dayKey,
  initialsOf,
} from 'ui';
import { problemOf } from '../../shared/api-errors';
import { ListQuery, ListState } from '../../shared/list/list-state';
import { saveBlob } from '../../shared/save-blob';
import { AUTOMATIC } from './activity-filters';
import { duration, exactMoment } from './activity-format';
import { AuditLogChoices, AuditLogEntry, AuditLogPage, AuditLogTab } from './activity.models';
import { ActivityService } from './activity.service';
import { periodRange } from './period';
import { viewOf } from './view-of';

const COLUMNS: ListColumn[] = [
  { key: 'at', label: 'Quand', width: '16%', sortable: true },
  { key: 'actor', label: 'Personne', width: '21%', sortable: true, priority: 'compact' },
  { key: 'action', label: 'Action', width: '21%', sortable: true, title: true },
  { key: 'detail', label: 'Détail', width: 'auto', sortable: true, priority: 'compact' },
  { key: 'domain', label: 'Domaine', width: '12%', sortable: true, priority: 'secondary' },
];

const TABS: { key: AuditLogTab; label: string }[] = [
  { key: 'ALL', label: 'Tout' },
  { key: 'FINANCE', label: 'Finances' },
  { key: 'CONTENT', label: 'Contenu et messages' },
  { key: 'ACCOUNTS', label: 'Comptes et connexions' },
];

const PERIODS = [
  { value: 'TODAY', label: 'Aujourd’hui' },
  { value: 'DAYS_7', label: '7 derniers jours' },
  { value: 'DAYS_30', label: '30 derniers jours' },
];

/** Filtres de la liste traduits pour l'API ; sans période, tout le journal. */
export function journalQuery(query: ListQuery, now: Date = new Date()) {
  const { person = '', domain = '', period = '' } = query.filters;
  const today = dayKey(now);
  const range =
    period === 'TODAY'
      ? { from: today, to: today }
      : period === 'DAYS_7' || period === 'DAYS_30'
        ? periodRange(period, now)
        : { from: '', to: '' };
  const automatic = person === AUTOMATIC;
  return {
    ...range,
    userId: automatic ? '' : person,
    automatic,
    domain: domain as AuditLogEntry['domain'] | '',
    q: query.q,
    tab: query.tab as AuditLogTab,
  };
}

type Row = AuditLogEntry;
interface Result {
  items: Row[];
  page: number;
  total: number;
  tabs: Record<string, number>;
}

/**
 * Journal d'activité sur ordinateur (SPEC 030, planche `BO-PC-Journal`) : liste commune du backoffice (onglets,
 * recherche, filtres, tri, sélection, exports Excel et PDF) et fiche d'une ligne, en lecture seule.
 */
@Component({
  selector: 'bo-activity-journal-desktop',
  imports: [RouterLink, UiAvatar, UiCell, UiDataList],
  host: { class: 'contents' },
  templateUrl: './activity-journal-desktop.html',
})
export class ActivityJournalDesktop {
  private readonly service = inject(ActivityService);
  private readonly document = inject(DOCUMENT);

  readonly list = new ListState<Row, Result>(
    {
      id: (row) => String(row.id),
      load: async (query) => {
        const page: AuditLogPage = await this.service.list(
          journalQuery(query),
          query.page,
          query.size,
          { sort: query.sort, direction: query.direction },
        );
        this.now.set(new Date());
        return { ...page, tabs: page.tabs ?? {} };
      },
      ids: async (query) =>
        (
          await this.service.ids(journalQuery(query), {
            sort: query.sort,
            direction: query.direction,
          })
        ).map(String),
      message: (error) => problemOf(error)?.detail ?? 'Le journal n’a pas pu être chargé.',
    },
    { tab: 'ALL', sort: 'at', direction: 'desc' },
  );

  readonly choices = signal<AuditLogChoices | null>(null);
  readonly choicesFailed = signal(false);
  readonly exporting = signal(false);
  readonly message = signal('');
  readonly failed = signal(false);
  protected readonly now = signal(new Date());

  protected readonly columns = COLUMNS;
  protected readonly capitalize = capitalize;
  /** Barre de sélection (spec 030, US3 scénario 3) : la planche exporte la sélection en Excel. */
  protected readonly actions = [{ key: 'export', label: 'Exporter la sélection' }];
  protected readonly initials = initialsOf;
  protected readonly exact = exactMoment;
  protected readonly view = viewOf;
  protected readonly rowId = (row: Row) => String(row.id);
  protected readonly rowLabel = (row: Row) =>
    `${row.actorName} ${row.actionLabel}, ${row.detail}, ${exactMoment(row.at)}`;

  protected readonly tabs = computed<ListTab[]>(() =>
    TABS.map((tab) => ({ ...tab, count: this.list.tabs()[tab.key] ?? null })),
  );

  protected readonly filters = computed<ListFilter[]>(() => {
    const values = this.list.filters();
    const choices = this.choices();
    const filter = (key: string, label: string, options: ListFilter['options']): ListFilter => ({
      key,
      label,
      options,
      value: values[key] ?? '',
    });
    return [
      filter('person', 'Personne', [
        ...(choices?.authors ?? []).map((a) => ({ value: a.id, label: a.name })),
        ...(choices?.automatic ? [{ value: AUTOMATIC, label: 'Activités automatiques' }] : []),
      ]),
      filter('domain', 'Domaine', choices?.domains ?? []),
      filter('period', 'Période', PERIODS),
    ];
  });

  protected readonly subtitle = computed(() => {
    const retention = this.choices()?.retention;
    return retention
      ? `Conservé ${duration(retention.generalMonths)}, ${duration(retention.financeMonths)} pour les finances · réservé aux administrateurs`
      : 'Réservé aux administrateurs';
  });

  /** Gardée tant que la ligne est ouverte, même pendant le chargement de la page voisine. */
  private last: Row | null = null;
  protected readonly detail = computed(() => {
    const id = this.list.openId();
    const row = this.list.openRow();
    this.last =
      id === null ? null : (row ?? (this.last && String(this.last.id) === id ? this.last : null));
    return this.last;
  });
  protected readonly detailTitle = computed(() => {
    const row = this.detail();
    return row ? `${row.actorName} ${row.actionLabel}` : 'Activité';
  });
  protected readonly detailSubtitle = computed(() => {
    const row = this.detail();
    return row ? exactMoment(row.at) : '';
  });

  constructor() {
    void this.loadChoices();
  }

  protected when(iso: string): string {
    return capitalize(activityMoment(iso, this.now()));
  }

  private readonly table = viewChild.required(UiDataList);

  /** « Réessayer » disparaît une fois les filtres chargés : le focus passe à la liste. */
  protected async retryChoices(): Promise<void> {
    this.table().focusList();
    await this.loadChoices();
  }

  protected async loadChoices(): Promise<void> {
    try {
      this.choices.set(await this.service.choices());
      this.choicesFailed.set(false);
    } catch {
      this.choicesFailed.set(true);
    }
  }

  protected async selectAll(): Promise<void> {
    try {
      await this.list.selectAll();
    } catch (error) {
      this.say(problemOf(error)?.detail ?? 'La sélection n’a pas pu être faite. Réessayez.', true);
    }
  }

  protected async export(format: ListExportFormat): Promise<void> {
    if (this.exporting()) {
      return;
    }
    this.exporting.set(true);
    this.say('Export en cours…');
    try {
      const query = this.list.current();
      const selection = this.list.selection();
      const file = await this.service.exportList(
        format,
        journalQuery(query),
        { sort: query.sort, direction: query.direction },
        selection.length ? selection.map(Number) : null,
      );
      saveBlob(file, `journal-activite-${dayKey(new Date())}.${format}`, this.document);
      this.say(`Export ${format === 'pdf' ? 'PDF' : 'Excel'} téléchargé.`);
    } catch {
      // Réponse d'export en binaire : son motif n'est pas lisible ici.
      this.say('Le journal n’a pas pu être exporté. Resserrez les filtres ou réessayez.', true);
    } finally {
      this.exporting.set(false);
    }
  }

  private say(message: string, failed = false): void {
    this.message.set(message);
    this.failed.set(failed);
  }
}
