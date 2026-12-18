import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SessionService } from '../../auth/session.service';
import { vi } from 'vitest';
import { verifyAccessibility } from '../../testing/axe';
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

  afterEach(() => http.verify());

  it('membre à jour sans carte : aperçu « QR généré avec la carte », génération puis rechargement', async () => {
    await open(memberCard());
    expect(root().textContent).toContain('QR généré');
    expect(root().textContent).toContain('Pas de photo : la carte affichera les initiales.');
    (root().querySelector('#card-generate') as HTMLButtonElement).click();
    await wait(fixture);
    const post = http.expectOne('/api/admin/members/m1/cards');
    expect(post.request.method).toBe('POST');
    post.flush(card({ verificationCode: 'K7QF-3M9P-X2TA' }));
    await wait(fixture);
    http.expectOne('/api/admin/members/m1/card').flush(
      memberCard({
        activeCard: card({
          verificationCode: 'K7QF-3M9P-X2TA',
          verificationUrl: 'https://x/v/K7QF3M9PX2TA',
        }),
        qr: { size: 29, path: 'M4 4h1v1h-1z' },
      }),
    );
    await wait(fixture);
    expect(root().textContent).toContain('Carte générée');
    expect(root().textContent).toContain('Carte active');
    expect(root().querySelector('#card-pdf')).not.toBeNull();
    expect(root().textContent).toContain('Voir la page de vérification');
  });

  it('membre en retard : bouton désactivé, raison et lien vers l’encaissement', async () => {
    await open(
      memberCard({
        eligibility: {
          fiscalYear: 2026,
          fiscalYearLabel: '2026-2027',
          eligible: false,
          dueStatus: 'LATE',
          reason: 'Cotisation d’octobre due : 500 MRU',
        },
      }),
    );
    const reason = root().querySelector('#card-blocked-reason')!;
    expect(reason.textContent).toContain('Cotisation d’octobre due : 500 MRU');
    const button = root().querySelector('button[disabled][aria-describedby="card-blocked-reason"]');
    expect(button).not.toBeNull();
    expect(root().querySelector('a[href="/dues"]')!.textContent).toContain(
      'Encaisser la cotisation',
    );
    await verifyAccessibility(root());
  }, 20_000);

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
    expect(root().textContent).toContain('Image téléchargée');
    await verifyAccessibility(root());
    vi.restoreAllMocks();
  });

  it('Réémettre (trésorier) : confirmation puis nouvelle carte ; Révoquer réservé à l’administrateur', async () => {
    await open(
      memberCard({
        activeCard: card({ id: 'c1', verificationUrl: 'https://x/v/K' }),
        qr: { size: 29, path: 'M4 4h1v1h-1z' },
      }),
    );
    expect(root().querySelector('#card-revoke')).toBeNull();
    (root().querySelector('#card-reissue') as HTMLButtonElement).click();
    await wait(fixture);
    expect(root().textContent).toContain('remplacera celle-ci');
    await verifyAccessibility(root());
    (root().querySelector('#card-reissue-confirm') as HTMLButtonElement).click();
    await wait(fixture);
    http.expectOne('/api/admin/cards/c1/reissue').flush(card({ id: 'c2' }));
    await wait(fixture);
    http
      .expectOne('/api/admin/members/m1/card')
      .flush(
        memberCard({ activeCard: card({ id: 'c2' }), qr: { size: 29, path: 'M4 4h1v1h-1z' } }),
      );
    await wait(fixture);
    expect(root().textContent).toContain('Nouvelle carte émise');
  });

  it('Révoquer (administrateur) : motif obligatoire, puis carte révoquée', async () => {
    TestBed.configureTestingModule({});
    const session = { isAdmin: signal(true), user: signal(null) };
    TestBed.overrideProvider(SessionService, { useValue: session });
    await open(
      memberCard({
        activeCard: card({ id: 'c1', verificationUrl: 'https://x/v/K' }),
        qr: { size: 29, path: 'M4 4h1v1h-1z' },
      }),
    );
    (root().querySelector('#card-revoke') as HTMLButtonElement).click();
    await wait(fixture);
    const confirm = root().querySelector('#card-revoke-confirm') as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    root().querySelector<HTMLElement>('#card-revoke-LOST')!.click();
    await wait(fixture);
    expect(confirm.disabled).toBe(false);
    await verifyAccessibility(root());
    confirm.click();
    await wait(fixture);
    const post = http.expectOne('/api/admin/cards/c1/revoke');
    expect(post.request.body).toEqual({ reason: 'LOST' });
    post.flush(card({ id: 'c1', status: 'REVOKED' }));
    await wait(fixture);
    http.expectOne('/api/admin/members/m1/card').flush(memberCard());
    await wait(fixture);
    expect(root().textContent).toContain('Carte révoquée');
  });
});
