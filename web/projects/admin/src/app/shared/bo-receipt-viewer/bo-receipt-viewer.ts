import { SidebarState } from '../../layout/sidebar-state';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { UiIcon, formatMru } from 'ui';
import {
  PdfDocumentLike,
  RECEIPT_PDF_ENGINE,
  ReceiptViewerItem,
  ReceiptViewerOperation,
  ZOOM_MAX,
  ZOOM_MIN,
  ZOOM_STEP,
} from './receipt-viewer.models';

type Status = 'loading' | 'ready' | 'error' | 'session';

/**
 * Visionneuse de justificatif en plein écran (SPEC 013.2 ; planches BO-Mobile-Justificatif et BO-PC-Justificatif) :
 * élément `<dialog>` natif modal (focus piégé, fond inerte), fond sombre au téléphone et clair sur ordinateur, zoom, déplacement et rotation des images,
 * lecture des PDF page par page, navigation « n sur N » dans la série, téléchargement. Sur ordinateur, le libellé et le montant
 * de l'opération liée suivent le titre. L'écran appelant la monte quand il faut l'ouvrir et la retire à `closed`.
 * Le retour arrière du navigateur ferme la visionneuse ; le focus revient à la vignette appelante.
 */
@Component({
  selector: 'bo-receipt-viewer',
  imports: [UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './bo-receipt-viewer.html',
})
export class BoReceiptViewer {
  private readonly injector = inject(Injector);
  private readonly engine = inject(RECEIPT_PDF_ENGINE);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly pdfHost = viewChild<ElementRef<HTMLElement>>('pdfHost');

  readonly items = input.required<ReceiptViewerItem[]>();
  readonly operation = input<ReceiptViewerOperation | null>(null);
  readonly startIndex = input(0);
  /** Quart de tour déjà appliqué dans la fiche (SPEC 013.2) : repris à l'ouverture en grand. */
  readonly startRotation = input(0);
  readonly closed = output<void>();

  readonly index = signal(0);
  readonly zoom = signal(1);
  readonly rotation = signal(0);
  readonly panX = signal(0);
  readonly panY = signal(0);
  readonly status = signal<Status>('loading');
  readonly pages = signal(0);
  readonly attempt = signal(0);
  readonly wide = signal(false);
  private readonly sidebar = inject(SidebarState);
  /** Sur ordinateur, le menu latéral reste visible à côté (BO-PC-Justificatif) : 264 px, ou 72 px replié. */
  protected readonly wideWidth = computed(
    () => `calc(100dvw - ${this.sidebar.collapsed() ? 72 : 264}px)`,
  );
  readonly rtl = signal(false);

  protected readonly current = computed(() => this.items()[this.index()] ?? null);
  protected readonly count = computed(() => this.items().length);
  protected readonly isPdf = computed(() => this.current()?.contentType === 'application/pdf');
  protected readonly zoomPercent = computed(() => `${Math.round(this.zoom() * 100)} %`);
  protected readonly canZoomIn = computed(() => this.zoom() < ZOOM_MAX - 0.001);
  protected readonly canZoomOut = computed(() => this.zoom() > ZOOM_MIN + 0.001);
  /** Boutons d'en-tête : texte sur fond sombre au téléphone, boutons blancs sur ordinateur (BO-PC-Justificatif). */
  protected readonly action = computed(
    () =>
      'flex min-h-11 items-center gap-2 rounded-field px-3 text-[14px] font-medium ' +
      (this.wide()
        ? 'border border-button-line bg-white text-navy hover:bg-sand'
        : 'text-white hover:bg-white/10'),
  );
  protected readonly imageStyle = computed(
    () =>
      `transform: translate(${this.panX()}px, ${this.panY()}px) rotate(${this.rotation()}deg) scale(${this.zoom()})`,
  );

  private trigger: HTMLElement | null = null;
  private pushed = false;
  private closing = false;
  private pdf: PdfDocumentLike | null = null;
  private loadToken = 0;
  private drawToken = 0;
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private pinchStart: { distance: number; zoom: number } | null = null;
  private dragFrom: { x: number; y: number; panX: number; panY: number } | null = null;

  constructor() {
    const active = document.activeElement;
    this.trigger = active instanceof HTMLElement && active !== document.body ? active : null;
    this.rtl.set(document.documentElement.dir === 'rtl');
    if (typeof window.matchMedia === 'function') {
      const query = window.matchMedia('(min-width: 64rem)');
      const follow = (e: { matches: boolean }) => this.wide.set(e.matches);
      follow(query);
      query.addEventListener('change', follow);
      inject(DestroyRef).onDestroy(() => query.removeEventListener('change', follow));
    }
    const onPop = () => this.finish(false);
    window.addEventListener('popstate', onPop);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('popstate', onPop);
      void this.pdf?.destroy();
    });
    effect(() => {
      const start = this.startIndex();
      untracked(() =>
        this.index.set(Math.min(Math.max(0, start), Math.max(0, this.items().length - 1))),
      );
    });
    // Chaque justificatif repart de zéro (US2-4) ; un PDF se (re)charge, une image se charge par son balisage.
    effect(() => {
      const item = this.current();
      this.attempt();
      untracked(() => {
        this.resetView();
        this.rotation.set(this.startRotation());
        this.status.set('loading');
        void this.pdf?.destroy();
        this.pdf = null;
        this.pages.set(0);
        if (item?.contentType === 'application/pdf') {
          void this.loadPdf(item);
        }
      });
    });
    effect(() => {
      this.zoom();
      this.rotation();
      if (untracked(() => this.pdf)) {
        untracked(() => void this.drawPdf());
      }
    });
    afterNextRender(
      () => {
        const dialog = this.dialog().nativeElement;
        if (!dialog.open) {
          typeof dialog.showModal === 'function'
            ? dialog.showModal()
            : dialog.setAttribute('open', '');
        }
        if (typeof history !== 'undefined') {
          history.pushState({ ...(history.state ?? {}), receiptViewer: true }, '');
          this.pushed = true;
        }
        document.getElementById('receipt-viewer-close')?.focus();
      },
      { injector: this.injector },
    );
  }

  /** « Fermer », Échap ou fond : on retire l'entrée d'historique ajoutée à l'ouverture, puis on ferme. */
  close(): void {
    if (this.pushed) {
      history.back(); // `popstate` ferme ensuite la visionneuse
      return;
    }
    this.finish(false);
  }

  private finish(fromButton: boolean): void {
    if (this.closing) {
      return;
    }
    this.closing = true;
    this.pushed = false;
    const dialog = this.dialog().nativeElement;
    if (dialog.open) {
      typeof dialog.close === 'function' ? dialog.close() : dialog.removeAttribute('open');
    }
    const target = this.trigger;
    this.closed.emit();
    if (!fromButton) {
      setTimeout(() => (target?.isConnected ? target.focus() : undefined));
    }
  }

  protected onCancel(event: Event): void {
    event.preventDefault(); // Échap : on passe par `close()` pour garder l'historique cohérent
    this.close();
  }

  // --- Navigation dans la série (US2) ---
  protected go(delta: number): void {
    const next = this.index() + delta;
    if (next >= 0 && next < this.count()) {
      this.index.set(next);
    }
  }

  /** « −8 500 MRU » : sur le fond sombre, la couleur ne double pas le signe (contraste), le signe suffit. */
  protected amountText(value: number): string {
    return `${value < 0 ? '−' : '+'}${formatMru(value)} MRU`;
  }

  protected announcement(): string {
    return `Justificatif ${this.index() + 1} sur ${this.count()}`;
  }

  // --- Zoom, rotation, déplacement ---
  protected zoomBy(factor: number): void {
    this.zoom.update((z) =>
      Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(z * factor * 1000) / 1000)),
    );
  }

  protected rotate(): void {
    this.rotation.update((r) => (r + 90) % 360);
  }

  protected resetView(): void {
    this.zoom.set(1);
    this.rotation.set(0);
    this.panX.set(0);
    this.panY.set(0);
  }

  protected onWheel(event: WheelEvent): void {
    event.preventDefault();
    this.zoomBy(event.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP);
  }

  protected onPointerDown(event: PointerEvent): void {
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (this.pointers.size === 2) {
      this.pinchStart = { distance: this.distance(), zoom: this.zoom() };
      this.dragFrom = null;
    } else {
      this.dragFrom = { x: event.clientX, y: event.clientY, panX: this.panX(), panY: this.panY() };
    }
  }

  protected onPointerMove(event: PointerEvent): void {
    if (!this.pointers.has(event.pointerId)) {
      return;
    }
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (this.pointers.size === 2 && this.pinchStart && this.pinchStart.distance > 0) {
      const target = (this.pinchStart.zoom * this.distance()) / this.pinchStart.distance;
      this.zoomBy(target / this.zoom());
    } else if (this.dragFrom && this.zoom() > 1) {
      this.panX.set(this.dragFrom.panX + event.clientX - this.dragFrom.x);
      this.panY.set(this.dragFrom.panY + event.clientY - this.dragFrom.y);
    } else if (
      this.dragFrom &&
      this.count() > 1 &&
      Math.abs(event.clientX - this.dragFrom.x) > 80
    ) {
      // Balayage tactile : suivant / précédent (inversé en RTL)
      const toward = event.clientX < this.dragFrom.x ? 1 : -1;
      this.dragFrom = null;
      this.go(this.rtl() ? -toward : toward);
    }
  }

  protected onPointerUp(event: PointerEvent): void {
    this.pointers.delete(event.pointerId);
    this.pinchStart = null;
    this.dragFrom = null;
  }

  private distance(): number {
    const [a, b] = [...this.pointers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }

  protected onKey(event: KeyboardEvent): void {
    const forward = this.rtl() ? 'ArrowLeft' : 'ArrowRight';
    const backward = this.rtl() ? 'ArrowRight' : 'ArrowLeft';
    if (event.shiftKey && this.pan(event)) {
      event.preventDefault();
      return;
    }
    if (event.key === forward) {
      this.go(1);
    } else if (event.key === backward) {
      this.go(-1);
    } else if (this.pan(event)) {
      // déplacement de l'image zoomée au clavier (WCAG 2.5.7) : flèches haut/bas, Maj + flèches gauche/droite
    } else if (event.key === '+' || event.key === '=') {
      this.zoomBy(ZOOM_STEP);
    } else if (event.key === '-') {
      this.zoomBy(1 / ZOOM_STEP);
    } else {
      return;
    }
    event.preventDefault();
  }

  /** Déplace l'image zoomée au clavier ; sans effet sur un PDF (la zone défile) ou à 100 % et moins. */
  private pan(event: KeyboardEvent): boolean {
    const horizontal = event.shiftKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight');
    const vertical = event.key === 'ArrowUp' || event.key === 'ArrowDown';
    if (this.isPdf() || this.zoom() <= 1 || !(horizontal || vertical)) {
      return false;
    }
    const step = 48;
    if (vertical) {
      this.panY.update((y) => y + (event.key === 'ArrowUp' ? step : -step));
    } else {
      this.panX.update((x) => x + (event.key === 'ArrowLeft' ? step : -step));
    }
    return true;
  }

  // --- Chargement ---
  protected imageLoaded(): void {
    this.status.set('ready');
  }

  protected async imageFailed(): Promise<void> {
    this.status.set(await this.probe());
  }

  /** Téléchargement : une session expirée donne le message de reconnexion au lieu d'une page d'erreur (US3-4). */
  protected async download(event: Event, address: string): Promise<void> {
    const link = event.currentTarget as HTMLAnchorElement;
    if (link.dataset['checked'] === address) {
      link.dataset['checked'] = '';
      return; // second passage : le navigateur télécharge
    }
    event.preventDefault();
    try {
      const response = await fetch(address, {
        method: 'HEAD',
        cache: 'no-store',
        credentials: 'same-origin',
      });
      if (response.status === 401) {
        this.status.set('session');
        return;
      }
    } catch {
      // hors ligne : on laisse le navigateur tenter le téléchargement
    }
    link.dataset['checked'] = address;
    link.click();
  }

  protected retry(): void {
    this.attempt.update((n) => n + 1);
  }

  /** Une image ou un PDF qui ne charge pas : session expirée (401) ou simple échec ; le contenu est alors retiré. */
  private async probe(): Promise<'error' | 'session'> {
    const item = this.current();
    if (!item) {
      return 'error';
    }
    try {
      const response = await fetch(item.src, {
        method: 'GET',
        cache: 'no-store',
        credentials: 'same-origin',
      });
      return response.status === 401 ? 'session' : 'error';
    } catch {
      return 'error';
    }
  }

  private async loadPdf(item: ReceiptViewerItem): Promise<void> {
    const token = ++this.loadToken;
    try {
      const engine = await this.engine();
      const doc = await engine.open(item.src);
      if (token !== this.loadToken) {
        void doc.destroy();
        return;
      }
      this.pdf = doc;
      this.pages.set(doc.numPages);
      await this.drawPdf();
      if (token === this.loadToken) {
        this.status.set('ready');
      }
    } catch {
      if (token === this.loadToken) {
        this.status.set(await this.probe());
      }
    }
  }

  /** Dessine toutes les pages l'une sous l'autre, à l'échelle du zoom (pas de blob: ni d'iframe, CSP). */
  private async drawPdf(): Promise<void> {
    const doc = this.pdf;
    const host = this.pdfHost()?.nativeElement;
    if (!doc || !host) {
      return;
    }
    const token = ++this.drawToken;
    const rotation = this.rotation();
    // À 100 %, la page tient dans la largeur disponible (pas de défilement horizontal au téléphone, NFR-07) ; au
    // plus 1,5 pour rester net sur grand écran. Le zoom part de là.
    const first = await doc.getPage(1);
    const natural = first.getViewport({ scale: 1, rotation }).width;
    const room = host.clientWidth - 24;
    const fit = natural > 0 && room > 0 ? Math.min(1.5, room / natural) : 1.5;
    const scale = this.zoom() * fit;
    const canvases: HTMLCanvasElement[] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const viewport = page.getViewport({ scale, rotation });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.className = 'mx-auto mb-3 block bg-white';
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', `Justificatif, page ${n} sur ${doc.numPages}`);
      const context = canvas.getContext('2d');
      if (context) {
        await page.render({ canvas, canvasContext: context, viewport }).promise;
      }
      if (token !== this.drawToken) {
        return;
      }
      canvases.push(canvas);
    }
    host.replaceChildren(...canvases);
  }
}
