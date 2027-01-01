import { Component, computed, input } from '@angular/core';

/** Forme d'une icône : tracé, cercle ou rectangle (grille 24 × 24, trait). */
type Shape =
  | { d: string }
  | { cx: number; cy: number; r: number }
  | { x: number; y: number; width: number; height: number; rx: number };

/** Tracés repris des maquettes du backoffice (planches BoSidebar, BoTabbar, BO · Mobile · Plus). */
const ICONS = {
  globe: [
    {
      d: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
    },
  ],
  home: [{ d: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z' }],
  book: [
    {
      d: 'M3 5.5C5.5 4 8.5 4 12 6c3.5-2 6.5-2 9-.5V19c-2.5-1.5-5.5-1.5-9 .5-3.5-2-6.5-2-9-.5zM12 6v13.5',
    },
  ],
  news: [
    {
      d: 'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM7 8h10M7 12h10M7 16h6',
    },
  ],
  mail: [
    { d: 'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 7l9 6 9-6' },
  ],
  more: [{ d: 'M5 12h.01M12 12h.01M19 12h.01' }],
  cash: [{ d: 'M3 7h18v12H3zM3 7l2-3h14l2 3M16 13h2' }],
  'member-check': [{ d: 'M9 8a3 3 0 1 0 0-.01M3 20c.8-3.4 3.2-5 6-5s5.2 1.6 6 5M16 11l2 2 4-4' }],
  chart: [{ d: 'M4 20V10M10 20V4M16 20v-7M22 20H2' }],
  settings: [
    { d: 'M4 7h10M18 7h2M4 17h4M12 17h8' },
    { cx: 16, cy: 7, r: 2 },
    { cx: 10, cy: 17, r: 2 },
  ],
  user: [{ cx: 12, cy: 8, r: 4 }, { d: 'M4 21c1-4 4-6 8-6s7 2 8 6' }],
  users: [
    { cx: 9, cy: 8, r: 3.5 },
    { d: 'M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5' },
    { d: 'M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.9.7 3.1 2.4 3.5 5.2' },
  ],
  building: [
    { x: 4, y: 3, width: 16, height: 18, rx: 1 },
    { d: 'M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2' },
  ],
  eye: [{ d: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z' }, { cx: 12, cy: 12, r: 3 }],
  logout: [{ d: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10' }],
  plus: [{ d: 'M12 5v14M5 12h14' }],
  external: [{ d: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6' }], // BO-PC-*, « Voir le site »
  chevron: [{ d: 'M9 6l6 6-6 6' }],
  /** Pagination d'une liste (BO-PC-Caisse) : première et dernière page. */
  'chevron-double': [{ d: 'M6 6l6 6-6 6M13 6l6 6-6 6' }],
  search: [{ cx: 11, cy: 11, r: 7 }, { d: 'M20 20l-3.5-3.5' }],
  /** Planches BO · Actualités : image absente, outils « Liste » et « Lien » de l'éditeur de texte. */
  image: [{ d: 'M4 5h16v14H4zM4 15l4-4 4 4 3-3 5 5M15 9h.01' }],
  list: [{ d: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01' }],
  link: [
    {
      d: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
    },
  ],
  /** Planche BO · PC · Constat : corbeille des lignes. */
  trash: [{ d: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13' }],
  /** Planche BO · Mobile · Message : réponse WhatsApp (bulle) et appel. */
  chat: [{ d: 'M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.6-5.4A8.5 8.5 0 1 1 21 12z' }],
  /** BO-*-Registre et BO-Mobile-Membre, « Relancer ». */
  whatsapp: [
    {
      d: 'M3 21l1.6-4.7A8.5 8.5 0 1 1 8 19.6zM9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 1c-1-.5-2-1.5-2.5-2.5l1-1-1-2z',
    },
  ],
  phone: [
    {
      d: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z',
    },
  ],
  'arrow-up': [{ d: 'M12 19V5M6 11l6-6 6 6' }],
  'arrow-down': [{ d: 'M12 5v14M6 13l6 6 6-6' }],
  transfer: [{ d: 'M4 8h14l-3-3M20 16H6l3 3' }], // BO-Mobile-Caisse
  edit: [{ d: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4' }], // BO-PC-Subvention, « Modifier »
  minus: [{ d: 'M5 12h14' }], // BO-Mobile-Caisse, « Dépense »
  check: [{ d: 'M5 12l5 5L20 7' }], // BO-Mobile-Validation, « Valider »
  info: [{ d: 'M12 8h.01M11 12h1v5h1M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z' }], // BO-*-Bareme
  warning: [{ d: 'M12 3l9 16H3zM12 10v4M12 17h.01' }], // BO-Mobile-Caisse, dépenses à valider
  paperclip: [
    {
      d: 'M20 11.5l-8.1 8.1a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4L15 7',
    },
  ],
  camera: [{ d: 'M4 8h3l2-3h6l2 3h3v11H4zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7' }],
  /** Planches BO · Cartes (SPEC 021). */
  'camera-plus': [
    {
      d: 'M13 5H9.5L8 7H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-6M12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM19 3v6M16 6h6',
    },
  ],
  'id-card': [{ d: 'M3 6h18v12H3zM3 10h18M7 15h4' }],
  rotate: [{ d: 'M20 11a8 8 0 1 0-2.3 6.3M20 5v6h-6' }], // BO-PC-Justificatif, « Pivoter »
  download: [{ d: 'M12 4v11M7 10l5 5 5-5M5 20h14' }],
  printer: [
    {
      d: 'M7 9V4h10v5M7 17H5a1 1 0 0 1-1-1v-5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v5a1 1 0 0 1-1 1h-2M7 14h10v6H7z',
    },
  ],
  shield: [{ d: 'M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z' }],
  reissue: [{ d: 'M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5' }],
  close: [{ d: 'M6 6l12 12M18 6L6 18' }],
  history: [{ d: 'M12 7v5l3 2M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5' }], // BO-PC-Actions, « Historique »
  /** Poignée de glisser-déposer (planche BO · PC · Constat). */
  grip: [
    { cx: 9, cy: 6, r: 1 },
    { cx: 15, cy: 6, r: 1 },
    { cx: 9, cy: 12, r: 1 },
    { cx: 15, cy: 12, r: 1 },
    { cx: 9, cy: 18, r: 1 },
    { cx: 15, cy: 18, r: 1 },
  ],
  /** Menus principaux du menu latéral (planche BoSidebar, SPEC 026) : document, portefeuille, panneau à réduire. */
  file: [
    { d: 'M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8zM14 3v5h5M9 13h6M9 17h6' },
  ],
  wallet: [
    {
      d: 'M4 7h15a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a2 2 0 0 1 2-2h11v3M16 13.5h.01',
    },
  ],
  sidebar: [{ d: 'M4 4h16v16H4zM9 4v16M16 9l-3 3 3 3' }],
} satisfies Record<string, Shape[]>;

export type UiIconName = keyof typeof ICONS;

/**
 * Icône décorative en SVG : la couleur vient du texte (`currentColor`) et l'icône est cachée aux lecteurs d'écran
 * (le libellé voisin porte le sens). `flip` retourne l'icône en écriture de droite à gauche (chevrons).
 */
@Component({
  selector: 'ui-icon',
  template: `
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-linecap="round"
      stroke-linejoin="round"
      [attr.width]="size()"
      [attr.height]="size()"
      [attr.stroke-width]="strokeWidth()"
      [class]="flip() ? 'rtl:-scale-x-100' : ''"
    >
      @for (shape of shapes(); track $index) {
        @if (asCircle(shape); as c) {
          <circle [attr.cx]="c.cx" [attr.cy]="c.cy" [attr.r]="c.r" />
        } @else if (asRect(shape); as r) {
          <rect
            [attr.x]="r.x"
            [attr.y]="r.y"
            [attr.width]="r.width"
            [attr.height]="r.height"
            [attr.rx]="r.rx"
          />
        } @else {
          <path [attr.d]="asPath(shape)" />
        }
      }
    </svg>
  `,
  host: { class: 'inline-flex shrink-0' },
})
export class UiIcon {
  readonly name = input.required<UiIconName>();
  readonly size = input(22);
  /** Épaisseur du trait ; « more » (trois points) est tracé plus gras. */
  readonly weight = input<number | null>(null);
  /** Retourne l'icône quand la page est écrite de droite à gauche. */
  readonly flip = input(false);

  protected readonly shapes = computed<readonly Shape[]>(() => ICONS[this.name()] ?? []);
  protected readonly strokeWidth = computed(
    () => this.weight() ?? (this.name() === 'more' ? 3.5 : 1.8),
  );

  protected asCircle(shape: Shape): { cx: number; cy: number; r: number } | null {
    return 'cx' in shape ? shape : null;
  }

  protected asRect(
    shape: Shape,
  ): { x: number; y: number; width: number; height: number; rx: number } | null {
    return 'width' in shape ? shape : null;
  }

  protected asPath(shape: Shape): string {
    return 'd' in shape ? shape.d : '';
  }
}
