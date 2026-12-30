import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiIcon } from 'ui';
import { UndoToast } from '../../shared/undo-toast';
import { ReportsService } from './reports.service';

/**
 * Bloc « Exports » de l'écran Rapports (US5, FR-007 ; BO-Mobile-Rapports et BO-PC-Rapports) : liste au téléphone, carte
 * de la colonne de droite sur ordinateur. « PDF » = page imprimable du navigateur (clarification du 2026-12-11) ;
 * « Excel » = CSV ouvrable dans Excel.
 */
@Component({
  selector: 'bo-exports-card',
  imports: [RouterLink, UiIcon],
  template: `
    <section
      aria-labelledby="reports-exports-title"
      class="flex flex-col rounded-card border border-line bg-white px-4 pt-4 pb-2"
    >
      <h2 id="reports-exports-title" class="pb-1.5 text-base font-semibold">Exports</h2>
      @if (wide()) {
        <div class="flex flex-col gap-2 pb-2">
          <a
            id="reports-export-journal"
            [href]="service.cashJournalUrl(year())"
            download
            class="flex min-h-11 items-center gap-2 rounded-field border-[1.5px] border-button-line bg-white px-4 text-[14px] font-medium text-navy"
            (click)="ready('Journal des opérations (Excel) prêt')"
            ><ui-icon name="download" [size]="18" />Journal (Excel)</a
          >
          <a
            id="reports-export-dues"
            [href]="service.duesByMemberUrl(year())"
            download
            class="flex min-h-11 items-center gap-2 rounded-field border-[1.5px] border-button-line bg-white px-4 text-[14px] font-medium text-navy"
            (click)="ready('Cotisations par membre (Excel) prêt')"
            ><ui-icon name="download" [size]="18" />Cotisations (Excel)</a
          >
        </div>
      } @else {
        <ul class="flex flex-col">
          <li class="border-t border-line-soft">
            <a
              id="reports-export-ag"
              routerLink="/reports/print/annual"
              [queryParams]="{ year: year() }"
              class="flex min-h-12 items-center justify-between gap-3 py-2 font-medium text-navy"
            >
              <span>Bilan de l’AG</span
              ><span class="text-[13px] font-normal text-gray">PDF signable</span>
            </a>
          </li>
          <li class="border-t border-line-soft">
            <a
              id="reports-export-annual"
              [href]="service.annualExportUrl(year())"
              download
              class="flex min-h-12 items-center justify-between gap-3 py-2 font-medium text-navy"
            >
              <span>Bilan de l’exercice</span
              ><span class="text-[13px] font-normal text-gray">Excel</span>
            </a>
          </li>
          <li class="border-t border-line-soft">
            <a
              id="reports-export-journal"
              [href]="service.cashJournalUrl(year())"
              download
              class="flex min-h-12 items-center justify-between gap-3 py-2 font-medium text-navy"
            >
              <span>Journal des opérations</span
              ><span class="text-[13px] font-normal text-gray">Excel</span>
            </a>
          </li>
          <li class="border-t border-line-soft">
            <a
              id="reports-export-dues"
              [href]="service.duesByMemberUrl(year())"
              download
              class="flex min-h-12 items-center justify-between gap-3 py-2 font-medium text-navy"
            >
              <span>Cotisations par membre</span
              ><span class="text-[13px] font-normal text-gray">Excel</span>
            </a>
          </li>
        </ul>
      }
      <p class="border-t border-line-soft pt-2 text-[12.5px] text-gray">
        Chaque export est inscrit au journal d’activité.
      </p>
    </section>
  `,
})
export class ExportsCard {
  protected readonly service = inject(ReportsService);

  /** Année de début de l'exercice affiché. */
  readonly year = input.required<number>();
  /** Planche `BO-PC-Rapports` : deux boutons ; le bilan de l'AG est dans l'en-tête. */
  readonly wide = input(false);

  private readonly toast = inject(UndoToast);

  protected ready(message: string): void {
    this.toast.show(message);
  }
}
