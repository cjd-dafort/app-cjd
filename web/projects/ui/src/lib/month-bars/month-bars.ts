import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { formatMru } from '../amount/amount';

export interface UiMonthAmounts {
  /** « 2025-09 ». */
  month: string;
  income: number;
  expense: number;
}

const SHORT = new Intl.DateTimeFormat('fr-FR', { month: 'short', timeZone: 'UTC' });
const LONG = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });

function date(month: string): Date {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 1));
}

/** Pas « rond » (1, 2 ou 5 × 10ⁿ) donnant au plus quatre graduations au-dessus de zéro. */
export function niceStep(max: number): number {
  if (max <= 0) {
    return 1000;
  }
  const raw = max / 4;
  const power = Math.pow(10, Math.floor(Math.log10(raw)));
  for (const factor of [1, 2, 5, 10]) {
    if (factor * power >= raw) {
      return factor * power;
    }
  }
  return 10 * power;
}

function tick(value: number): string {
  if (value === 0) {
    return '0 k';
  }
  return value >= 1000 ? `${formatMru(value / 1000)} k` : formatMru(value);
}

function bar(x: number, base: number, height: number, width: number, r: number): string {
  if (height <= 0) {
    return '';
  }
  const radius = Math.min(r, height, width / 2);
  const top = base - height;
  return (
    `M${x},${base}V${top + radius}q0,-${radius} ${radius},-${radius}h${width - 2 * radius}` +
    `q${radius},0 ${radius},${radius}V${base}z`
  );
}

/**
 * Recettes et dépenses par mois (BO-Rapports, R-11) : SVG calculé, sans bibliothèque. Chaque mois est un groupe
 * atteignable au clavier, au toucher et au survol, dont le montant exact s'affiche sous le graphique. Alternative texte
 * (FR-014) : le tableau des douze mois, lu par les lecteurs d'écran et affichable par le lien « Voir les montants par
 * mois ». Le graphique suit le sens de lecture : en arabe, il est retourné comme la page.
 */
@Component({
  selector: 'ui-month-bars',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      role="group"
      [attr.aria-label]="title()"
      [attr.viewBox]="'0 0 ' + geometry().width + ' ' + geometry().height"
      class="block h-auto w-full overflow-visible"
    >
      @for (line of geometry().ticks; track line.y) {
        <line
          [attr.x1]="geometry().left"
          [attr.x2]="geometry().width - 4"
          [attr.y1]="line.y"
          [attr.y2]="line.y"
          [class]="line.zero ? 'stroke-axis' : 'stroke-line-soft'"
        />
        <text
          aria-hidden="true"
          [attr.x]="geometry().left - 6"
          [attr.y]="line.y + 4"
          text-anchor="end"
          class="fill-gray"
          [attr.font-size]="geometry().font"
        >
          {{ line.label }}
        </text>
      }
      @for (m of geometry().months; track m.month; let i = $index) {
        <g
          role="img"
          tabindex="0"
          [attr.aria-label]="m.description"
          class="cursor-pointer outline-none [&:focus-visible>rect]:stroke-navy [&:focus-visible>rect]:stroke-2"
          (focus)="selected.set(i)"
          (mouseenter)="selected.set(i)"
          (click)="selected.set(i)"
        >
          <rect
            [attr.x]="m.x"
            y="0"
            [attr.width]="geometry().slot"
            [attr.height]="geometry().base"
            class="fill-transparent"
            [class.fill-sand]="selected() === i"
          />
          <path [attr.d]="m.incomePath" class="fill-blue" />
          <path [attr.d]="m.expensePath" class="fill-expense" />
          <text
            aria-hidden="true"
            [attr.x]="m.center"
            [attr.y]="geometry().height - 6"
            text-anchor="middle"
            class="fill-gray"
            [attr.font-size]="geometry().font"
          >
            {{ m.axis }}
          </text>
        </g>
      }
    </svg>
    <p class="min-h-5 text-[13px] text-gray tabular-nums" aria-live="polite">
      @if (detail(); as d) {
        {{ d }}
      } @else {
        {{ hint() }}
      }
    </p>
    <button
      type="button"
      class="flex min-h-11 items-center self-start text-[14px] font-medium text-blue"
      [attr.aria-expanded]="tableShown()"
      (click)="tableShown.set(!tableShown())"
    >
      {{ tableShown() ? 'Masquer les montants par mois' : 'Voir les montants par mois' }}
    </button>
    <!-- Masqué : « sr-only » sur un conteneur, car un tableau ignore la largeur de 1 px et fait déborder la page. -->
    <div [class.sr-only]="!tableShown()">
      <table
        [class.sr-only]="!tableShown()"
        [class.w-full]="tableShown()"
        class="border-collapse text-[14px]"
      >
        <caption class="sr-only">
          {{
            title()
          }}
        </caption>
        <thead>
          <tr>
            <th scope="col" class="py-1.5 text-start font-medium text-gray">Mois</th>
            <th scope="col" class="py-1.5 text-end font-medium text-gray">Recettes (MRU)</th>
            <th scope="col" class="py-1.5 text-end font-medium text-gray">Dépenses (MRU)</th>
          </tr>
        </thead>
        <tbody>
          @for (m of geometry().months; track m.month) {
            <tr class="border-t border-line-soft">
              <th scope="row" class="py-1.5 text-start font-normal">{{ m.long }}</th>
              <td class="py-1.5 text-end tabular-nums">
                <bdi dir="ltr">{{ m.incomeText }}</bdi>
              </td>
              <td class="py-1.5 text-end tabular-nums">
                <bdi dir="ltr">{{ m.expenseText }}</bdi>
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
  host: { class: 'flex flex-col gap-2' },
})
export class UiMonthBars {
  readonly months = input.required<readonly UiMonthAmounts[]>();
  /** Titre lu par les lecteurs d'écran (« Recettes et dépenses par mois, exercice 2025-2026 »). */
  readonly title = input.required<string>();
  /** Téléphone : graphique étroit, initiales des mois. */
  readonly compact = input(false);
  /** Ordinateur : graphique sur la hauteur de la planche `BO-PC-Rapports`. */
  readonly tall = input(false);
  readonly hint = input('Touchez ou survolez une barre pour le montant exact.');

  protected readonly selected = signal<number | null>(null);
  protected readonly tableShown = signal(false);

  protected readonly geometry = computed(() => {
    const compact = this.compact();
    const width = compact ? 326 : 720;
    const height = compact ? 190 : this.tall() ? 420 : 260;
    const left = compact ? 34 : 44;
    const base = height - (compact ? 26 : 34);
    const top = compact ? 14 : 20;
    const font = compact ? 10.5 : 11.5;
    const months = this.months();
    const max = Math.max(0, ...months.flatMap((m) => [m.income, m.expense]));
    const step = niceStep(max);
    const steps = Math.max(1, Math.ceil(max / step));
    const scale = (base - top) / (steps * step);
    const ticks = Array.from({ length: steps + 1 }, (_, i) => ({
      y: base - i * step * scale,
      label: tick(i * step),
      zero: i === 0,
    }));
    const slot = (width - 4 - left) / Math.max(1, months.length);
    const barWidth = compact ? 8 : 13;
    const gap = 2;
    const radius = compact ? 3 : 4;
    return {
      width,
      height,
      left,
      base,
      font,
      slot,
      ticks,
      months: months.map((m, i) => {
        const x = left + i * slot;
        const center = x + slot / 2;
        const d = date(m.month);
        const short = SHORT.format(d);
        const long = LONG.format(d);
        const incomeText = formatMru(m.income);
        const expenseText = formatMru(m.expense);
        return {
          month: m.month,
          x,
          center,
          axis: compact ? long.charAt(0).toUpperCase() : short,
          long: long.charAt(0).toUpperCase() + long.slice(1),
          incomeText,
          expenseText,
          description: `${long} : recettes ${incomeText} MRU, dépenses ${expenseText} MRU`,
          detail: `${short} — Recettes : ${incomeText} MRU · Dépenses : ${expenseText} MRU`,
          incomePath: bar(center - gap / 2 - barWidth, base, m.income * scale, barWidth, radius),
          expensePath: bar(center + gap / 2, base, m.expense * scale, barWidth, radius),
        };
      }),
    };
  });

  protected readonly detail = computed(() => {
    const i = this.selected();
    return i === null ? null : (this.geometry().months[i]?.detail ?? null);
  });
}
