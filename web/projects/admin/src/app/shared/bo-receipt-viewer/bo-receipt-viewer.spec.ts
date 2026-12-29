import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../../testing/axe';
import { BoReceiptViewer } from './bo-receipt-viewer';
import {
  PdfDocumentLike,
  RECEIPT_PDF_ENGINE,
  ReceiptViewerItem,
  ReceiptViewerOperation,
} from './receipt-viewer.models';

const photo = (id: string): ReceiptViewerItem => ({
  id,
  contentType: 'image/jpeg',
  src: `/receipts/${id}`,
  downloadSrc: `/receipts/${id}?download=1`,
});
const pdf: ReceiptViewerItem = {
  id: 'p1',
  contentType: 'application/pdf',
  src: '/receipts/p1',
  downloadSrc: '/receipts/p1?download=1',
};
const operation: ReceiptViewerOperation = {
  label: 'Cahiers et stylos',
  account: 'Espèces',
  signedAmount: -8500,
  author: 'Membre essai',
  date: '7 octobre 2026',
  status: 'À valider',
};

@Component({
  imports: [BoReceiptViewer],
  template: `<button id="thumb" type="button">Vignette</button>
    @if (open()) {
      <bo-receipt-viewer [items]="items()" [operation]="op()" (closed)="open.set(false)" />
    }`,
})
class Host {
  readonly open = signal(false);
  readonly items = signal<ReceiptViewerItem[]>([photo('a')]);
  readonly op = signal<ReceiptViewerOperation | null>(null);
}

/** Moteur PDF factice : 2 pages, comptées au dessin. */
function fakeEngine(pages = 2) {
  const drawn: number[] = [];
  const doc: PdfDocumentLike = {
    numPages: pages,
    getPage: async (n) => ({
      getViewport: ({ scale }) => ({ width: 100 * scale, height: 140 * scale }),
      render: () => {
        drawn.push(n);
        return { promise: Promise.resolve() };
      },
    }),
    destroy: async () => undefined,
  };
  return { drawn, engine: () => async () => ({ open: async () => doc }) };
}

function stubMatchMedia(wide: boolean) {
  vi.stubGlobal(
    'matchMedia',
    (query: string) =>
      ({
        matches: wide,
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  );
}

describe('BoReceiptViewer', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;
  const root = () => fixture.nativeElement as HTMLElement;
  const q = <T extends HTMLElement = HTMLElement>(selector: string) =>
    root().querySelector(selector) as T;
  const wait = async (ms = 0) => {
    await new Promise((r) => setTimeout(r, ms));
    fixture.detectChanges();
    await fixture.whenStable();
  };

  async function show(
    items: ReceiptViewerItem[],
    options: {
      wide?: boolean;
      op?: boolean;
      engine?: ReturnType<typeof fakeEngine>['engine'];
    } = {},
  ) {
    stubMatchMedia(options.wide ?? false);
    TestBed.configureTestingModule({
      providers: options.engine
        ? [{ provide: RECEIPT_PDF_ENGINE, useFactory: options.engine }]
        : [],
    });
    fixture = TestBed.createComponent(Host);
    fixture.componentInstance.items.set(items);
    fixture.componentInstance.op.set(options.op ? operation : null);
    fixture.detectChanges();
    document.body.appendChild(root());
    q('#thumb').focus();
    fixture.componentInstance.open.set(true);
    await wait();
    await wait();
  }

  afterEach(() => {
    root().remove();
    vi.unstubAllGlobals();
    TestBed.resetTestingModule();
  });

  it('s’ouvre en plein écran sur fond sombre avec Fermer et Télécharger (US1-1)', async () => {
    await show([photo('a')]);
    const dialog = q<HTMLDialogElement>('#receipt-viewer');
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(dialog.className).toContain('w-dvw');
    expect(dialog.className).toContain('bg-ink');
    expect(q('#receipt-viewer-close')).toBeTruthy();
    expect(q<HTMLAnchorElement>('#receipt-viewer-download').getAttribute('href')).toBe(
      '/receipts/a?download=1',
    );
    expect(q<HTMLImageElement>('#receipt-viewer-image').getAttribute('src')).toBe('/receipts/a');
    expect(document.activeElement?.id).toBe('receipt-viewer-close');
    await verifyAccessibility(root());
  });

  it('zoome, pivote et revient à la taille d’origine sans quitter le plein écran (US1-2)', async () => {
    await show([photo('a')]);
    const image = () => q<HTMLImageElement>('#receipt-viewer-image');
    q<HTMLButtonElement>('#receipt-viewer-zoom-in').click();
    await wait();
    expect(q('#receipt-viewer-zoom').textContent).toContain('125 %');
    expect(image().getAttribute('style')).toContain('scale(1.25)');
    q<HTMLButtonElement>('#receipt-viewer-rotate').click();
    await wait();
    expect(image().getAttribute('style')).toContain('rotate(90deg)');
    q<HTMLButtonElement>('#receipt-viewer-reset').click();
    await wait();
    expect(image().getAttribute('style')).toContain('rotate(0deg)');
    expect(image().getAttribute('style')).toContain('scale(1)');
    // bornes du zoom : 25 % à 400 %
    for (let i = 0; i < 20; i++) {
      q<HTMLButtonElement>('#receipt-viewer-zoom-in').click();
      fixture.detectChanges();
    }
    expect(q('#receipt-viewer-zoom').textContent).toContain('400 %');
    expect(q<HTMLButtonElement>('#receipt-viewer-zoom-in').disabled).toBe(true);
    expect(q<HTMLDialogElement>('#receipt-viewer').hasAttribute('open')).toBe(true);
  });

  it('« Fermer » ramène à l’écran d’origine et rend le focus à la vignette (US1-4)', async () => {
    await show([photo('a')]);
    q<HTMLButtonElement>('#receipt-viewer-close').click();
    await wait(30);
    await wait(10);
    expect(root().querySelector('#receipt-viewer')).toBeNull();
    expect(document.activeElement?.id).toBe('thumb');
  });

  it('Échap ferme la visionneuse (US1-4)', async () => {
    await show([photo('a')]);
    q<HTMLDialogElement>('#receipt-viewer').dispatchEvent(
      new Event('cancel', { cancelable: true }),
    );
    await wait(30);
    await wait(10);
    expect(root().querySelector('#receipt-viewer')).toBeNull();
  });

  it('le retour arrière du navigateur ferme la visionneuse, pas l’écran (cas limite)', async () => {
    await show([photo('a')]);
    expect(history.state?.receiptViewer).toBe(true);
    history.back();
    await wait(30);
    await wait(10);
    expect(root().querySelector('#receipt-viewer')).toBeNull();
    expect(root().querySelector('#thumb')).toBeTruthy();
  });

  it('un PDF se lit page par page dans la visionneuse, zoom compris (US1-3)', async () => {
    const fake = fakeEngine(2);
    const context = {} as CanvasRenderingContext2D;
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never);
    await show([pdf], { engine: fake.engine });
    await wait(10);
    const pages = root().querySelectorAll('#receipt-viewer-pdf canvas');
    expect(pages).toHaveLength(2);
    expect(pages[1].getAttribute('aria-label')).toBe('Justificatif, page 2 sur 2');
    expect(fake.drawn).toEqual([1, 2]);
    q<HTMLButtonElement>('#receipt-viewer-zoom-in').click();
    await wait(10);
    expect(fake.drawn.length).toBeGreaterThanOrEqual(4);
    expect(root().querySelector('#receipt-viewer-error')).toBeNull();
    expect(q('#receipt-viewer-download')).toBeTruthy();
  });

  it('un PDF illisible propose « Réessayer » et « Télécharger », sans écran blanc (US1-6)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ status: 500 }));
    await show([pdf], {
      engine: () => async () => ({
        open: async () => {
          throw new Error('PDF corrompu');
        },
      }),
    });
    await wait(10);
    expect(q('#receipt-viewer-error').textContent).toContain('Impossible d’afficher');
    expect(q('#receipt-viewer-retry')).toBeTruthy();
    expect(q('#receipt-viewer-download')).toBeTruthy();
    expect(q('#receipt-viewer-close')).toBeTruthy();
  });

  it('une image introuvable propose « Réessayer » et « Fermer » (US1-6)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ status: 404 }));
    await show([photo('a')]);
    q('#receipt-viewer-image').dispatchEvent(new Event('error'));
    await wait(10);
    expect(q('#receipt-viewer-error')).toBeTruthy();
    expect(root().querySelector('#receipt-viewer-image')).toBeNull();
    q<HTMLButtonElement>('#receipt-viewer-retry').click();
    await wait();
    expect(q('#receipt-viewer-image')).toBeTruthy();
  });

  it('session expirée : message de reconnexion et plus rien du justificatif à l’écran (US3-4)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ status: 401 }));
    await show([photo('a')]);
    q('#receipt-viewer-image').dispatchEvent(new Event('error'));
    await wait(10);
    expect(q('#receipt-viewer-session').textContent).toContain('session a expiré');
    expect(root().querySelector('#receipt-viewer-image')).toBeNull();
    expect(root().querySelector('#receipt-viewer-pdf')).toBeNull();
  });

  it('télécharger avec une session expirée affiche la reconnexion (US3-4)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ status: 401 }));
    await show([photo('a')]);
    q<HTMLAnchorElement>('#receipt-viewer-download').click();
    await wait(10);
    expect(q('#receipt-viewer-session').textContent).toContain('session a expiré');
  });

  it('sur ordinateur : fond clair, libellé et montant sous le titre, sans barre de zoom (BO-PC-Justificatif)', async () => {
    await show([photo('a')], { wide: true, op: true });
    expect(q('#receipt-viewer').className).toContain('bg-sand');
    const subtitle = q('#receipt-viewer-operation').textContent!.replace(/\s/g, ' ');
    expect(subtitle).toContain('Cahiers et stylos · −8 500 MRU');
    expect(root().querySelector('#receipt-viewer-zoom-in')).toBeNull();
    q<HTMLButtonElement>('#receipt-viewer-rotate').click();
    await wait();
    expect(q('#receipt-viewer-image').getAttribute('style')).toContain('rotate(90deg)');
    await verifyAccessibility(root());
  });

  it('au téléphone, le plein écran est réservé au fichier (US1-5)', async () => {
    await show([photo('a')], { wide: false, op: true });
    expect(root().querySelector('#receipt-viewer-operation')).toBeNull();
  });

  describe('série de justificatifs', () => {
    const series = [photo('a'), photo('b'), photo('c')];

    it('affiche « 1 sur N » et navigue sans reboucler (US2-1, US2-2)', async () => {
      await show(series);
      expect(q('#receipt-viewer-count').textContent).toContain('1 sur 3');
      expect(q<HTMLButtonElement>('#receipt-viewer-previous').disabled).toBe(true);
      q<HTMLButtonElement>('#receipt-viewer-next').click();
      await wait();
      expect(q('#receipt-viewer-count').textContent).toContain('2 sur 3');
      expect(q<HTMLImageElement>('#receipt-viewer-image').getAttribute('src')).toBe('/receipts/b');
      q<HTMLButtonElement>('#receipt-viewer-next').click();
      await wait();
      expect(q<HTMLButtonElement>('#receipt-viewer-next').disabled).toBe(true);
      expect(q('#receipt-viewer-count').textContent).toContain('3 sur 3');
      q<HTMLButtonElement>('#receipt-viewer-previous').click();
      await wait();
      expect(q('#receipt-viewer-count').textContent).toContain('2 sur 3');
    });

    it('les flèches du clavier naviguent (inversées en RTL) (US2-1)', async () => {
      await show(series);
      const dialog = q<HTMLDialogElement>('#receipt-viewer');
      dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      await wait();
      expect(q('#receipt-viewer-count').textContent).toContain('2 sur 3');
      root().remove();
      TestBed.resetTestingModule();
      document.documentElement.dir = 'rtl';
      await show(series);
      q<HTMLDialogElement>('#receipt-viewer').dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }),
      );
      await wait();
      expect(q('#receipt-viewer-count').textContent).toContain('2 sur 3');
      document.documentElement.dir = '';
    });

    it('zoom et rotation repartent de zéro à chaque justificatif et le compteur est annoncé (US2-4)', async () => {
      await show(series);
      q<HTMLButtonElement>('#receipt-viewer-zoom-in').click();
      q<HTMLButtonElement>('#receipt-viewer-rotate').click();
      await wait();
      q<HTMLButtonElement>('#receipt-viewer-next').click();
      await wait();
      const style = q<HTMLImageElement>('#receipt-viewer-image').getAttribute('style')!;
      expect(style).toContain('scale(1)');
      expect(style).toContain('rotate(0deg)');
      expect(q('[role="status"].sr-only').textContent).toContain('Justificatif 2 sur 3');
    });

    it('un seul justificatif : ni compteur ni navigation (US2-3)', async () => {
      await show([photo('a')]);
      expect(root().querySelector('#receipt-viewer-count')).toBeNull();
      expect(root().querySelector('#receipt-viewer-previous')).toBeNull();
      expect(root().querySelector('#receipt-viewer-next')).toBeNull();
    });
  });

  it('une image zoomée se déplace au clavier : flèches haut/bas, Maj + gauche/droite (WCAG 2.5.7)', async () => {
    await show([photo('a')]);
    const dialog = () => q<HTMLDialogElement>('#receipt-viewer');
    const key = (k: string, shiftKey = false) =>
      dialog().dispatchEvent(new KeyboardEvent('keydown', { key: k, shiftKey, bubbles: true }));
    key('ArrowDown');
    await wait();
    expect(q('#receipt-viewer-image').getAttribute('style')).toContain('translate(0px, 0px)');
    q<HTMLButtonElement>('#receipt-viewer-zoom-in').click();
    await wait();
    key('ArrowDown');
    key('ArrowRight', true);
    await wait();
    expect(q('#receipt-viewer-image').getAttribute('style')).toContain('translate(-48px, -48px)');
  });

  it('le redimensionnement conserve le zoom courant (cas limite)', async () => {
    await show([photo('a')], { wide: false, op: true });
    q<HTMLButtonElement>('#receipt-viewer-zoom-in').click();
    await wait();
    window.dispatchEvent(new Event('resize'));
    await wait();
    expect(q('#receipt-viewer-zoom').textContent).toContain('125 %');
  });
});
