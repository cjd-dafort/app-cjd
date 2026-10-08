import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Connexion } from './connexion';

/** Laisse les promesses se résoudre, puis rafraîchit la vue (Angular sans zone.js). */
async function attendre(fixture: ComponentFixture<unknown>) {
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

describe('Connexion', () => {
  let fixture: ComponentFixture<Connexion>;
  let http: HttpTestingController;
  let page: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Connexion],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Connexion);
    page = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  function saisir(adresse: string) {
    const champ = page.querySelector<HTMLInputElement>('#email')!;
    champ.value = adresse;
    champ.dispatchEvent(new Event('input'));
  }

  async function valider() {
    page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await attendre(fixture);
  }

  it('affiche le formulaire de la maquette', () => {
    expect(page.querySelector('h1')!.textContent).toContain('Connexion');
    expect(page.textContent).toContain('Backoffice du C.J.D');
    expect(page.textContent).toContain('Accès réservé aux membres du bureau.');
    expect(page.querySelector('button[type=submit]')!.textContent).toContain('Recevoir un lien de connexion');
  });

  it('accessibilité : le champ a un libellé, un type e-mail et une autocomplétion', () => {
    const champ = page.querySelector<HTMLInputElement>('#email')!;
    expect(page.querySelector('label[for=email]')!.textContent).toContain('Adresse e-mail');
    expect(champ.type).toBe('email');
    expect(champ.autocomplete).toBe('email');
    // zones tactiles d'au moins 44 px (min-h-11 = 44 px, min-h-12 = 48 px)
    expect(champ.className).toMatch(/min-h-1[12]/);
    expect(page.querySelector('button[type=submit]')!.className).toMatch(/min-h-1[12]/);
  });

  it('envoie l\'adresse puis affiche « Vérifiez votre boîte e-mail »', async () => {
    saisir('  prenom@exemple.com ');
    await valider();

    const requete = http.expectOne('/api/auth/lien');
    expect(requete.request.body).toEqual({ email: 'prenom@exemple.com' });
    requete.flush({ message: 'ok' }, { status: 202, statusText: 'Accepted' });
    await attendre(fixture);

    const etat = page.querySelector('[role=status]')!;
    expect(etat.textContent).toContain('Vérifiez votre boîte e-mail');
    expect(etat.textContent).toContain('Il est valable 15 minutes.');
    expect(page.querySelector('form')).toBeNull();
  });

  it('« Utiliser une autre adresse » ramène au formulaire', async () => {
    saisir('prenom@exemple.com');
    await valider();
    http.expectOne('/api/auth/lien').flush({}, { status: 202, statusText: 'Accepted' });
    await attendre(fixture);

    page.querySelector<HTMLButtonElement>('[role=status] button')!.click();
    await attendre(fixture);

    expect(page.querySelector('form')).not.toBeNull();
  });

  it('refuse une adresse vide sans appeler l\'API', async () => {
    await valider();
    http.expectNone('/api/auth/lien');
    expect(page.querySelector('[role=alert]')!.textContent).toContain('Saisissez votre adresse e-mail.');
    expect(page.querySelector('#email')!.getAttribute('aria-invalid')).toBe('true');
  });

  it('affiche un message clair quand la limite est atteinte (429)', async () => {
    saisir('prenom@exemple.com');
    await valider();
    http.expectOne('/api/auth/lien').flush(null, { status: 429, statusText: 'Too Many Requests' });
    await attendre(fixture);

    expect(page.querySelector('[role=alert]')!.textContent).toContain('Trop de tentatives');
    expect(page.querySelector('form')).not.toBeNull();
  });
});
