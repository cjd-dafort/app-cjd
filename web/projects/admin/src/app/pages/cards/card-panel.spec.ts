import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SessionService } from '../../auth/session.service';
import { vi } from 'vitest';
import { verifyAccessibility } from '../../testing/axe';
import { UndoToast } from '../../shared/undo-toast';
import { wait } from '../cash/cash.testing';
import { CardPanel } from './card-panel';
import { MemberCard } from './cards.models';
import { card, memberCard } from './cards.testing';

@Component({
  imports: [CardPanel],
  template: `<bo-card-panel [memberId]="id()" />`,
})
class Host {
  readonly id = signal('m1');
}

describe('CardPanel (carte d’un membre)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<Host>;

  async function open(view: MemberCard) {
    await TestBed.configureTestingModule({
      imports: [Host],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await wait(fixture);
    http.expectOne('/api/admin/members/m1/card').flush(view);
    await wait(fixture);
  }

  const root = () => fixture.nativeElement as HTMLElement;
  const text = () => root().textContent!.replace(/\s+/g, ' ');
  const toast = () => TestBed.inject(UndoToast);

  async function click(selector: string) {
    root().querySelector<HTMLElement>(selector)!.click();
    await wait(fixture);
  }

  function asAdmin() {
    TestBed.configureTestingModule({});
    TestBed.overrideProvider(SessionService, {
      useValue: { isAdmin: signal(true), user: signal(null) },
    });
  }

  function onDesktop() {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
    }));
  }

  const active = () =>
    memberCard({
      activeCard: card({
        verificationCode: 'K7QF-3M9P-X2TA',
        verificationUrl: 'https://x/v/K7QF3M9PX2TA',
      }),
      qr: { size: 29, path: 'M4 4h1v1h-1z' },
    });

  const revoked = (eligible = true) =>
    memberCard({
      eligibility: {
        ...memberCard().eligibility,
        eligible,
        dueStatus: eligible ? 'UP_TO_DATE' : 'LATE',
        reason: eligible ? null : 'Cotisation d’octobre due : 500 MRU',
      },
      history: [
        card({
          status: 'REVOKED',
          revocationReason: 'LOST',
          revocationNote: 'Sac volé',
          revokedByName: 'Salou Camara',
          revokedAt: '2026-10-05T10:00:00Z',
          verificationCode: 'K7QF-3M9P-X2TA',
        }),
      ],
    });

  afterEach(() => {
    http.verify();
    toast().close();
    vi.unstubAllGlobals();
  });

  it('à générer : « QR à venir », validité, génération puis « Annuler » (US3-4, 6, 7)', async () => {
    await open(memberCard());
    expect(text()).toContain('QR à venir');
    expect(text()).toContain('Valable jusqu’au31 août 2027');
    expect(text()).toContain('les initiales AM seront imprimées');
    await click('#card-generate');
    http.expectOne('/api/admin/members/m1/cards').flush(card());
    await wait(fixture);
    http.expectOne('/api/admin/members/m1/card').flush(active());
    await wait(fixture);
    expect(toast().message()).toBe('Carte générée pour Aminetou Mint Ahmed');
    expect(toast().undoable()).toBe(true);
    toast().runUndo();
    const undo = http.expectOne('/api/admin/cards/c1');
    expect(undo.request.method).toBe('DELETE');
    undo.flush(null);
    await wait(fixture);
    http.expectOne('/api/admin/members/m1/card').flush(memberCard());
    await wait(fixture);
    expect(root().querySelector('#card-generate')).not.toBeNull();
  });

  it('active au téléphone : la carte se retourne au toucher (US3-2, 3)', async () => {
    await open(active());
    expect(text()).toContain('Carte active');
    expect(text()).toContain('Émise le 2 octobre 2026 · valable jusqu’au 31 août 2027');
    expect(text()).toContain('Touchez la carte pour voir le verso');
    await click('#card-flip');
    expect(text()).toContain('Vérifier cette carte');
    expect(text()).toContain('Touchez la carte pour revenir au recto');
    await verifyAccessibility(root());
  }, 20_000);

  it('active sur ordinateur : onglets, informations et boutons (US3-1)', async () => {
    onDesktop();
    await open(active());
    expect(root().querySelector('#card-face-verso')).not.toBeNull();
    expect(text()).toContain('Émise le2 oct. 2026');
    expect(root().querySelector('#card-flip')).toBeNull();
    for (const id of ['#card-pdf', '#card-png', '#card-whatsapp', '#card-reissue']) {
      expect(root().querySelector(id)).not.toBeNull();
    }
    await verifyAccessibility(root());
  }, 20_000);

  it('bloquée : ce qui est dû et l’encaissement du membre (US3-5)', async () => {
    await open(
      memberCard({
        eligibility: {
          ...memberCard().eligibility,
          eligible: false,
          dueStatus: 'LATE',
          reason: 'Cotisations dues depuis septembre : 1 000 MRU',
          dueSummary: 'En retard · doit sept. et oct.',
        },
      }),
    );
    expect(root().querySelector('bo-card-state')!.textContent).toContain('Bloquée');
    expect(text()).toContain('En retard · doit sept. et oct.');
    expect(text()).toContain('Carte bloquée : la cotisation n’est pas à jour.');
    expect(root().querySelector('a[href="/dues/pay?member=m1&year=2026"]')!.textContent).toContain(
      'Encaisser la cotisation',
    );
    expect(root().querySelector('#card-generate')).toBeNull();
    await verifyAccessibility(root());
  }, 20_000);

  it('révoquée : code, motif, précision, auteur, puis « Réémettre la carte » (US1-6, US2-3)', async () => {
    await open(revoked());
    for (const part of ['K7QF-3M9P-X2TA', 'Carte perdue ou volée', 'Sac volé', 'Salou Camara']) {
      expect(text()).toContain(part);
    }
    await click('#card-renew');
    await click('#card-confirm');
    http.expectOne('/api/admin/members/m1/cards').flush(card({ id: 'c2' }));
    await wait(fixture);
    http.expectOne('/api/admin/members/m1/card').flush(active());
    await wait(fixture);
    expect(toast().message()).toBe('Nouvelle carte émise pour Aminetou Mint Ahmed');
    expect(toast().undoable()).toBe(false);
  });

  it('révoquée sans droit à une carte : réémission désactivée avec la raison (US2-4)', async () => {
    await open(revoked(false));
    expect(root().querySelector<HTMLButtonElement>('#card-renew')!.disabled).toBe(true);
    expect(text()).toContain('Cotisation d’octobre due : 500 MRU');
  });

  it('carte active : téléchargement du PDF', async () => {
    await open(
      memberCard({
        activeCard: card({ verificationCode: 'K7QF-3M9P-X2TA' }),
        qr: { size: 29, path: 'M4 4h1v1h-1z' },
      }),
    );
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    (root().querySelector('#card-pdf') as HTMLButtonElement).click();
    await wait(fixture);
    const get = http.expectOne('/api/admin/cards/c1/card.pdf');
    expect(get.request.responseType).toBe('blob');
    get.flush(new Blob(['%PDF']));
    await wait(fixture);
    expect(create).toHaveBeenCalled();
    expect(toast().message()).toBe('Carte PDF prête');
    await verifyAccessibility(root());
  }, 20_000);

  it('Envoyer sur WhatsApp (ordinateur) : message arabe choisi, image téléchargée, wa.me vers le membre', async () => {
    await open(
      memberCard({
        activeCard: card({ id: 'c1', memberNumber: 'CJD-0003', verificationUrl: 'https://x/v/K' }),
        qr: { size: 29, path: 'M4 4h1v1h-1z' },
      }),
    );
    const popup = { opener: {}, location: { href: '' }, close: vi.fn() };
    const windowOpen = vi.spyOn(window, 'open').mockReturnValue(popup as unknown as Window);
    const createUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    root().querySelector<HTMLElement>('#card-share-ar')!.click();
    await wait(fixture);
    (root().querySelector('#card-whatsapp') as HTMLButtonElement).click();
    await wait(fixture);
    expect(windowOpen).toHaveBeenCalledWith('', '_blank');
    expect(popup.opener).toBeNull();
    http.expectOne('/api/admin/cards/c1/share-message?language=ar').flush({
      text: 'مرحبا https://x/v/K',
      verificationUrl: 'https://x/v/K',
      phone: '22236000000',
    });
    http.expectOne('/api/admin/cards/c1/card.png').flush(new Blob(['png'], { type: 'image/png' }));
    await wait(fixture);
    expect(createUrl).toHaveBeenCalled();
    expect(popup.location.href).toBe(
      `https://wa.me/22236000000?text=${encodeURIComponent('مرحبا https://x/v/K')}`,
    );
    expect(toast().message()).toBe('Carte prête dans WhatsApp : à vous de l’envoyer');
    await verifyAccessibility(root());
    vi.restoreAllMocks();
  });

  it('Réémettre (trésorier) : confirmation puis nouvelle carte, sans « Révoquer » (US1-5, US2-1, 2)', async () => {
    await open(active());
    expect(root().querySelector('#card-revoke')).toBeNull();
    await click('#card-reissue');
    expect(text()).toContain('L’ancienne affichera « Carte remplacée »');
    await click('#card-confirm');
    http.expectOne('/api/admin/cards/c1/reissue').flush(card({ id: 'c2' }));
    await wait(fixture);
    http.expectOne('/api/admin/members/m1/card').flush(active());
    await wait(fixture);
    expect(toast().message()).toBe('Nouvelle carte émise pour Aminetou Mint Ahmed');
    expect(toast().undoable()).toBe(false);
  });

  it('Révoquer au téléphone : feuille, motif et précision (US1-2, 3)', async () => {
    asAdmin();
    await open(active());
    await click('#card-revoke');
    expect(text()).toContain('Révoquer la carte ?');
    await click('#card-reason-LEFT_CLUB');
    const note = root().querySelector<HTMLTextAreaElement>('#card-revoke-note')!;
    note.value = 'Parti à Nouadhibou';
    note.dispatchEvent(new Event('input'));
    await verifyAccessibility(root());
    await click('#card-confirm');
    const post = http.expectOne('/api/admin/cards/c1/revoke');
    expect(post.request.body).toEqual({ reason: 'LEFT_CLUB', note: 'Parti à Nouadhibou' });
    post.flush(card({ status: 'REVOKED' }));
    await wait(fixture);
    http.expectOne('/api/admin/members/m1/card').flush(revoked());
    await wait(fixture);
    expect(toast().message()).toBe('Carte révoquée, action inscrite au journal');
    expect(toast().undoable()).toBe(false);
  }, 20_000);

  it('Révoquer sur ordinateur : confirmation dans la fiche, Échap n’envoie rien (US1-1, 4)', async () => {
    onDesktop();
    asAdmin();
    await open(active());
    await click('#card-revoke');
    expect(text()).toContain('Révoquer la carte de Aminetou Mint Ahmed ?');
    expect(text()).toContain('réservée aux administrateurs');
    expect(root().querySelector('#card-revoke-reason')).not.toBeNull();
    await verifyAccessibility(root());
    root()
      .querySelector('#card-confirm')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await wait(fixture);
    expect(root().querySelector('#card-confirm')).toBeNull();
  }, 20_000);

  it('réémission refusée au téléphone : l’erreur est lisible dans la feuille', async () => {
    await open(active());
    await click('#card-reissue');
    await click('#card-confirm');
    http
      .expectOne('/api/admin/cards/c1/reissue')
      .flush({ detail: 'Refus du serveur' }, { status: 422, statusText: 'Unprocessable' });
    await wait(fixture);
    expect(root().querySelector('#card-dialog [role="alert"]')!.textContent).toContain(
      'Refus du serveur',
    );
  });

  it('carte changée entre-temps (409) : la vue se recharge et le message reste', async () => {
    await open(active());
    await click('#card-reissue');
    await click('#card-confirm');
    http
      .expectOne('/api/admin/cards/c1/reissue')
      .flush({ detail: 'Carte déjà remplacée' }, { status: 409, statusText: 'Conflict' });
    await wait(fixture);
    http.expectOne('/api/admin/members/m1/card').flush(revoked());
    await wait(fixture);
    expect(text()).toContain('Carte déjà remplacée');
    expect(root().querySelector('#card-renew')).not.toBeNull();
  });

  it('carte active : image PNG prête (US4-1)', async () => {
    await open(active());
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    await click('#card-png');
    http.expectOne('/api/admin/cards/c1/card.png').flush(new Blob(['png']));
    await wait(fixture);
    expect(toast().message()).toContain('prête');
    vi.restoreAllMocks();
  });

  it('révoquée au téléphone : QR et code sur l’aperçu, motif dans la phrase (planche)', async () => {
    const view = revoked();
    await open({ ...view, qr: { size: 29, path: 'M4 4h1v1h-1z' } });
    expect(text()).toContain('Carte perdue ou volée · révoquée le');
    expect(text()).not.toContain('QR à venir');
    expect(root().querySelector('#card-photo-remove')).toBeNull();
  });

  it('active sur ordinateur : « Réémettre » et « Révoquer » sont dans le pied de la fiche', async () => {
    onDesktop();
    asAdmin();
    await open(active());
    const footer = root().querySelector('[data-card-footer]')!;
    expect(footer.querySelector('#card-reissue')).not.toBeNull();
    expect(footer.querySelector('#card-revoke')).not.toBeNull();
  });
});
