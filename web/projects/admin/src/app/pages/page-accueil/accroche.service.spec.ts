import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AccrocheService, conflitDe, erreursChamps } from './accroche.service';
import { SaisieAccroche } from './accroche.models';

const VIDE = { fr: null, ar: null };
const SAISIE: SaisieAccroche = {
  version: 3,
  titre: { fr: 'Titre', ar: null },
  motValeur: VIDE,
  intro: VIDE,
  bouton1: VIDE,
  bouton2: VIDE,
  photoId: null,
};

describe('AccrocheService', () => {
  let http: HttpTestingController;
  let service: AccrocheService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(AccrocheService);
  });

  afterEach(() => http.verify());

  it('lit la version de travail', async () => {
    const promesse = service.lire();
    const requete = http.expectOne('/api/admin/accroche');
    expect(requete.request.method).toBe('GET');
    requete.flush({ version: 1 });
    expect(await promesse).toEqual({ version: 1 } as never);
  });

  it('enregistre la saisie avec la version lue', async () => {
    const promesse = service.enregistrer(SAISIE);
    const requete = http.expectOne('/api/admin/accroche');
    expect(requete.request.method).toBe('PUT');
    expect(requete.request.body).toEqual(SAISIE);
    requete.flush({ version: 4 });
    await promesse;
  });

  it('publie avec la version lue', async () => {
    const promesse = service.publier(4);
    const requete = http.expectOne('/api/admin/accroche/publier');
    expect(requete.request.method).toBe('POST');
    expect(requete.request.body).toEqual({ version: 4 });
    requete.flush({ accroche: {}, avertissements: [] });
    await promesse;
  });

  it('demande l’aperçu dans la langue de l’onglet', async () => {
    const promesse = service.lienApercu('ar');
    const requete = http.expectOne('/api/admin/accroche/apercu?lang=ar');
    expect(requete.request.method).toBe('GET');
    requete.flush({ url: 'http://site/ar?apercu=x', expireLe: '2026-10-09T10:10:00Z' });
    expect((await promesse).url).toContain('apercu=');
  });

  it('extrait le conflit de version avec l’auteur et l’heure', async () => {
    const promesse = service.enregistrer(SAISIE);
    http.expectOne('/api/admin/accroche').flush(
      {
        detail: 'Une autre personne a modifié l’accroche. Rechargez la page.',
        modifiePar: 'Salou Camara',
        modifieLe: '2026-10-09T10:00:00Z',
      },
      { status: 409, statusText: 'Conflict' },
    );

    const erreur = await promesse.catch((e: unknown) => e);
    expect(conflitDe(erreur)).toEqual({
      detail: 'Une autre personne a modifié l’accroche. Rechargez la page.',
      modifiePar: 'Salou Camara',
      modifieLe: '2026-10-09T10:00:00Z',
    });
  });

  it('ne prend pas un autre 409 pour un conflit de version', () => {
    const erreur = new HttpErrorResponse({
      status: 409,
      error: { detail: 'Aucune modification à publier' },
    });
    expect(conflitDe(erreur)).toBeNull();
  });

  it('extrait les erreurs de validation par champ', async () => {
    const promesse = service.enregistrer(SAISIE);
    http.expectOne('/api/admin/accroche').flush(
      {
        erreurs: [
          { champ: 'motValeur.fr', message: 'Doit apparaître tel quel dans le titre' },
          { champ: 'intro.ar', message: '220 caractères au plus' },
        ],
      },
      { status: 422, statusText: 'Unprocessable Content' },
    );

    const erreur = await promesse.catch((e: unknown) => e);
    expect(erreursChamps(erreur)).toEqual({
      'motValeur.fr': 'Doit apparaître tel quel dans le titre',
      'intro.ar': '220 caractères au plus',
    });
  });
});
