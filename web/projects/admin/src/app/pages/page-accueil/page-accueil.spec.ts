import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { Media, MediaPicker } from 'ui';
import { verifierAccessibilite } from '../../testing/axe';
import { AccrocheAdmin, ContenuAccroche } from './accroche.models';
import { brouillonLocal } from './brouillon-local';
import { PageAccueil } from './page-accueil';

/** Laisse les promesses se résoudre, puis rafraîchit la vue (Angular sans zone.js). */
async function attendre(fixture: ComponentFixture<unknown>) {
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

const VIDE = { fr: null, ar: null };

function travail(reste: Partial<ContenuAccroche> = {}): ContenuAccroche {
  return {
    titre: { fr: 'Aidons chaque élève à réussir', ar: 'لنساعد' },
    motValeur: { fr: 'réussir', ar: null },
    intro: { fr: 'Des cours de soutien.', ar: null },
    bouton1: { fr: 'Faire un don', ar: null },
    bouton2: { fr: 'Devenir bénévole', ar: null },
    photoId: null,
    ...reste,
  };
}

function media(id: string, reste: Partial<Media> = {}): Media {
  return {
    id,
    nomOrigine: 'photo.jpg',
    typeMime: 'image/jpeg',
    emplacement: 'ACCROCHE',
    ratio: '3:2',
    largeur: 1200,
    hauteur: 800,
    poids: 100_000,
    recadrage: null,
    revision: 1,
    variantes: [],
    apercu: `/media/prive/${id}-apercu.jpg`,
    apercuComplet: `/media/prive/${id}-complet.jpg`,
    altFr: 'Les jeunes du club',
    altAr: 'شباب النادي',
    descriptionFrManquante: false,
    descriptionArManquante: false,
    televersePar: 'Membre de test',
    televerseLe: '2026-10-09T10:00:00Z',
    version: 1,
    ...reste,
  };
}

function accroche(reste: Partial<AccrocheAdmin> = {}): AccrocheAdmin {
  return {
    version: 3,
    statut: 'BROUILLON',
    travail: travail(),
    photoPublieeId: null,
    modifiePar: null,
    modifieLe: null,
    publiePar: null,
    publieLe: null,
    champsArVides: [],
    completudeAr: { remplis: 0, total: 0 },
    ...reste,
  };
}

describe('PageAccueil', () => {
  let http: HttpTestingController;

  async function ouvrir(donnees: AccrocheAdmin = accroche()) {
    await TestBed.configureTestingModule({
      imports: [PageAccueil],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(PageAccueil);
    fixture.detectChanges();
    http.expectOne('/api/admin/accroche').flush(donnees);
    await attendre(fixture);
    // La photo choisie est chargée à part, pour le sélecteur de médias.
    for (const requete of http.match((r) => r.url.startsWith('/api/admin/medias/'))) {
      requete.flush(media(requete.request.url.split('/').pop()!));
    }
    await attendre(fixture);
    return fixture;
  }

  const racine = (f: ComponentFixture<unknown>) => f.nativeElement as HTMLElement;
  const champ = (f: ComponentFixture<unknown>, id: string) =>
    racine(f).querySelector(`#${id}`) as HTMLInputElement | HTMLTextAreaElement;
  const bouton = (f: ComponentFixture<unknown>, id: string) =>
    racine(f).querySelector(`#${id}`) as HTMLButtonElement;

  /** Soumet le formulaire puis laisse les promesses se résoudre (la page attend d'abord le sélecteur de photo). */
  async function soumettre(f: ComponentFixture<unknown>) {
    (racine(f).querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    await attendre(f);
  }

  async function cliquer(f: ComponentFixture<unknown>, id: string) {
    bouton(f, id).click();
    await attendre(f);
  }

  function saisir(f: ComponentFixture<unknown>, id: string, valeur: string) {
    const element = champ(f, id);
    element.value = valeur;
    element.dispatchEvent(new Event('input'));
    f.detectChanges();
  }

  beforeEach(() => sessionStorage.clear());
  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  it('remplit le formulaire avec la version de travail', async () => {
    const fixture = await ouvrir();

    expect(champ(fixture, 'champ-titre-fr').value).toBe('Aidons chaque élève à réussir');
    expect(champ(fixture, 'champ-titre-ar').value).toBe('لنساعد');
    expect(champ(fixture, 'champ-motValeur-fr').value).toBe('réussir');
    expect(champ(fixture, 'champ-bouton2-fr').value).toBe('Devenir bénévole');
    expect(champ(fixture, 'champ-titre-ar').getAttribute('dir')).toBe('rtl');
    expect(racine(fixture).textContent).toContain(
      'Les liens des boutons (dons, contact) sont fixes',
    );
  });

  it('montre le champ « Mot mis en valeur (en or) » avec son aide et son compteur (US2)', async () => {
    const fixture = await ouvrir();

    const etiquette = racine(fixture).querySelector('label[for="champ-motValeur-fr"]');
    expect(etiquette?.textContent).toContain('Mot mis en valeur (en or)');
    expect(racine(fixture).querySelector('#champ-motValeur-fr-aide')?.textContent).toContain(
      'Doit apparaître tel quel dans le titre.',
    );
    expect(racine(fixture).querySelector('#champ-motValeur-fr-compteur')?.textContent).toContain(
      '7 / 90',
    );
    expect(racine(fixture).querySelector('#champ-motValeur-ar')).not.toBeNull(); // un mot par langue
  });

  it('enregistre la saisie avec la version lue et confirme que le site n’a pas changé', async () => {
    const fixture = await ouvrir();
    saisir(fixture, 'champ-titre-fr', 'Un nouveau titre');

    await soumettre(fixture);
    const requete = http.expectOne('/api/admin/accroche');
    expect(requete.request.method).toBe('PUT');
    expect(requete.request.body.version).toBe(3);
    expect(requete.request.body.titre).toEqual({ fr: 'Un nouveau titre', ar: 'لنساعد' });
    requete.flush(
      accroche({
        version: 4,
        travail: travail({ titre: { fr: 'Un nouveau titre', ar: 'لنساعد' } }),
      }),
    );
    await attendre(fixture);

    expect(racine(fixture).textContent).toContain(
      'Version de travail enregistrée. Le site n’a pas changé.',
    );
  });

  it('ouvre l’aperçu dans la langue de l’onglet actif, sans enregistrer un formulaire inchangé', async () => {
    const fixture = await ouvrir();
    const fenetre = { location: { href: '' }, close: vi.fn(), opener: {} };
    vi.spyOn(window, 'open').mockReturnValue(fenetre as unknown as Window);
    (racine(fixture).querySelector('#onglet-ar') as HTMLButtonElement).click();
    fixture.detectChanges();

    await cliquer(fixture, 'bouton-apercu');
    await attendre(fixture); // formulaire inchangé : aucun enregistrement, la demande d'aperçu part ensuite
    http
      .expectOne('/api/admin/accroche/apercu?lang=ar')
      .flush({ url: 'http://site/ar?apercu=jeton', expireLe: '2026-10-09T10:10:00Z' });
    await attendre(fixture);

    expect(fenetre.location.href).toBe('http://site/ar?apercu=jeton');
    expect(fenetre.opener).toBeNull();
  });

  it('enregistre d’abord un formulaire modifié avant d’ouvrir l’aperçu', async () => {
    const fixture = await ouvrir();
    const fenetre = { location: { href: '' }, close: vi.fn(), opener: {} };
    vi.spyOn(window, 'open').mockReturnValue(fenetre as unknown as Window);
    saisir(fixture, 'champ-titre-fr', 'Titre modifié');

    await cliquer(fixture, 'bouton-apercu');
    http.expectOne('/api/admin/accroche').flush(
      accroche({
        version: 4,
        travail: travail({ titre: { fr: 'Titre modifié', ar: 'لنساعد' } }),
      }),
    );
    await attendre(fixture);
    http
      .expectOne('/api/admin/accroche/apercu?lang=fr')
      .flush({ url: 'http://site/fr?apercu=jeton', expireLe: '2026-10-09T10:10:00Z' });
    await attendre(fixture);

    expect(fenetre.location.href).toBe('http://site/fr?apercu=jeton');
  });

  it('n’ouvre aucun aperçu si l’enregistrement est refusé et affiche les erreurs', async () => {
    const fixture = await ouvrir();
    const fenetre = { location: { href: '' }, close: vi.fn(), opener: {} };
    vi.spyOn(window, 'open').mockReturnValue(fenetre as unknown as Window);
    saisir(fixture, 'champ-motValeur-fr', 'absent');

    await cliquer(fixture, 'bouton-apercu');
    http
      .expectOne('/api/admin/accroche')
      .flush(
        { erreurs: [{ champ: 'motValeur.fr', message: 'Doit apparaître tel quel dans le titre' }] },
        { status: 422, statusText: 'Unprocessable Content' },
      );
    await attendre(fixture);

    http.expectNone('/api/admin/accroche/apercu?lang=fr');
    expect(fenetre.close).toHaveBeenCalled();
    expect(fenetre.location.href).toBe('');
  });

  it('affiche chaque erreur de validation à côté de son champ, sans perdre la saisie', async () => {
    const fixture = await ouvrir();
    saisir(fixture, 'champ-motValeur-fr', 'absent');
    saisir(fixture, 'champ-intro-ar', 'نص');

    await soumettre(fixture);
    http.expectOne('/api/admin/accroche').flush(
      {
        erreurs: [
          { champ: 'motValeur.fr', message: 'Doit apparaître tel quel dans le titre' },
          { champ: 'intro.ar', message: '220 caractères au plus' },
        ],
      },
      { status: 422, statusText: 'Unprocessable Content' },
    );
    await attendre(fixture);

    const erreurMot = racine(fixture).querySelector('#champ-motValeur-fr-erreur') as HTMLElement;
    expect(erreurMot.textContent).toContain('Doit apparaître tel quel dans le titre');
    expect(erreurMot.getAttribute('role')).toBeNull(); // une seule annonce : la région globale
    expect(racine(fixture).querySelector('#champ-intro-ar-erreur')?.textContent).toContain(
      '220 caractères au plus',
    );
    expect(champ(fixture, 'champ-motValeur-fr').getAttribute('aria-invalid')).toBe('true');
    expect(champ(fixture, 'champ-motValeur-fr').value).toBe('absent'); // la saisie n'est pas perdue
    expect(champ(fixture, 'champ-intro-ar').value).toBe('نص');
  });

  it('signale un conflit de version avec l’auteur, sans perdre la saisie', async () => {
    const fixture = await ouvrir();
    saisir(fixture, 'champ-titre-fr', 'Ma saisie');

    await soumettre(fixture);
    http.expectOne('/api/admin/accroche').flush(
      {
        detail: 'Une autre personne a modifié l’accroche. Rechargez la page.',
        modifiePar: 'Salou Camara',
        modifieLe: '2026-10-09T10:00:00Z',
      },
      { status: 409, statusText: 'Conflict' },
    );
    await attendre(fixture);

    const texte = racine(fixture).textContent ?? '';
    expect(texte).toContain('Une autre personne a modifié l’accroche. Rechargez la page.');
    expect(texte).toContain('Dernière modification par Salou Camara');
    expect(champ(fixture, 'champ-titre-fr').value).toBe('Ma saisie');
    expect(bouton(fixture, 'bouton-recharger')).not.toBeNull();
  });

  it('« Recharger la page » relit la version serveur et restaure la saisie avec un avertissement', async () => {
    const fixture = await ouvrir();
    saisir(fixture, 'champ-titre-fr', 'Ma saisie');
    await soumettre(fixture);
    http
      .expectOne('/api/admin/accroche')
      .flush(
        { detail: 'Conflit', modifiePar: 'Salou Camara', modifieLe: '2026-10-09T10:00:00Z' },
        { status: 409, statusText: 'Conflict' },
      );
    await attendre(fixture);

    await cliquer(fixture, 'bouton-recharger');
    http.expectOne('/api/admin/accroche').flush(
      accroche({
        version: 5,
        modifiePar: 'Salou Camara',
        travail: travail({ titre: { fr: 'Titre de Salou', ar: null } }),
      }),
    );
    await attendre(fixture);

    expect(champ(fixture, 'champ-titre-fr').value).toBe('Ma saisie');
    expect(racine(fixture).textContent).toContain('a été modifiée par Salou Camara depuis');
  });

  it('publie : enregistre d’abord une saisie modifiée, puis publie', async () => {
    const fixture = await ouvrir();
    saisir(fixture, 'champ-titre-fr', 'Titre à publier');

    await cliquer(fixture, 'bouton-publier');
    const enregistrement = http.expectOne('/api/admin/accroche');
    expect(enregistrement.request.method).toBe('PUT');
    enregistrement.flush(
      accroche({
        version: 4,
        travail: travail({ titre: { fr: 'Titre à publier', ar: 'لنساعد' } }),
      }),
    );
    await attendre(fixture);
    const publication = http.expectOne('/api/admin/accroche/publier');
    expect(publication.request.method).toBe('POST');
    expect(publication.request.body).toEqual({ version: 4 });
    publication.flush({
      accroche: accroche({
        version: 5,
        statut: 'PUBLIE',
        travail: travail({ titre: { fr: 'Titre à publier', ar: 'لنساعد' } }),
      }),
      avertissements: [],
    });
    await attendre(fixture);

    expect(racine(fixture).textContent).toContain(
      'Accroche publiée. Le site l’affiche dans la minute.',
    );
  });

  it('publie sans enregistrer quand rien n’a changé', async () => {
    const fixture = await ouvrir(accroche({ statut: 'PUBLIE_MODIFIE' }));

    await cliquer(fixture, 'bouton-publier');
    await attendre(fixture);
    http.expectOne('/api/admin/accroche/publier').flush({
      accroche: accroche({ version: 4, statut: 'PUBLIE' }),
      avertissements: [],
    });
    await attendre(fixture);

    expect(racine(fixture).textContent).toContain('Accroche publiée');
  });

  it('refuse une publication incomplète et montre les champs manquants', async () => {
    const fixture = await ouvrir(accroche({ travail: travail({ titre: VIDE }) }));

    await cliquer(fixture, 'bouton-publier');
    await attendre(fixture);
    http
      .expectOne('/api/admin/accroche/publier')
      .flush(
        { erreurs: [{ champ: 'titre.fr', message: 'À renseigner pour publier' }] },
        { status: 422, statusText: 'Unprocessable Content' },
      );
    await attendre(fixture);

    expect(racine(fixture).querySelector('#champ-titre-fr-erreur')?.textContent).toContain(
      'À renseigner pour publier',
    );
    expect(racine(fixture).textContent).toContain(
      'La publication est refusée : complétez les champs indiqués.',
    );
    expect(racine(fixture).textContent).not.toContain('rien n’a été enregistré');
  });

  it('garde la saisie en cours dans sessionStorage et la restaure au rechargement (R-13)', async () => {
    const fixture = await ouvrir();
    saisir(fixture, 'champ-titre-fr', 'Saisie non enregistrée');
    expect(brouillonLocal.lire()?.version).toBe(3);
    TestBed.resetTestingModule();

    const nouvelle = await ouvrir();

    expect(champ(nouvelle, 'champ-titre-fr').value).toBe('Saisie non enregistrée');
    expect(racine(nouvelle).textContent).toContain('Votre saisie non enregistrée a été restaurée.');
  });

  it('efface la saisie gardée quand elle redevient identique à la version serveur', async () => {
    const fixture = await ouvrir();
    saisir(fixture, 'champ-titre-fr', 'Autre');
    expect(brouillonLocal.lire()).not.toBeNull();

    saisir(fixture, 'champ-titre-fr', 'Aidons chaque élève à réussir');

    expect(brouillonLocal.lire()).toBeNull();
  });

  it('charge la photo choisie et l’affiche dans le sélecteur (US3-1)', async () => {
    const fixture = await ouvrir(accroche({ travail: travail({ photoId: 'p1' }) }));

    const selecteur = fixture.debugElement.query(By.directive(MediaPicker))
      .componentInstance as MediaPicker;
    expect(selecteur.media()?.id).toBe('p1');
    expect(
      racine(fixture).querySelector('[data-testid=photo-principale] img')?.getAttribute('src'),
    ).toContain('p1');
    expect(racine(fixture).textContent).toContain('Photo principale');
    expect(racine(fixture).textContent).toContain('Commune aux deux langues.');
  });

  it('enregistre la photo choisie avec la saisie', async () => {
    const fixture = await ouvrir();
    const selecteur = fixture.debugElement.query(By.directive(MediaPicker))
      .componentInstance as MediaPicker;

    selecteur.media.set(media('p2'));
    fixture.detectChanges();
    await soumettre(fixture);

    const requete = http.expectOne('/api/admin/accroche');
    expect(requete.request.body.photoId).toBe('p2');
    requete.flush(accroche({ version: 4, travail: travail({ photoId: 'p2' }) }));
    await attendre(fixture);
    expect(racine(fixture).textContent).toContain('Version de travail enregistrée');
  });

  it('garde le choix de la photo dans la saisie non enregistrée (R-13)', async () => {
    const fixture = await ouvrir();
    const selecteur = fixture.debugElement.query(By.directive(MediaPicker))
      .componentInstance as MediaPicker;

    selecteur.media.set(media('p2'));
    fixture.detectChanges();

    expect(brouillonLocal.lire()?.saisie.photoId).toBe('p2');
  });

  it('affiche l’erreur de photo envoyée par l’API sous le bloc photo (US3-2)', async () => {
    const fixture = await ouvrir(accroche({ travail: travail({ photoId: 'p1' }) }));

    await cliquer(fixture, 'bouton-publier');
    await attendre(fixture);
    http
      .expectOne('/api/admin/accroche/publier')
      .flush(
        { erreurs: [{ champ: 'photoId', message: 'Description arabe manquante' }] },
        { status: 422, statusText: 'Unprocessable Content' },
      );
    await attendre(fixture);

    expect(racine(fixture).querySelector('#erreur-photoId')?.textContent).toContain(
      'Description arabe manquante',
    );
    expect(racine(fixture).querySelector('#erreur-photoId')?.getAttribute('role')).toBe('alert');
  });

  it('avertit que la description et le recadrage de la photo en ligne s’appliquent tout de suite (FR-018)', async () => {
    const enLigne = await ouvrir(
      accroche({ statut: 'PUBLIE', photoPublieeId: 'p1', travail: travail({ photoId: 'p1' }) }),
    );

    const note = racine(enLigne).querySelector('#avertissement-photo-en-ligne');
    expect(note?.getAttribute('role')).toBe('note');
    expect(note?.textContent).toContain('Cette photo est en ligne');
    expect(note?.textContent).toContain('s’appliquent tout de suite, sans publication');
  });

  it('n’avertit pas pour une photo qui n’est pas encore en ligne, ni sans photo', async () => {
    const autre = await ouvrir(
      accroche({
        statut: 'PUBLIE_MODIFIE',
        photoPublieeId: 'p1',
        travail: travail({ photoId: 'p2' }),
      }),
    );
    expect(racine(autre).querySelector('#avertissement-photo-en-ligne')).toBeNull();

    TestBed.resetTestingModule();
    const sansPhoto = await ouvrir(accroche());
    expect(racine(sansPhoto).querySelector('#avertissement-photo-en-ligne')).toBeNull();
  });

  it('l’avertissement disparaît quand on choisit une autre photo', async () => {
    const fixture = await ouvrir(
      accroche({ statut: 'PUBLIE', photoPublieeId: 'p1', travail: travail({ photoId: 'p1' }) }),
    );
    expect(racine(fixture).querySelector('#avertissement-photo-en-ligne')).not.toBeNull();
    const selecteur = fixture.debugElement.query(By.directive(MediaPicker))
      .componentInstance as MediaPicker;

    selecteur.media.set(media('p2'));
    fixture.detectChanges();

    expect(racine(fixture).querySelector('#avertissement-photo-en-ligne')).toBeNull();
  });

  it('attend les enregistrements du sélecteur avant de publier, de prévisualiser et d’enregistrer', async () => {
    const fixture = await ouvrir(accroche({ statut: 'PUBLIE_MODIFIE' }));
    const selecteur = fixture.debugElement.query(By.directive(MediaPicker))
      .componentInstance as MediaPicker;
    const ordre: string[] = [];
    let terminer!: () => void;
    vi.spyOn(selecteur, 'terminer').mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          ordre.push('sélecteur en cours');
          terminer = () => {
            ordre.push('sélecteur terminé');
            resolve();
          };
        }),
    );

    await cliquer(fixture, 'bouton-publier');
    await attendre(fixture);
    http.expectNone('/api/admin/accroche/publier'); // la publication attend la fin du sélecteur
    terminer();
    await attendre(fixture);

    const publication = http.expectOne('/api/admin/accroche/publier');
    ordre.push('publication');
    publication.flush({ accroche: accroche({ version: 4, statut: 'PUBLIE' }), avertissements: [] });
    await attendre(fixture);
    expect(ordre).toEqual(['sélecteur en cours', 'sélecteur terminé', 'publication']);
  });

  describe('état de l’accroche (US4)', () => {
    const texte = (f: ComponentFixture<unknown>, id: string) =>
      racine(f).querySelector(`#${id}`)?.textContent?.replace(/\s+/g, ' ').trim() ?? null;

    it('affiche l’encadré « repères » tant que l’accroche n’a jamais été publiée, puis plus après (US4-7)', async () => {
      const fixture = await ouvrir(accroche({ statut: 'BROUILLON', publieLe: null }));
      const encadre = racine(fixture).querySelector('#encadre-reperes');
      expect(encadre?.textContent).toContain(
        'Le site affiche encore des repères à la place de l’accroche : renseignez-la puis publiez',
      );
      expect(encadre?.getAttribute('role')).toBe('note');

      TestBed.resetTestingModule();
      const publiee = await ouvrir(
        accroche({ statut: 'PUBLIE', publieLe: '2026-10-09T10:00:00Z', publiePar: 'Aïssata' }),
      );
      expect(racine(publiee).querySelector('#encadre-reperes')).toBeNull();
    });

    it('affiche chaque état avec son libellé (US4-1 à US4-3)', async () => {
      TestBed.resetTestingModule();
      expect(texte(await ouvrir(accroche({ statut: 'BROUILLON' })), 'pastille-statut')).toBe(
        'Brouillon',
      );
      TestBed.resetTestingModule();
      expect(texte(await ouvrir(accroche({ statut: 'PUBLIE' })), 'pastille-statut')).toBe('Publié');
      TestBed.resetTestingModule();
      expect(texte(await ouvrir(accroche({ statut: 'PUBLIE_MODIFIE' })), 'pastille-statut')).toBe(
        'Modifications non publiées',
      );
    });

    it('affiche l’auteur et la date de la dernière modification (US4-4)', async () => {
      const fixture = await ouvrir(
        accroche({
          statut: 'PUBLIE_MODIFIE',
          modifiePar: 'Aïssata Diallo',
          modifieLe: '2026-10-09T10:05:00Z',
        }),
      );

      const ligne = texte(fixture, 'ligne-modification')!;
      expect(ligne).toContain('Modifié par Aïssata Diallo le 9 octobre 2026');
      expect(ligne).not.toContain('@');
    });

    it('dit qu’aucune modification n’a été enregistrée quand l’accroche est vierge', async () => {
      const fixture = await ouvrir(accroche({ modifiePar: null, modifieLe: null }));

      expect(texte(fixture, 'ligne-modification')).toBe('Aucune modification enregistrée.');
    });

    it('affiche la complétude de l’arabe', async () => {
      const incomplet = await ouvrir(
        accroche({ champsArVides: ['intro'], completudeAr: { remplis: 3, total: 4 } }),
      );
      expect(texte(incomplet, 'pastille-arabe')).toBe('AR incomplet · 3 / 4 champs');

      TestBed.resetTestingModule();
      const complet = await ouvrir(accroche({ completudeAr: { remplis: 4, total: 4 } }));
      expect(texte(complet, 'pastille-arabe')).toBe('AR complet');

      TestBed.resetTestingModule();
      const vierge = await ouvrir(accroche({ completudeAr: { remplis: 0, total: 0 } }));
      expect(racine(vierge).querySelector('#pastille-arabe')).toBeNull();
    });

    it('demande confirmation avant de publier avec des champs arabes vides, et les liste (US4-5)', async () => {
      const fixture = await ouvrir(
        accroche({
          statut: 'PUBLIE_MODIFIE',
          champsArVides: ['intro', 'bouton1'],
          travail: travail({ photoId: 'p1' }),
          completudeAr: { remplis: 2, total: 4 },
        }),
      );

      await cliquer(fixture, 'bouton-publier');

      http.expectNone('/api/admin/accroche/publier'); // rien n'est publié avant la confirmation
      const dialogue = racine(fixture).querySelector('#confirmation-arabe') as HTMLDialogElement;
      expect(dialogue.hasAttribute('open')).toBe(true);
      expect(dialogue.getAttribute('aria-labelledby')).toBe('titre-confirmation');
      const liste = [...dialogue.querySelectorAll('li')].map((li) => li.textContent?.trim());
      expect(liste).toEqual(['Texte d’introduction', 'Bouton principal']);
      expect(document.activeElement?.id).toBe('bouton-publier-quand-meme');
    });

    it('« Publier quand même » publie malgré l’arabe incomplet', async () => {
      const fixture = await ouvrir(
        accroche({
          statut: 'PUBLIE_MODIFIE',
          champsArVides: ['intro'],
          travail: travail({ photoId: 'p1' }),
        }),
      );
      await cliquer(fixture, 'bouton-publier');

      await cliquer(fixture, 'bouton-publier-quand-meme');

      const publication = http.expectOne('/api/admin/accroche/publier');
      publication.flush({
        accroche: accroche({ version: 4, statut: 'PUBLIE', publieLe: '2026-10-09T10:00:00Z' }),
        avertissements: [
          { champ: 'intro', message: 'Version arabe incomplète : « Texte d’introduction »' },
        ],
      });
      await attendre(fixture);
      expect(racine(fixture).textContent).toContain('Accroche publiée');
      expect(racine(fixture).textContent).toContain('Version arabe incomplète');
      expect(
        (racine(fixture).querySelector('#confirmation-arabe') as HTMLDialogElement).hasAttribute(
          'open',
        ),
      ).toBe(false);
    });

    it('« Compléter l’arabe » ferme la confirmation et ramène sur le premier champ arabe vide', async () => {
      const fixture = await ouvrir(
        accroche({
          statut: 'PUBLIE_MODIFIE',
          champsArVides: ['intro', 'bouton1'],
          travail: travail({ photoId: 'p1' }),
        }),
      );
      await cliquer(fixture, 'bouton-publier');

      await cliquer(fixture, 'bouton-completer-arabe');
      await attendre(fixture);

      http.expectNone('/api/admin/accroche/publier');
      expect(
        (racine(fixture).querySelector('#confirmation-arabe') as HTMLDialogElement).hasAttribute(
          'open',
        ),
      ).toBe(false);
      expect(racine(fixture).querySelector('#onglet-ar')?.getAttribute('aria-selected')).toBe(
        'true',
      );
      expect(document.activeElement?.id).toBe('champ-intro-ar');
    });

    it('ne demande aucune confirmation quand l’arabe est complet', async () => {
      const fixture = await ouvrir(
        accroche({
          statut: 'PUBLIE_MODIFIE',
          champsArVides: [],
          travail: travail({ photoId: 'p1' }),
        }),
      );

      await cliquer(fixture, 'bouton-publier');

      http.expectOne('/api/admin/accroche/publier').flush({
        accroche: accroche({ version: 4, statut: 'PUBLIE' }),
        avertissements: [],
      });
      await attendre(fixture);
      expect(
        (racine(fixture).querySelector('#confirmation-arabe') as HTMLDialogElement).hasAttribute(
          'open',
        ),
      ).toBe(false);
    });

    it('sans photo, la publication part directement : l’API dit ce qui manque, sans confirmation d’arabe', async () => {
      const fixture = await ouvrir(accroche({ statut: 'BROUILLON', champsArVides: ['intro'] }));

      await cliquer(fixture, 'bouton-publier');

      http.expectOne('/api/admin/accroche/publier').flush(
        {
          status: 422,
          erreurs: [{ champ: 'photoId', message: 'Choisissez une photo pour publier' }],
        },
        { status: 422, statusText: 'Unprocessable Content' },
      );
      await attendre(fixture);
      expect(racine(fixture).querySelector('#erreur-photoId')?.textContent).toContain(
        'Choisissez une photo pour publier',
      );
      expect(
        (racine(fixture).querySelector('#confirmation-arabe') as HTMLDialogElement).hasAttribute(
          'open',
        ),
      ).toBe(false);
    });

    it('rend le focus au bouton « Publier » quand la confirmation est fermée par Échap', async () => {
      const fixture = await ouvrir(
        accroche({
          statut: 'PUBLIE_MODIFIE',
          champsArVides: ['intro'],
          travail: travail({ photoId: 'p1' }),
        }),
      );
      await cliquer(fixture, 'bouton-publier');
      const dialogue = racine(fixture).querySelector('#confirmation-arabe') as HTMLDialogElement;

      dialogue.dispatchEvent(new Event('close')); // Échap : le navigateur ferme le dialogue puis envoie « close »
      await attendre(fixture);

      expect(document.activeElement?.id).toBe('bouton-publier');
    });
  });

  describe('accessibilité au clavier', () => {
    const touche = (f: ComponentFixture<unknown>, cle: string) =>
      racine(f)
        .querySelector('[role="tablist"]')!
        .dispatchEvent(new KeyboardEvent('keydown', { key: cle, bubbles: true, cancelable: true }));
    const selectionne = (f: ComponentFixture<unknown>) =>
      racine(f).querySelector('[role="tab"][aria-selected="true"]')?.id;

    it('les onglets de langue se parcourent aux flèches, Début et Fin, le focus suivant la sélection', async () => {
      const fixture = await ouvrir();
      expect(selectionne(fixture)).toBe('onglet-fr');

      touche(fixture, 'ArrowRight');
      await attendre(fixture);
      expect(selectionne(fixture)).toBe('onglet-ar');
      expect(document.activeElement?.id).toBe('onglet-ar');

      touche(fixture, 'ArrowRight'); // retour au premier
      await attendre(fixture);
      expect(selectionne(fixture)).toBe('onglet-fr');

      touche(fixture, 'ArrowLeft'); // et en arrière
      await attendre(fixture);
      expect(selectionne(fixture)).toBe('onglet-ar');

      touche(fixture, 'Home');
      await attendre(fixture);
      expect(selectionne(fixture)).toBe('onglet-fr');

      touche(fixture, 'End');
      await attendre(fixture);
      expect(selectionne(fixture)).toBe('onglet-ar');
      expect(document.activeElement?.id).toBe('onglet-ar');
    });

    it('une autre touche ne change rien', async () => {
      const fixture = await ouvrir();

      touche(fixture, 'a');
      await attendre(fixture);

      expect(selectionne(fixture)).toBe('onglet-fr');
    });

    it('l’onglet arabe est lu avec la voix arabe', async () => {
      const fixture = await ouvrir();

      expect(racine(fixture).querySelector('#onglet-ar')?.getAttribute('lang')).toBe('ar');
      expect(racine(fixture).querySelector('#onglet-fr')?.getAttribute('lang')).toBe('fr');
    });

    it('la barre d’actions vient après le formulaire : les champs se tabulent avant les boutons', async () => {
      const fixture = await ouvrir();
      const formulaire = racine(fixture).querySelector('#formulaire-accroche')!;
      const barre = racine(fixture).querySelector(
        '[role="group"][aria-label="Actions sur l’accroche"]',
      )!;

      expect(
        formulaire.compareDocumentPosition(barre) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });

    it('les panneaux de langue sont des onglets sous 1024 px', async () => {
      const fixture = await ouvrir();

      expect(racine(fixture).querySelector('#panneau-fr')?.getAttribute('role')).toBe('tabpanel');
      expect(racine(fixture).querySelector('#panneau-fr')?.getAttribute('aria-labelledby')).toBe(
        'onglet-fr',
      );
    });
  });

  it('est accessible', async () => {
    const fixture = await ouvrir();
    await verifierAccessibilite(racine(fixture));
  });
});
