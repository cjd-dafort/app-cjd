import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { verifierAccessibilite } from '../../testing/axe';
import { Parametres } from './parametres';
import { GroupeAdmin, ParametreAdmin, ParametresAdmin } from './parametres.models';

/** Laisse les promesses se résoudre, puis rafraîchit la vue (Angular sans zone.js). */
async function attendre(fixture: ComponentFixture<unknown>) {
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

function parametre(
  cle: string,
  type: ParametreAdmin['type'],
  reste: Partial<ParametreAdmin> = {},
): ParametreAdmin {
  const valeur = reste.valeur ?? null;
  const obligatoire = reste.obligatoire ?? true;
  return {
    cle,
    type,
    obligatoire,
    sensible: false,
    valeur,
    affichage: null,
    repere: obligatoire ? `[${cle.toUpperCase()}]` : '',
    aCompleter: obligatoire && !valeur,
    modifiePar: null,
    modifieLe: null,
    ...reste,
  };
}

function reponse(valeurs: Record<string, string | null> = {}): ParametresAdmin {
  const v = (cle: string) => valeurs[cle] ?? null;
  const groupes: GroupeAdmin[] = [
    {
      groupe: 'DONS',
      parametres: [
        parametre('don_bankily', 'TELEPHONE', {
          valeur: v('don_bankily'),
          repere: '[NUMÉRO BANKILY]',
        }),
        parametre('don_masrvi', 'TELEPHONE', {
          valeur: v('don_masrvi'),
          repere: '[NUMÉRO MASRVI]',
        }),
        parametre('don_beneficiaire', 'TEXTE', { valeur: v('don_beneficiaire') }),
      ],
    },
    {
      groupe: 'CONTACT',
      parametres: [
        parametre('tel_principal', 'TELEPHONE', { valeur: v('tel_principal') }),
        parametre('tel_secondaire', 'TELEPHONE', {
          obligatoire: false,
          valeur: v('tel_secondaire'),
        }),
        parametre('email_public', 'EMAIL', { valeur: v('email_public'), sensible: true }),
        parametre('siege_ar', 'TEXTE', { valeur: v('siege_ar') }),
      ],
    },
    {
      groupe: 'ASSOCIATION',
      parametres: [
        parametre('recepisse', 'TEXTE', { valeur: v('recepisse') }),
        parametre('logo', 'IMAGE', { valeur: v('logo'), sensible: true, repere: '[LOGO]' }),
      ],
    },
    {
      groupe: 'RESEAUX',
      parametres: [
        parametre('youtube', 'URL', { obligatoire: false, valeur: v('youtube') }),
        parametre('email_destinataire_messages', 'EMAIL', {
          valeur: v('email_destinataire_messages'),
          sensible: true,
        }),
      ],
    },
  ];
  const aCompleter = groupes.flatMap((g) => g.parametres).filter((p) => p.aCompleter).length;
  return { groupes, champsACompleter: aCompleter };
}

describe('Parametres', () => {
  let fixture: ComponentFixture<Parametres>;
  let http: HttpTestingController;
  let page: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Parametres],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Parametres);
    page = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  async function afficher(valeurs: Record<string, string | null> = {}) {
    http.expectOne('/api/admin/parametres').flush(reponse(valeurs));
    await attendre(fixture);
  }

  const champ = (cle: string) => page.querySelector<HTMLInputElement>('#champ-' + cle)!;

  async function saisir(cle: string, valeur: string) {
    const entree = champ(cle);
    entree.value = valeur;
    entree.dispatchEvent(new Event('input'));
    await attendre(fixture);
  }

  async function enregistrer() {
    page.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    await attendre(fixture);
  }

  it('affiche les sections dans l’ordre de la maquette, le badge et les repères', async () => {
    await afficher();

    const titres = [...page.querySelectorAll('h2')].map((h) =>
      h.textContent!.replace(/[▾▴]|À compléter/g, '').trim(),
    );
    expect(titres).toEqual([
      'Dons par mobile',
      'Contact',
      'Réseaux et notifications',
      'Association',
    ]);
    expect(page.querySelector('#badge-a-completer')!.textContent).toContain('9 champs à compléter');
    expect(page.querySelector('#repere-don_bankily')!.textContent).toContain(
      'Vide : le site affiche « [NUMÉRO BANKILY] ».',
    );
    expect(page.textContent).toContain('Chaîne YouTube'.replace('Chaîne ', '')); // libellé « YouTube » (facultatif)
    expect(page.textContent).toContain('(facultatif)');
  });

  it('n’envoie que les valeurs modifiées et met à jour le badge', async () => {
    await afficher();
    await saisir('don_bankily', '22 33 44 55');
    await enregistrer();

    const requete = http.expectOne('/api/admin/parametres');
    expect(requete.request.method).toBe('PUT');
    expect(requete.request.body).toEqual({ valeurs: { don_bankily: '22 33 44 55' } });
    requete.flush({
      parametres: [
        parametre('don_bankily', 'TELEPHONE', { valeur: '22334455', affichage: '22 33 44 55' }),
      ],
      champsACompleter: 8,
      avertissements: [],
    });
    await attendre(fixture);

    expect(page.textContent).toContain('Paramètres enregistrés.');
    expect(page.querySelector('#badge-a-completer')!.textContent).toContain('8 champs à compléter');
    expect(champ('don_bankily').value).toBe('22334455');
    expect(page.querySelector('#repere-don_bankily')).toBeNull();
  });

  it('n’appelle pas l’API quand rien n’a changé', async () => {
    await afficher();
    await enregistrer();

    expect(page.textContent).toContain('Aucune modification à enregistrer.');
  });

  it('affiche l’erreur 422 sous le bon champ, garde la saisie et place le focus', async () => {
    await afficher();
    await saisir('don_masrvi', '12 34');
    await saisir('don_beneficiaire', 'Club');
    await enregistrer();

    http.expectOne('/api/admin/parametres').flush(
      {
        status: 422,
        erreurs: [{ champ: 'don_masrvi', message: 'Le numéro doit contenir 8 chiffres' }],
      },
      { status: 422, statusText: 'Unprocessable Content' },
    );
    await attendre(fixture);
    await attendre(fixture);

    expect(page.querySelector('#erreur-don_masrvi')!.textContent).toContain(
      'Le numéro doit contenir 8 chiffres',
    );
    expect(champ('don_masrvi').getAttribute('aria-invalid')).toBe('true');
    expect(champ('don_masrvi').getAttribute('aria-describedby')).toContain('erreur-don_masrvi');
    // SC-006 : le reste de la saisie n'est pas perdu.
    expect(champ('don_masrvi').value).toBe('12 34');
    expect(champ('don_beneficiaire').value).toBe('Club');
    expect(page.querySelector('[role="alert"]')!.textContent).toContain('Rien n’a été enregistré');
    expect(document.activeElement).toBe(champ('don_masrvi'));
  });

  it('déplie la section repliée qui contient une erreur et y place le focus', async () => {
    await afficher();
    await saisir('don_masrvi', '12');
    page.querySelector<HTMLButtonElement>('[aria-controls="champs-DONS"]')!.click();
    await attendre(fixture);
    expect(page.querySelector('#champ-don_masrvi')).toBeNull();
    // Le champ modifié est dans la section repliée : la saisie est conservée dans le formulaire.
    await enregistrer();
    http.expectOne('/api/admin/parametres').flush(
      {
        status: 422,
        erreurs: [{ champ: 'don_masrvi', message: 'Le numéro doit contenir 8 chiffres' }],
      },
      { status: 422, statusText: 'Unprocessable Content' },
    );
    await attendre(fixture);
    await attendre(fixture);

    expect(page.querySelector('[aria-controls="champs-DONS"]')!.getAttribute('aria-expanded')).toBe(
      'true',
    );
    expect(document.activeElement).toBe(champ('don_masrvi'));
  });

  it('retire l’erreur d’un champ dès qu’on le corrige', async () => {
    await afficher();
    await saisir('don_masrvi', '12');
    await enregistrer();
    http.expectOne('/api/admin/parametres').flush(
      {
        status: 422,
        erreurs: [{ champ: 'don_masrvi', message: 'Le numéro doit contenir 8 chiffres' }],
      },
      { status: 422, statusText: 'Unprocessable Content' },
    );
    await attendre(fixture);
    expect(champ('don_masrvi').getAttribute('aria-invalid')).toBe('true');

    await saisir('don_masrvi', '22 33 44 55');

    expect(champ('don_masrvi').getAttribute('aria-invalid')).toBeNull();
    expect(page.querySelector('#erreur-don_masrvi')).toBeNull();
  });

  it('affiche les avertissements non bloquants après l’enregistrement', async () => {
    await afficher();
    await saisir('youtube', 'facebook.com/club');
    await enregistrer();
    http.expectOne('/api/admin/parametres').flush({
      parametres: [
        parametre('youtube', 'URL', { obligatoire: false, valeur: 'https://facebook.com/club' }),
      ],
      champsACompleter: 9,
      avertissements: [
        { champ: 'youtube', message: 'Ce lien ne semble pas être une page YouTube' },
      ],
    });
    await attendre(fixture);

    expect(page.textContent).toContain('Paramètres enregistrés.');
    expect(page.textContent).toContain('YouTube : Ce lien ne semble pas être une page YouTube');
  });

  it('a un seul bouton « Enregistrer », collant en bas, et des zones tactiles de 44 px', async () => {
    await afficher();

    const boutons = [...page.querySelectorAll('button[type="submit"]')];
    expect(boutons.length).toBe(1);
    expect(boutons[0].textContent).toContain('Enregistrer');
    expect(boutons[0].parentElement!.className).toContain('sticky');
    expect(boutons[0].className).toContain('min-h-12');
    expect(champ('don_bankily').className).toContain('min-h-12');
  });

  it('écrit les champs arabes de droite à gauche', async () => {
    await afficher();

    expect(champ('siege_ar').getAttribute('dir')).toBe('rtl');
    expect(champ('siege_ar').getAttribute('lang')).toBe('ar');
    expect(champ('don_bankily').getAttribute('dir')).toBeNull();
  });

  it('replie et déplie une section', async () => {
    await afficher();
    const bouton = page.querySelector<HTMLButtonElement>('[aria-controls="champs-DONS"]')!;

    bouton.click();
    await attendre(fixture);
    expect(page.querySelector('#champ-don_bankily')).toBeNull();
    expect(bouton.getAttribute('aria-expanded')).toBe('false');

    bouton.click();
    await attendre(fixture);
    expect(page.querySelector('#champ-don_bankily')).not.toBeNull();
  });

  it('n’affiche aucun badge quand tout est renseigné', async () => {
    await afficher({
      don_bankily: '22334455',
      don_masrvi: '22334455',
      don_beneficiaire: 'Club',
      tel_principal: '22334455',
      email_public: 'a@b.test',
      siege_ar: 'x',
      recepisse: 'x',
      email_destinataire_messages: 'a@b.test',
      logo: 'logo/x.png',
    });

    expect(page.querySelector('#badge-a-completer')).toBeNull();
  });

  it('affiche le logo actuel et le repère quand il manque', async () => {
    await afficher();
    expect(page.querySelector('img')).toBeNull();
    expect(page.querySelector('#repere-logo')!.textContent).toContain(
      'Vide : le site affiche « [LOGO] ».',
    );
    expect(page.querySelector('#champ-logo')!.getAttribute('accept')).toBe('image/png,image/jpeg');
  });

  it('téléverse le logo dès le choix du fichier, puis relit le compteur', async () => {
    await afficher();
    const entree = champ('logo');
    const fichier = new File([new Uint8Array([137, 80, 78, 71])], 'logo.png', {
      type: 'image/png',
    });
    Object.defineProperty(entree, 'files', { value: [fichier], configurable: true });
    entree.dispatchEvent(new Event('change'));
    await attendre(fixture);

    const envoi = http.expectOne('/api/admin/parametres/logo');
    expect(envoi.request.method).toBe('POST');
    expect((envoi.request.body as FormData).get('fichier')).toBeInstanceOf(File);
    envoi.flush(parametre('logo', 'IMAGE', { valeur: 'logo/abc.png', sensible: true }));
    await attendre(fixture);

    const relecture = reponse({ logo: 'logo/abc.png' });
    http.expectOne('/api/admin/parametres').flush(relecture);
    await attendre(fixture);

    expect(page.textContent).toContain('Logo remplacé.');
    expect(page.querySelector('img')!.getAttribute('src')).toBe('/media/logo/abc.png');
    expect(page.querySelector('#badge-a-completer')!.textContent).toContain('8 champs à compléter');
    expect(page.querySelector('#repere-logo')).toBeNull();
  });

  it('affiche le refus du logo et conserve l’ancien', async () => {
    await afficher({ logo: 'logo/ancien.png' });
    const entree = champ('logo');
    Object.defineProperty(entree, 'files', {
      value: [new File(['x'], 'faux.png')],
      configurable: true,
    });
    entree.dispatchEvent(new Event('change'));
    await attendre(fixture);

    http
      .expectOne('/api/admin/parametres/logo')
      .flush(
        { status: 422, detail: 'Le logo doit être une image PNG ou JPEG.' },
        { status: 422, statusText: 'Unprocessable Content' },
      );
    await attendre(fixture);
    await attendre(fixture);

    expect(page.querySelector('#erreur-logo')!.textContent).toContain(
      'Le logo doit être une image PNG ou JPEG.',
    );
    expect(page.querySelector('img')!.getAttribute('src')).toBe('/media/logo/ancien.png');
    expect(document.activeElement).toBe(champ('logo'));
  });

  it('explique à quoi sert l’adresse de réception des messages', async () => {
    await afficher();

    expect(
      page.querySelector('label[for="champ-email_destinataire_messages"]')!.textContent,
    ).toContain('Recevoir les messages du formulaire sur');
    expect(page.querySelector('#aide-email_destinataire_messages')!.textContent).toContain(
      'Une copie de chaque message est envoyée à cette adresse',
    );
    expect(champ('email_destinataire_messages').getAttribute('aria-describedby')).toContain(
      'aide-email_destinataire_messages',
    );
  });

  it('est accessible (axe)', async () => {
    await afficher();
    await verifierAccessibilite(page);
  });
});
