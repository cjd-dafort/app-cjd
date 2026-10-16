import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Me, Role } from '../../auth/auth.models';
import { SessionService } from '../../auth/session.service';
import { verifyAccessibility } from '../../testing/axe';
import { AboutAdmin } from './about.models';
import { AboutPage } from './about-page';

async function wait(fixture: ComponentFixture<unknown>) {
  for (let i = 0; i < 3; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
    await fixture.whenStable();
  }
}

function simulateScreen(wide: boolean) {
  vi.stubGlobal('matchMedia', () => ({
    matches: wide,
    media: '(min-width: 64rem)',
    addEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

const ABOUT: AboutAdmin = {
  version: 4,
  title: { fr: 'Une association d’étudiants.', ar: null },
  presentation: { fr: 'Une organisation.', ar: 'منظمة.' },
  vision: { fr: 'Une jeunesse instruite.', ar: 'شباب متعلم.' },
  actionArea: { fr: 'Dafort', ar: null },
  missions: [
    { label: { fr: 'Lutter contre l’échec', ar: 'مكافحة الرسوب' } },
    { label: { fr: 'Promouvoir l’excellence', ar: null } },
  ],
  missingArabicFields: 3,
  updatedBy: 'Salou Camara',
  updatedAt: '2026-10-10T18:40:00Z',
};

describe('AboutPage (« Qui sommes-nous »)', () => {
  let http: HttpTestingController;

  async function open(role: Role = 'ADMIN', wide = false) {
    simulateScreen(wide);
    await TestBed.configureTestingModule({
      imports: [AboutPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(SessionService).user.set({
      id: 'u1',
      name: 'Salou Camara',
      initials: 'SC',
      role,
      hasPassword: true,
    } satisfies Me);
    const fixture = TestBed.createComponent(AboutPage);
    fixture.detectChanges();
    await wait(fixture);
    http.expectOne('/api/admin/about').flush(ABOUT);
    await wait(fixture);
    return fixture;
  }

  const root = (f: ComponentFixture<unknown>) => f.nativeElement as HTMLElement;
  const field = (f: ComponentFixture<unknown>, id: string) =>
    root(f).querySelector<HTMLInputElement | HTMLTextAreaElement>(`#${id}`)!;
  const type = (f: ComponentFixture<unknown>, id: string, value: string) => {
    const element = field(f, id);
    element.value = value;
    element.dispatchEvent(new Event('input'));
  };

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  it('au téléphone : onglets Français / العربية, une langue à la fois, avec alerte arabe incomplet', async () => {
    const f = await open('ADMIN', false);

    expect(root(f).querySelector('[role="tablist"]')).not.toBeNull();
    expect(field(f, 'about-title-fr').value).toBe('Une association d’étudiants.');
    expect(root(f).querySelector('#about-title-ar')).toBeNull();
    expect(root(f).querySelector('#about-tab-ar [role="img"]')).not.toBeNull();

    (root(f).querySelector('#about-tab-ar') as HTMLButtonElement).click();
    await wait(f);
    expect(field(f, 'about-presentation-ar').value).toBe('منظمة.');
    expect(root(f).querySelector('#about-title-fr')).toBeNull();
    expect(root(f).querySelector('#about-title-ar')!.getAttribute('dir')).toBe('rtl');
  });

  it('sur ordinateur : les deux langues côte à côte, sans onglets, avec « Voir sur le site »', async () => {
    const f = await open('ADMIN', true);

    expect(root(f).querySelector('[role="tablist"]')).toBeNull();
    expect(field(f, 'about-title-fr')).not.toBeNull();
    expect(field(f, 'about-title-ar')).not.toBeNull();
    expect(root(f).querySelector('#about-see-site')!.getAttribute('href')).toBe('/fr#about');
    expect(root(f).textContent).toContain('Les changements sont publiés immédiatement');
    expect(root(f).querySelector('#about-updated')!.textContent).toContain('Salou Camara');
  });

  it('enregistre la saisie complète (textes et missions dans l’ordre) et confirme', async () => {
    const f = await open('ADMIN', true);
    type(f, 'about-vision-fr', 'Nouvelle vision');

    (root(f).querySelector('#about-save') as HTMLButtonElement).click();
    await wait(f);

    const request = http.expectOne({ method: 'PUT', url: '/api/admin/about' });
    expect(request.request.body.version).toBe(4);
    expect(request.request.body.vision).toEqual({ fr: 'Nouvelle vision', ar: 'شباب متعلم.' });
    expect(request.request.body.missions).toEqual([
      { label: { fr: 'Lutter contre l’échec', ar: 'مكافحة الرسوب' } },
      { label: { fr: 'Promouvoir l’excellence', ar: '' } },
    ]);
    request.flush({ ...ABOUT, version: 5 });
    await wait(f);
    expect(root(f).querySelector('#about-message')!.textContent).toContain('à jour dans la minute');
  });

  it('affiche chaque erreur à côté de son champ sans rien perdre de la saisie (422)', async () => {
    const f = await open('ADMIN', true);
    type(f, 'about-title-fr', 'Mon titre');

    (root(f).querySelector('#about-save') as HTMLButtonElement).click();
    await wait(f);
    http.expectOne('/api/admin/about').flush(
      {
        title: 'Saisie invalide',
        errors: [
          { field: 'title.fr', message: '90 caractères au maximum' },
          {
            field: 'missions[1].label.fr',
            message: 'Le libellé français de la mission est obligatoire',
          },
        ],
      },
      { status: 422, statusText: 'Unprocessable' },
    );
    await wait(f);

    expect(root(f).querySelector('#about-title-fr-error')!.textContent).toContain('90 caractères');
    expect(root(f).querySelector('#about-error')!.textContent).toContain('rien n’a été enregistré');
    expect(root(f).textContent).toContain('Le libellé français de la mission est obligatoire');
    expect(field(f, 'about-title-fr').value).toBe('Mon titre');
  });

  it('propose de recharger après un conflit de version (409)', async () => {
    const f = await open('ADMIN', true);

    (root(f).querySelector('#about-save') as HTMLButtonElement).click();
    await wait(f);
    http.expectOne('/api/admin/about').flush(
      {
        title: 'Conflit de version',
        detail: 'Un autre utilisateur a modifié ce texte. Rechargez la page.',
        updatedBy: 'Cissé Yamodou',
        updatedAt: '2026-10-12T10:00:00Z',
      },
      { status: 409, statusText: 'Conflict' },
    );
    await wait(f);

    expect(root(f).querySelector('#about-error')!.textContent).toContain('Cissé Yamodou');
    (root(f).querySelector('#about-reload') as HTMLButtonElement).click();
    await wait(f);
    http.expectOne('/api/admin/about').flush({ ...ABOUT, version: 5 });
  });

  it('gère les missions : ajout, retrait, ordre et limite de huit', async () => {
    const f = await open('ADMIN', true);

    (root(f).querySelector('#mission-mission-1-down') as HTMLButtonElement).click();
    await wait(f);
    expect(field(f, 'mission-fr-mission-1')).not.toBeNull();
    const labels = () =>
      [...root(f).querySelectorAll<HTMLInputElement>('input[id^="mission-fr-"]')].map(
        (i) => i.value,
      );
    expect(labels()).toEqual(['Promouvoir l’excellence', 'Lutter contre l’échec']);

    (root(f).querySelector('#mission-remove-mission-1') as HTMLButtonElement).click();
    await wait(f);
    expect(labels()).toEqual(['Promouvoir l’excellence']);

    for (let i = 0; i < 10; i++) {
      (root(f).querySelector('#about-mission-add') as HTMLButtonElement).click();
      await wait(f);
    }
    expect(labels().length).toBe(8);
    expect(root(f).querySelector('#about-mission-add')!.getAttribute('aria-disabled')).toBe('true');
  });

  it('en lecture seule pour un éditeur : champs désactivés, ni enregistrer ni modifier les missions', async () => {
    const f = await open('EDITOR', true);

    expect(root(f).querySelector('#about-readonly')!.textContent).toContain('Lecture seule');
    expect(field(f, 'about-title-fr').disabled).toBe(true);
    expect(root(f).querySelector('#about-save')).toBeNull();
    expect(root(f).querySelector('#about-mission-add')).toBeNull();
    expect(root(f).querySelector('[id^="mission-remove-"]')).toBeNull();
  });

  it('montre l’erreur de chargement', async () => {
    simulateScreen(false);
    await TestBed.configureTestingModule({
      imports: [AboutPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(SessionService).user.set({
      id: 'u',
      name: 'S',
      initials: 'S',
      role: 'ADMIN',
      hasPassword: true,
    });
    const fixture = TestBed.createComponent(AboutPage);
    fixture.detectChanges();
    await wait(fixture);
    http
      .expectOne('/api/admin/about')
      .error(new ProgressEvent('error'), { status: 0 } as Partial<HttpErrorResponse>);
    await wait(fixture);
    expect(root(fixture).querySelector('#about-error')).not.toBeNull();
  });

  it('est accessible, au téléphone et sur ordinateur (axe)', async () => {
    await verifyAccessibility(root(await open('ADMIN', false)));
    TestBed.resetTestingModule();
    await verifyAccessibility(root(await open('EDITOR', true)));
  });
});
