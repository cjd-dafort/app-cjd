import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { ListColumn, ListExportFormat, ListTab, UiCell, UiDataList, UiIcon } from 'ui';
import { messageError } from '../../../auth/errors';
import { ListState } from '../../../shared/list/list-state';
import { saveBlob } from '../../../shared/save-blob';
import { RolePermission } from './users.models';
import { UsersService } from './users.service';

const COLUMNS: ListColumn[] = [
  { key: 'label', label: 'Permission', width: '52%' },
  { key: 'admin', label: 'Administrateur', width: '16%' },
  { key: 'editor', label: 'Éditeur', width: '16%' },
  { key: 'treasurer', label: 'Trésorier', width: '16%' },
];

const TABS = [
  { key: 'ALL', label: 'Toutes' },
  { key: 'editor', label: 'Éditeur' },
  { key: 'treasurer', label: 'Trésorier' },
];

const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('fr');

/** Matrice « Rôles et permissions » sur ordinateur (SPEC 031, US6), en lecture seule, lue depuis l'API. */
@Component({
  selector: 'bo-roles-table',
  imports: [UiCell, UiDataList, UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-h-0 flex-1 flex-col' },
  template: `
    <ui-data-list
      label="Permissions par rôle"
      searchPlaceholder="Permission"
      [selectable]="false"
      [columns]="columns"
      [rows]="list.rows()"
      [rowId]="rowId"
      [rowLabel]="rowLabel"
      [tabs]="tabs()"
      [tab]="list.tab()"
      [query]="list.query()"
      [total]="list.total()"
      [page]="list.page()"
      [pageSize]="list.pageSize()"
      [sort]="list.sort()"
      [direction]="list.direction()"
      [status]="list.status()"
      [error]="list.error()"
      [exportable]="true"
      [exporting]="exporting()"
      (tabChange)="list.setTab($event)"
      (queryChange)="list.search($event)"
      (clear)="list.clear()"
      (pageChange)="list.goTo($event)"
      (pageSizeChange)="list.resize($event)"
      (fitChange)="list.fitted($event)"
      (retry)="list.reload()"
      (export)="export($event)"
    >
      <span uiListHeader class="text-[13px] text-gray">Rôles fixes en V1</span>
      <ng-template uiCell="label" let-row
        ><span [title]="row.label">{{ row.label }}</span></ng-template
      >
      @for (role of roles; track role) {
        <ng-template [uiCell]="role" let-row>
          @if (row[role]) {
            <span
              role="img"
              aria-label="Autorisé"
              class="inline-flex h-6 w-[26px] items-center justify-center rounded-md bg-success-bg text-success"
            >
              <ui-icon name="check" [size]="15" />
            </span>
          } @else {
            <span role="img" aria-label="Non autorisé" class="inline-block w-[26px] text-center">
              —
            </span>
          }
        </ng-template>
      }
    </ui-data-list>
  `,
})
export class RolesTable {
  private readonly service = inject(UsersService);
  private readonly document = inject(DOCUMENT);
  private all: RolePermission[] | null = null;

  /** Message d'un export impossible, affiché par la page. */
  readonly failure = output<string>();
  readonly exporting = signal(false);

  protected readonly columns = COLUMNS;
  protected readonly roles = ['admin', 'editor', 'treasurer'] as const;
  protected readonly rowId = (p: RolePermission) => p.key;
  protected readonly rowLabel = (p: RolePermission) => p.label;

  readonly list = new ListState<RolePermission>(
    {
      id: (p) => p.key,
      load: async (query) => {
        const all = (this.all ??= await this.service.roles());
        const searched = all.filter((p) => fold(p.label).includes(fold(query.q)));
        const found = searched.filter((p) => allowed(p, query.tab));
        const page = Math.min(query.page, Math.max(0, Math.ceil(found.length / query.size) - 1));
        return {
          items: found.slice(page * query.size, (page + 1) * query.size),
          page,
          total: found.length,
          tabs: Object.fromEntries(
            TABS.map((t) => [t.key, searched.filter((p) => allowed(p, t.key)).length]),
          ),
        };
      },
      ids: async () => [],
      message: messageError,
    },
    { tab: 'ALL', sort: '', direction: 'asc' },
  );

  protected tabs(): ListTab[] {
    return TABS.map((t) => ({ ...t, count: this.list.tabs()[t.key] ?? null }));
  }

  protected async export(format: ListExportFormat): Promise<void> {
    if (this.exporting()) {
      return;
    }
    this.exporting.set(true);
    try {
      const { tab, q } = this.list.current();
      const keys = (this.all ?? [])
        .filter((p) => fold(p.label).includes(fold(q)) && allowed(p, tab))
        .map((p) => p.key);
      saveBlob(
        await this.service.exportRoles(format, keys),
        `roles-permissions.${format}`,
        this.document,
      );
    } catch {
      this.failure.emit('La matrice n’a pas pu être exportée. Réessayez.');
    } finally {
      this.exporting.set(false);
    }
  }
}

function allowed(permission: RolePermission, tab: string): boolean {
  return tab === 'ALL' || permission[tab as 'editor' | 'treasurer'];
}
