import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { verifyAccessibility } from '../../testing/axe';
import { HeroAdmin, HeroContent } from './hero.models';
import { HomePage } from './home-page';

async function wait(fixture: ComponentFixture<unknown>) {
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

const working: HeroContent = {
  title: { fr: 'Aidons chaque élève à réussir', ar: 'لنساعد' },
  highlightedWord: { fr: 'réussir', ar: null },
  intro: { fr: 'Des cours de soutien.', ar: null },
  button1: { fr: 'Faire un don', ar: 'تبرّع' },
  button2: { fr: 'Devenir bénévole', ar: null },
  photoId: 'p1',
};

function hero(remains: Partial<HeroAdmin> = {}): HeroAdmin {
  return {
    version: 3,
    status: 'PUBLISHED_MODIFIED',
    working,
    publishedPhotoId: null,
    updatedBy: 'Aïssata Diallo',
    updatedAt: '2026-10-09T10:05:00Z',
    publishedBy: 'Aïssata Diallo',
    publishedAt: '2026-10-09T10:00:00Z',
    emptyArFields: ['highlightedWord', 'intro', 'button2'],
    arCompleteness: { filled: 2, total: 5 },
    ...remains,
  };
}

/** WCAG 2.2 AA : l'écran « Page d'accueil » du backoffice, dans ses états visibles (US4). Le backoffice est en français. */
describe('HomePage — accessibilité', () => {
  let http: HttpTestingController;

  async function open(data: HeroAdmin) {
    await TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(HomePage);
    fixture.detectChanges();
    http.expectOne('/api/admin/hero').flush(data);
    await wait(fixture);
    // La photo choisie est chargée à part pour le sélecteur ; ici seul compte l'écran, le sélecteur reste vide.
    for (const httpRequest of http.match((r) => r.url.startsWith('/api/admin/media/'))) {
      httpRequest.flush(null, { status: 404, statusText: 'Not Found' });
    }
    await wait(fixture);
    return fixture;
  }

  afterEach(() => http.verify());

  const root = (f: ComponentFixture<unknown>) => f.nativeElement as HTMLElement;

  it('est accessible, accroche publiée avec des modifications non publiées', async () => {
    await verifyAccessibility(root(await open(hero())));
  });

  it('est accessible, accroche jamais publiée (encadré des repères)', async () => {
    const fixture = await open(hero({ status: 'DRAFT', publishedAt: null, publishedBy: null }));
    expect(root(fixture).querySelector('#framed-placeholders')).not.toBeNull();
    await verifyAccessibility(root(fixture));
  });

  it('est accessible, onglet arabe', async () => {
    const fixture = await open(hero());
    (root(fixture).querySelector('#tab-ar') as HTMLButtonElement).click();
    await wait(fixture);
    await verifyAccessibility(root(fixture));
  });

  it('est accessible avec la confirmation d’arabe incomplet ouverte', async () => {
    const fixture = await open(hero());
    (root(fixture).querySelector('#button-publish') as HTMLButtonElement).click();
    await wait(fixture);
    await wait(fixture);

    const dialog = root(fixture).querySelector('#confirmation-arabic') as HTMLDialogElement;
    expect(dialog.hasAttribute('open')).toBe(true);
    await verifyAccessibility(root(fixture));
  });
});
