import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { verifierAccessibilite } from '../../testing/axe';
import { AccrocheAdmin, ContenuAccroche } from './accroche.models';
import { PageAccueil } from './page-accueil';

async function attendre(fixture: ComponentFixture<unknown>) {
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

const travail: ContenuAccroche = {
  titre: { fr: 'Aidons chaque élève à réussir', ar: 'لنساعد' },
  motValeur: { fr: 'réussir', ar: null },
  intro: { fr: 'Des cours de soutien.', ar: null },
  bouton1: { fr: 'Faire un don', ar: 'تبرّع' },
  bouton2: { fr: 'Devenir bénévole', ar: null },
  photoId: 'p1',
};

function accroche(reste: Partial<AccrocheAdmin> = {}): AccrocheAdmin {
  return {
    version: 3,
    statut: 'PUBLIE_MODIFIE',
    travail,
    photoPublieeId: null,
    modifiePar: 'Aïssata Diallo',
    modifieLe: '2026-10-09T10:05:00Z',
    publiePar: 'Aïssata Diallo',
    publieLe: '2026-10-09T10:00:00Z',
    champsArVides: ['motValeur', 'intro', 'bouton2'],
    completudeAr: { remplis: 2, total: 5 },
    ...reste,
  };
}

/** WCAG 2.2 AA : l'écran « Page d'accueil » du backoffice, dans ses états visibles (US4). Le backoffice est en français. */
describe('PageAccueil — accessibilité', () => {
  let http: HttpTestingController;

  async function ouvrir(donnees: AccrocheAdmin) {
    await TestBed.configureTestingModule({
      imports: [PageAccueil],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(PageAccueil);
    fixture.detectChanges();
    http.expectOne('/api/admin/accroche').flush(donnees);
    await attendre(fixture);
    // La photo choisie est chargée à part pour le sélecteur ; ici seul compte l'écran, le sélecteur reste vide.
    for (const requete of http.match((r) => r.url.startsWith('/api/admin/medias/'))) {
      requete.flush(null, { status: 404, statusText: 'Not Found' });
    }
    await attendre(fixture);
    return fixture;
  }

  afterEach(() => http.verify());

  const racine = (f: ComponentFixture<unknown>) => f.nativeElement as HTMLElement;

  it('est accessible, accroche publiée avec des modifications non publiées', async () => {
    await verifierAccessibilite(racine(await ouvrir(accroche())));
  });

  it('est accessible, accroche jamais publiée (encadré des repères)', async () => {
    const fixture = await ouvrir(
      accroche({ statut: 'BROUILLON', publieLe: null, publiePar: null }),
    );
    expect(racine(fixture).querySelector('#encadre-reperes')).not.toBeNull();
    await verifierAccessibilite(racine(fixture));
  });

  it('est accessible, onglet arabe', async () => {
    const fixture = await ouvrir(accroche());
    (racine(fixture).querySelector('#onglet-ar') as HTMLButtonElement).click();
    await attendre(fixture);
    await verifierAccessibilite(racine(fixture));
  });

  it('est accessible avec la confirmation d’arabe incomplet ouverte', async () => {
    const fixture = await ouvrir(accroche());
    (racine(fixture).querySelector('#bouton-publier') as HTMLButtonElement).click();
    await attendre(fixture);
    await attendre(fixture);

    const dialogue = racine(fixture).querySelector('#confirmation-arabe') as HTMLDialogElement;
    expect(dialogue.hasAttribute('open')).toBe(true);
    await verifierAccessibilite(racine(fixture));
  });
});
