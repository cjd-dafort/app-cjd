import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { UndoToast } from '../../shared/undo-toast';
import { verifyAccessibility } from '../../testing/axe';
import { TransactionDetail as Detail } from './cash.models';
import { CashService } from './cash.service';
import { TransactionDetail } from './transaction-detail';
import { detail, wait, overview } from './cash.testing';

function stubMatchMedia(matches: boolean): void {
  vi.stubGlobal('matchMedia', () => ({
    matches,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

describe('TransactionDetail (détail et validation)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<TransactionDetail>;

  async function open(transaction: Detail = detail(), wide = false) {
    stubMatchMedia(wide);
    await TestBed.configureTestingModule({
      imports: [TransactionDetail],
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(TransactionDetail);
    fixture.componentRef.setInput('id', transaction.id);
    fixture.detectChanges();
    await wait(fixture);
    http.expectOne(`/api/admin/cashbook/transactions/${transaction.id}`).flush(transaction);
    await wait(fixture);
    answerOverview();
    await wait(fixture);
  }

  /** Soldes et seuil lus pour une dépense en attente (SPEC 013.8). */
  function answerOverview(): void {
    http
      .match('/api/admin/cashbook/accounts')
      .filter((r) => !r.cancelled)
      .forEach((r) => r.flush(overview()));
  }

  const root = () => fixture.nativeElement as HTMLElement;
  const q = <T extends HTMLElement>(selector: string) => root().querySelector<T>(selector)!;

  /** Champ « Subvention / Action » (SPEC 015) : ses deux lectures reçoivent une réponse vide. */
  function answerAllocations(): void {
    http
      .match((r) => r.url.startsWith('/api/admin/allocations'))
      .forEach((r) =>
        r.flush(
          r.request.url.endsWith('/options')
            ? { grants: [], actions: [], partners: [] }
            : {
                transactionId: r.request.url.split('/').pop(),
                grantId: null,
                actionId: null,
                version: null,
                history: [],
              },
        ),
      );
  }

  afterEach(() => {
    answerAllocations();
    answerOverview();
    http.verify();
    vi.unstubAllGlobals();
  });

  it('montre montant, lignes de détail, justificatif et historique (US4-1)', async () => {
    await open();
    expect(q('#detail-title').textContent).toContain('Dépense à valider');
    expect(root().textContent).toContain('À valider');
    expect(root().textContent).toContain('Librairie [essai]');
    expect(root().textContent).toContain('2026-2027');
    expect(root().textContent).toContain('Espèces');
    const image = q<HTMLImageElement>('#receipt-zoom img');
    expect(image.getAttribute('src')).toBe('/api/admin/cashbook/receipts/r1');
    q<HTMLButtonElement>('#receipt-zoom').click();
    await wait(fixture);
    // SPEC 013.2 : la vignette ouvre la visionneuse plein écran (plus d'agrandissement en place)
    expect(q('#receipt-viewer')).toBeTruthy();
    expect(q<HTMLImageElement>('#receipt-viewer-image').getAttribute('src')).toBe(
      '/api/admin/cashbook/receipts/r1',
    );
    expect(q<HTMLAnchorElement>('#receipt-viewer-download').getAttribute('href')).toBe(
      '/api/admin/cashbook/receipts/r1?download=1',
    );
    expect(root().textContent).toContain('Saisie');
  });

  it('valider : la dépense passe « Validée par … » (US4-2)', async () => {
    await open();
    q<HTMLButtonElement>('#transaction-validate').click();
    await wait(fixture);
    const call = http.expectOne('/api/admin/cashbook/transactions/t1/validate');
    expect(call.request.body).toEqual({ version: 0, confirmedWarnings: [] });
    call.flush(
      detail({
        status: 'VALIDATED',
        decidedBy: 'Admin essai',
        decidedAt: '2026-10-07T11:02:00Z',
        canDecide: false,
      }),
    );
    await wait(fixture);
    expect(root().textContent).toContain('Validée par Admin essai');
    expect(root().querySelector('#transaction-validate')).toBeNull();
  });

  it('refuser nomme la dépense et la conséquence ; Échap ferme un élément à la fois (SPEC 011.3)', async () => {
    await open();
    const press = async (selector: string) => {
      q(selector).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await wait(fixture);
    };
    q<HTMLButtonElement>('#transaction-reject').click();
    await wait(fixture);
    expect(q('#reject-title').textContent).toContain('Refuser cette dépense ?');
    expect(q('#reject-consequence').textContent).toContain('ne comptera');
    expect(q('#decision-confirm').textContent!.trim()).toBe('Confirmer le refus');
    expect(q('#decision-confirm').getAttribute('aria-describedby')).toBe('reject-reason-missing');
    expect(q('#reject-reason-missing').textContent).toBe('Motif manquant');
    // FR-009 : le focus est sur un élément qui ne refuse rien.
    expect(document.activeElement).not.toBe(q('#decision-confirm'));
    const reason = q<HTMLTextAreaElement>('#decision-reason');
    reason.value = 'Pièce illisible';
    reason.dispatchEvent(new Event('input'));
    await wait(fixture);
    expect(root().querySelector('#reject-reason-missing')).toBeNull();

    fixture.componentInstance.requestLeave(() => undefined);
    await wait(fixture);
    await press('#unsaved-warning');
    expect(root().querySelector('#unsaved-warning')).toBeNull();
    expect(q<HTMLTextAreaElement>('#decision-reason').value).toBe('Pièce illisible');
  });

  it('un motif commencé survit à une relecture de la même opération (SPEC 011.3, US1)', async () => {
    await open();
    q<HTMLButtonElement>('#transaction-reject').click();
    await wait(fixture);
    const reason = q<HTMLTextAreaElement>('#decision-reason');
    reason.value = 'Pièce illisible';
    reason.dispatchEvent(new Event('input'));
    // Annulation d'une autre validation, puis validation groupée dans la liste.
    TestBed.inject(CashService).undone.update((n) => n + 1);
    await wait(fixture);
    http.expectOne('/api/admin/cashbook/transactions/t1').flush(detail());
    fixture.componentRef.setInput('refresh', 1);
    await wait(fixture);
    http.expectOne('/api/admin/cashbook/transactions/t1').flush(detail());
    await wait(fixture);
    expect(q<HTMLTextAreaElement>('#decision-reason').value).toBe('Pièce illisible');
  });

  it('refuser exige un motif (US4-3)', async () => {
    await open();
    q<HTMLButtonElement>('#transaction-reject').click();
    await wait(fixture);
    q<HTMLButtonElement>('#decision-confirm').click();
    await wait(fixture);
    expect(q('#decision-reason-error').textContent).toContain('Indiquez le motif du refus');
    const area = q<HTMLTextAreaElement>('#decision-reason');
    area.value = 'Le reçu ne mentionne pas la quantité.';
    area.dispatchEvent(new Event('input'));
    q<HTMLButtonElement>('#decision-confirm').click();
    await wait(fixture);
    const call = http.expectOne('/api/admin/cashbook/transactions/t1/reject');
    expect(call.request.body.reason).toBe('Le reçu ne mentionne pas la quantité.');
    call.flush(
      detail({
        status: 'REJECTED',
        rejectReason: 'Le reçu ne mentionne pas la quantité.',
        canDecide: false,
      }),
    );
    await wait(fixture);
    expect(root().textContent).toContain('« Le reçu ne mentionne pas la quantité. »');
  });

  it('déjà traitée ailleurs : message et état rechargé', async () => {
    await open();
    q<HTMLButtonElement>('#transaction-validate').click();
    await wait(fixture);
    http
      .expectOne('/api/admin/cashbook/transactions/t1/validate')
      .flush({ detail: 'Déjà traitée' }, { status: 409, statusText: 'Conflict' });
    await wait(fixture);
    http
      .expectOne('/api/admin/cashbook/transactions/t1')
      .flush(detail({ status: 'VALIDATED', canDecide: false }));
    await wait(fixture);
    expect(root().textContent).toContain('Déjà traitée');
  });

  it('l’auteur ne voit pas les boutons de décision, mais le rappel de la règle', async () => {
    await open(detail({ canDecide: false }));
    expect(root().querySelector('#transaction-validate')).toBeNull();
    expect(root().textContent).toContain('ne peut pas être validée par la personne qui l’a saisie');
  });

  it('annuler une opération validée : motif, puis lien vers la contre-passation (US7)', async () => {
    await open(
      detail({
        type: 'INCOME',
        status: 'VALIDATED',
        signedAmount: 2000,
        canDecide: false,
        canCancel: true,
      }),
    );
    q<HTMLButtonElement>('#transaction-cancel').click();
    await wait(fixture);
    const area = q<HTMLTextAreaElement>('#decision-reason');
    area.value = 'Doublon';
    area.dispatchEvent(new Event('input'));
    q<HTMLButtonElement>('#decision-confirm').click();
    await wait(fixture);
    http.expectOne('/api/admin/cashbook/transactions/t1/cancel').flush(
      detail({
        type: 'INCOME',
        status: 'CANCELLED',
        cancelReason: 'Doublon',
        cancelledBy: 'Admin essai',
        reversedById: 't2',
        reversalLabel: 'Annulation — Cahiers et stylos (essai)',
        canDecide: false,
      }),
    );
    await wait(fixture);
    expect(root().textContent).toContain('Motif : « Doublon »');
    expect(q<HTMLAnchorElement>('#reversal-link').getAttribute('href')).toBe('/cash/t2');
    expect(q('#cancel-note').textContent).toContain('« Annulation — Cahiers et stylos (essai) »');
    expect(q('article ui-amount').classList).toContain('line-through');
    expect(q('#decision-status').textContent).toContain('Annulée');
    expect(root().querySelector('#transaction-cancel')).toBeNull();
  });

  const recorded = (partial: Partial<Detail> = {}) =>
    detail({
      status: 'VALIDATED',
      canDecide: false,
      canCancel: true,
      payee: null,
      history: [
        { action: 'cash.transaction.created', by: 'Membre essai', at: '2026-10-07T09:12:00Z' },
        {
          action: 'cash.transaction.updated',
          by: 'Membre essai',
          at: '2026-10-07T09:31:00Z',
          changes: [
            { field: 'AMOUNT', from: '1200', to: '8500' },
            { field: 'CATEGORY', from: 'Autre', to: 'Transport' },
          ],
        },
      ],
      ...partial,
    });

  it('013.1 US1-1 : montant, statut, lignes, numéro, justificatif et changements', async () => {
    await open(recorded());
    const text = root().textContent!.replace(/\s+/g, ' ');
    expect(q('#detail-title').textContent).toContain('Opération');
    for (const expected of [
      'Cahiers et stylos',
      'Enregistrée',
      'Espèces',
      'Autre',
      'Membre essai',
    ]) {
      expect(text).toContain(expected);
    }
    expect(q('#operation-number').textContent).toContain('OP-2026-0007');
    expect(text).toMatch(/Payé à\s*—/);
    expect(q('#receipt-zoom').textContent).toContain('Photo · 117 ko');
    expect(text).toContain('créée par \u2068Membre essai\u2069 (montant 1 200)');
    expect(text).toContain(
      'catégorie « \u2068Autre\u2069 » → « \u2068Transport\u2069 », par \u2068Membre essai\u2069',
    );
  });

  it('013.1 : montant à la création omis après une modification sans détail (avant migration)', async () => {
    const history = recorded().history;
    await open(
      recorded({
        history: [
          history[0],
          { action: 'cash.transaction.updated', by: 'Membre essai', at: '2026-10-07T09:20:00Z' },
          history[1],
        ],
      }),
    );
    const lines = [...root().querySelectorAll('#history-heading + ol li')].map((li) =>
      li.textContent!.trim(),
    );
    expect(lines[0]).toContain('créée par \u2068Membre essai\u2069');
    expect(lines[0]).not.toContain('montant');
    expect(lines[1]).toContain('modifiée par');
  });

  it('013.1 US1-2 : « Modifier » mène au formulaire, seulement si l’API l’autorise', async () => {
    await open(recorded({ status: 'REJECTED', canEdit: true, canCancel: false }));
    expect(q<HTMLAnchorElement>('#transaction-edit').getAttribute('href')).toBe('/cash/t1/edit');
    TestBed.resetTestingModule();
    await open(recorded({ status: 'REJECTED', canEdit: false, canCancel: false }));
    expect(root().querySelector('#transaction-edit')).toBeNull();
  });

  it('013.1 US1-3 : sur ordinateur, la confirmation remplace le justificatif, annonce la contre-opération et exige un motif', async () => {
    await open(recorded(), true);
    expect(q('#detail-title').textContent).toContain('Opération OP-2026-0007');
    expect(q('#transaction-cancel').closest('header')).toBeTruthy();
    expect(root().querySelector('#cancel-panel')).toBeNull();
    q<HTMLButtonElement>('#transaction-cancel').click();
    await wait(fixture);
    expect(q('#cancel-panel').textContent).toContain('sur \u2068Espèces\u2069');
    expect(root().querySelector('#receipt-heading')).toBeNull();
    expect(q('#decision-confirm').getAttribute('aria-disabled')).toBe('true');
    q<HTMLButtonElement>('#decision-confirm').click();
    await wait(fixture);
    expect(q('#decision-reason-error').textContent).toContain('Indiquez le motif de l’annulation');
    q<HTMLButtonElement>('#decision-back').click();
    await wait(fixture);
    expect(root().querySelector('#cancel-panel')).toBeNull();
    await verifyAccessibility(root());
  });

  it('013.8 : sur ordinateur, motif choisi dans la liste, précision facultative, « Annuler »', async () => {
    await open(detail({ canDecide: true }), true);
    expect(root().textContent).toContain('Mise en attente : montant au-dessus du seuil');
    q<HTMLButtonElement>('#transaction-reject').click();
    await wait(fixture);
    expect(q('#decision-confirm').textContent!.trim()).toBe('Refuser la dépense');
    const note = q<HTMLTextAreaElement>('#decision-reason');
    note.value = 'total différent';
    note.dispatchEvent(new Event('input'));
    q<HTMLButtonElement>('#decision-confirm').click();
    await wait(fixture);
    const call = http.expectOne('/api/admin/cashbook/transactions/t1/reject');
    expect(call.request.body).toEqual({
      version: 0,
      reason: 'Justificatif illisible ou absent — total différent',
    });
    call.flush(detail({ status: 'REJECTED', canDecide: false, version: 1 }));
    await wait(fixture);
    expect(TestBed.inject(UndoToast).message()).toBe(
      'Dépense refusée : justificatif illisible ou absent — total différent',
    );
  });

  it('opération introuvable', async () => {
    await TestBed.configureTestingModule({
      imports: [TransactionDetail],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(TransactionDetail);
    fixture.componentRef.setInput('id', 'nope');
    fixture.detectChanges();
    await wait(fixture);
    http
      .expectOne('/api/admin/cashbook/transactions/nope')
      .flush({}, { status: 404, statusText: 'Not Found' });
    await wait(fixture);
    expect(q('#transaction-missing')).toBeTruthy();
  });

  it('sur ordinateur : décision dans l’en-tête, justificatif à droite avec « Ouvrir en grand » (FR-017)', async () => {
    await open(detail({ canDecide: true }), true);
    expect(root().querySelector('#detail-back')).toBeNull();
    const nav = q('nav[aria-label="Fil d’Ariane"]');
    expect(nav.textContent).toContain('Caisse');
    expect(nav.textContent).toContain('À valider');
    const validate = q<HTMLButtonElement>('#transaction-validate');
    expect(validate.closest('header')).toBeTruthy();
    expect(validate.textContent).toContain('Valider la dépense');
    expect(q('#transaction-reject').closest('header')).toBeTruthy();
    // « Ouvrir en grand » ouvre la visionneuse avec l'opération liée à côté du fichier (FR-006)
    q<HTMLButtonElement>('#receipt-full').click();
    await wait(fixture);
    expect(q('#receipt-viewer')).toBeTruthy();
    expect(q('#receipt-viewer-operation').textContent).toContain('Cahiers et stylos');
    expect(q('#receipt-viewer-operation').textContent).toContain('Cahiers et stylos');
    q<HTMLButtonElement>('#receipt-viewer-close').click();
    await new Promise((r) => setTimeout(r, 20));
    await wait(fixture);
    expect(root().querySelector('#receipt-viewer')).toBeNull();
    // Une seule paire de boutons : pas de barre fixée en bas sur ordinateur.
    expect(root().querySelectorAll('#transaction-validate')).toHaveLength(1);
    q<HTMLButtonElement>('#transaction-reject').click();
    await wait(fixture);
    expect(q('#decision-reason')).toBeTruthy();
    expect(root().querySelector('#transaction-validate')).toBeNull();
  });

  it('« Refuser » du panneau ouvre directement le motif (?decision=reject)', async () => {
    stubMatchMedia(true);
    await TestBed.configureTestingModule({
      imports: [TransactionDetail],
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(TransactionDetail);
    fixture.componentRef.setInput('id', 't1');
    fixture.componentRef.setInput('decision', 'reject');
    fixture.detectChanges();
    await wait(fixture);
    http.expectOne('/api/admin/cashbook/transactions/t1').flush(detail({ canDecide: true }));
    await wait(fixture);
    await new Promise((resolve) => setTimeout(resolve));
    await wait(fixture);
    expect(q('#decision-reason')).toBeTruthy();
    expect(root().querySelector('#transaction-validate')).toBeNull();
  });

  describe('en fiche, à droite de la liste (SPEC 011.2)', () => {
    async function panel(transaction: Detail) {
      await open(transaction, true);
      fixture.componentRef.setInput('panel', true);
      await wait(fixture);
    }

    it('mêmes informations que la page entière, sans son en-tête, avec un lien vers elle (FR-011)', async () => {
      await panel(detail());
      const text = root().textContent!;
      for (const part of ['07/10/2026', 'Espèces', 'Autre', 'Librairie [essai]', 'Membre essai']) {
        expect(text, part).toContain(part);
      }
      expect(text).toContain('Historique');
      expect(root().querySelector('#detail-title')).toBeNull();
      // BO-PC-Caisse : le justificatif s'affiche dans la fiche, à la place des détails.
      q<HTMLButtonElement>('#receipt-show').click();
      await wait(fixture);
      expect(q('#receipt-inline').getAttribute('src')).toBe('/api/admin/cashbook/receipts/r1');
      q<HTMLButtonElement>('#receipt-rotate').click();
      await wait(fixture);
      expect(q('#receipt-inline').style.transform).toContain('rotate(90deg)');
      q<HTMLButtonElement>('#receipt-back').click();
      await wait(fixture);
      expect(root().querySelector('#receipt-inline')).toBeNull();
      // Qui peut décider n'a que « Refuser » et « Valider » au pied.
      expect(root().querySelector('#detail-page')).toBeNull();
    });

    it('refus : la confirmation remplace la fiche, puis l’avertissement remplace ses boutons', async () => {
      await panel(detail({ canDecide: true }));
      q<HTMLButtonElement>('#transaction-reject').click();
      await wait(fixture);
      expect(root().querySelector('article')).toBeNull();
      expect(q('footer').textContent).toContain('Retour');
      expect(q('footer #decision-confirm').textContent).toContain('Refuser la dépense');

      const reason = q<HTMLTextAreaElement>('#decision-reason');
      reason.value = 'Pièce illisible';
      reason.dispatchEvent(new Event('input'));
      fixture.componentInstance.requestLeave(() => undefined);
      await wait(fixture);

      expect(q('footer#unsaved-warning').getAttribute('role')).toBe('alert');
      expect(root().querySelector('#decision-confirm')).toBeNull();
      expect(q<HTMLTextAreaElement>('#decision-reason').value).toBe('Pièce illisible');
    });

    it('Échap depuis le pied quitte le refus sans fermer la fiche (US4-1)', async () => {
      await panel(detail({ canDecide: true }));
      q<HTMLButtonElement>('#transaction-reject').click();
      await wait(fixture);
      const above = vi.fn();
      root().addEventListener('keydown', above);

      q('#decision-confirm').dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      );
      await wait(fixture);

      expect(root().querySelector('#decision-reason')).toBeNull();
      expect(above).not.toHaveBeenCalled();
    });

    it('« Refuser » et « Valider » en or, une seule fois ; Échap quitte le motif sans fermer la fiche', async () => {
      await panel(detail());
      expect(root().querySelectorAll('#transaction-validate')).toHaveLength(1);
      expect(root().querySelector('#transaction-validate')!.classList).toContain('bg-gold');
      root().querySelector<HTMLButtonElement>('#transaction-reject')!.click();
      await wait(fixture);
      const above = vi.fn();
      root().addEventListener('keydown', above);
      root()
        .querySelector('#decision-reason')!
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await wait(fixture);
      expect(root().querySelector('#decision-reason')).toBeNull();
      expect(above).not.toHaveBeenCalled();
    });

    it('validation : message avec « Annuler », sans doublon dans la liste (SPEC 011.3)', async () => {
      await panel(detail());
      const toast = TestBed.inject(UndoToast);
      root().querySelector<HTMLButtonElement>('#transaction-validate')!.click();
      await wait(fixture);
      http
        .expectOne('/api/admin/cashbook/transactions/t1/validate')
        .flush(detail({ status: 'VALIDATED', canDecide: false }));
      await wait(fixture);
      expect(toast.message()).toBe('Dépense validée.');
      expect(toast.undoable()).toBe(true);
      expect(root().querySelector('[role=status]')!.textContent!.trim()).toBe('');
    });

    it('actions selon les droits : modifier, annuler, ou seulement fermer', async () => {
      await panel(detail({ canDecide: false, canEdit: true }));
      expect(q('footer').textContent).toContain('Modifier ou annuler');
      TestBed.resetTestingModule();
      await panel(detail({ status: 'VALIDATED', canDecide: false, canCancel: true }));
      expect(root().querySelector('#detail-page')!.getAttribute('href')).toBe('/cash/t1');
      TestBed.resetTestingModule();
      await panel(detail({ status: 'VALIDATED', canDecide: false }));
      expect(root().querySelector('footer')!.textContent!.replace(/\s+/g, ' ').trim()).toBe(
        'Fermer Ouvrir la page entière',
      );
    });

    it('jamais les boutons d’une opération pendant le chargement d’une autre', async () => {
      await panel(detail());
      fixture.componentRef.setInput('id', 't2');
      await wait(fixture);
      expect(root().querySelector('#transaction-validate')).toBeNull();
      http.expectOne('/api/admin/cashbook/transactions/t2').flush(detail({ id: 't2' }));
      await wait(fixture);
      expect(root().querySelector('#transaction-validate')).toBeTruthy();
    });

    it('est accessible (axe)', async () => {
      await panel(detail());
      // Le titre de la fiche est porté par la liste.
      root().insertAdjacentHTML('afterbegin', '<h2 id="list-detail-title">Essai</h2>');
      await verifyAccessibility(root());
    });
  });

  it('est accessible (axe), au téléphone et sur ordinateur', async () => {
    await open();
    await verifyAccessibility(root());
    TestBed.resetTestingModule();
    await open(detail({ canDecide: true }), true);
    await verifyAccessibility(root());
  });

  it('écrit « Anonyme » pour un don anonyme', async () => {
    await open(detail({ type: 'INCOME', status: 'VALIDATED', payee: null, donorAnonymous: true }));
    answerAllocations();
    expect(root().textContent).toContain('Anonyme');
  });
});

describe('TransactionDetail (choix du donateur, 013.4)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('indique « Anonyme », ou le nom avec l’accord de le citer', async () => {
    stubMatchMedia(false);
    await TestBed.configureTestingModule({
      imports: [TransactionDetail],
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(TransactionDetail);
    fixture.componentRef.setInput('id', 't5');
    fixture.detectChanges();
    await wait(fixture);
    http.expectOne('/api/admin/cashbook/transactions/t5').flush(
      detail({
        id: 't5',
        type: 'INCOME',
        status: 'VALIDATED',
        payee: 'Donateur (essai)',
        donorNamePublic: true,
      }),
    );
    await wait(fixture);
    const text = (fixture.nativeElement as HTMLElement).textContent!;
    expect(text).toContain('Donateur (essai)');
    expect(text).toContain('Peut être cité dans le bilan public');
  });
});
