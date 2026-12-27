import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { verifyAccessibility } from '../../testing/axe';
import { UndoToast } from '../../shared/undo-toast';
import { Settings } from './settings';
import { AdminGroup, AdminSetting, AdminSettings } from './settings.models';

/** Laisse les promesses se résoudre, puis rafraîchit la vue (Angular sans zone.js). */
async function wait(fixture: ComponentFixture<unknown>) {
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

function setting(
  key: string,
  type: AdminSetting['type'],
  remains: Partial<AdminSetting> = {},
): AdminSetting {
  const value = remains.value ?? null;
  const required = remains.required ?? true;
  return {
    key,
    type,
    required,
    sensitive: false,
    value,
    display: null,
    placeholder: required ? `[${key.toUpperCase()}]` : '',
    toComplete: required && !value,
    updatedBy: null,
    updatedAt: null,
    ...remains,
  };
}

function response(values: Record<string, string | null> = {}): AdminSettings {
  const v = (key: string) => values[key] ?? null;
  const groups: AdminGroup[] = [
    {
      group: 'DONATIONS',
      settings: [
        setting('donation_bankily', 'PHONE', {
          value: v('donation_bankily'),
          placeholder: '[NUMÉRO BANKILY]',
        }),
        setting('donation_masrvi', 'PHONE', {
          value: v('donation_masrvi'),
          placeholder: '[NUMÉRO MASRVI]',
        }),
        setting('donation_beneficiary', 'TEXT', { value: v('donation_beneficiary') }),
      ],
    },
    {
      group: 'CONTACT',
      settings: [
        setting('main_phone', 'PHONE', { value: v('main_phone') }),
        setting('secondary_phone', 'PHONE', {
          required: false,
          value: v('secondary_phone'),
        }),
        setting('email_public', 'EMAIL', { value: v('email_public'), sensitive: true }),
        setting('headquarters_ar', 'TEXT', { value: v('headquarters_ar') }),
      ],
    },
    {
      group: 'ASSOCIATION',
      settings: [
        setting('registration_receipt', 'TEXT', { value: v('registration_receipt') }),
        setting('logo', 'IMAGE', { value: v('logo'), sensitive: true, placeholder: '[LOGO]' }),
      ],
    },
    {
      group: 'SOCIAL',
      settings: [
        setting('youtube', 'URL', { required: false, value: v('youtube') }),
        setting('messages_recipient_email', 'EMAIL', {
          value: v('messages_recipient_email'),
          sensitive: true,
        }),
      ],
    },
  ];
  const toComplete = groups.flatMap((g) => g.settings).filter((p) => p.toComplete).length;
  return { groups, fieldsToComplete: toComplete };
}

describe('Parametres', () => {
  let fixture: ComponentFixture<Settings>;
  let http: HttpTestingController;
  let page: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Settings],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Settings);
    page = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  async function display(values: Record<string, string | null> = {}) {
    http.expectOne('/api/admin/settings').flush(response(values));
    await wait(fixture);
  }

  const field = (key: string) => page.querySelector<HTMLInputElement>('#field-' + key)!;

  async function enter(key: string, value: string) {
    const entry = field(key);
    entry.value = value;
    entry.dispatchEvent(new Event('input'));
    await wait(fixture);
  }

  async function save() {
    page.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    await wait(fixture);
  }

  it('affiche les sections dans l’ordre de la maquette, le badge et les repères', async () => {
    await display();

    const titles = [...page.querySelectorAll('h2')].map((h) =>
      h.textContent!.replace(/[▾▴]|À compléter/g, '').trim(),
    );
    expect(titles).toEqual(['Dons par mobile', 'Contact', 'Réseaux sociaux', 'Association']);
    expect(page.querySelector('#badge-a-complete')!.textContent).toContain('9 champs à compléter');
    expect(page.querySelector('#placeholder-donation_bankily')!.textContent).toContain(
      'Vide : le site affiche « [NUMÉRO BANKILY] ».',
    );
    expect(page.textContent).toContain('Chaîne YouTube'.replace('Chaîne ', '')); // libellé « YouTube » (facultatif)
    expect(page.textContent).toContain('(facultatif)');
  });

  it('n’envoie que les valeurs modifiées et met à jour le badge', async () => {
    await display();
    await enter('donation_bankily', '22 33 44 55');
    await save();

    const httpRequest = http.expectOne('/api/admin/settings');
    expect(httpRequest.request.method).toBe('PUT');
    expect(httpRequest.request.body).toEqual({ values: { donation_bankily: '22 33 44 55' } });
    httpRequest.flush({
      settings: [
        setting('donation_bankily', 'PHONE', { value: '22334455', display: '22 33 44 55' }),
      ],
      fieldsToComplete: 8,
      warnings: [],
    });
    await wait(fixture);

    expect(page.textContent).toContain('Paramètres enregistrés.');
    expect(page.querySelector('#badge-a-complete')!.textContent).toContain('8 champs à compléter');
    expect(field('donation_bankily').value).toBe('22334455');
    expect(page.querySelector('#placeholder-donation_bankily')).toBeNull();
  });

  it('n’appelle pas l’API quand rien n’a changé', async () => {
    await display();
    await save();

    http.expectNone('/api/admin/settings');
  });

  const reason = () => page.querySelector('#save-reason')!.textContent!.trim();
  const submit = () => page.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const cancel = () => page.querySelector<HTMLButtonElement>('#settings-cancel')!;

  it('dit pourquoi « Enregistrer » est grisé, et ne le grise plus une fois la cause levée', async () => {
    await display();
    expect(reason()).toBe('Aucune modification');
    expect(submit().getAttribute('aria-disabled')).toBe('true');
    expect(submit().getAttribute('aria-describedby')).toBe('save-reason');

    await enter('email_public', 'club@');
    expect(reason()).toBe('E-mail à corriger');

    await enter('email_public', 'club@example.org');
    expect(reason()).toBe('');
    expect(submit().getAttribute('aria-disabled')).toBeNull();
    expect(submit().getAttribute('aria-describedby')).toBeNull();
  });

  it('« Annuler » rend les valeurs enregistrées et le dit', async () => {
    await display();
    await enter('donation_beneficiary', 'Autre nom');
    expect(page.querySelector('#unsaved')).not.toBeNull();
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(true);

    cancel().click();
    await wait(fixture);

    expect(field('donation_beneficiary').value).toBe('');
    expect(TestBed.inject(UndoToast).message()).toBe('Modifications annulées');
    expect(page.querySelector('#unsaved')).toBeNull();
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(false);
  });

  it('une valeur ramenée à celle enregistrée n’est plus une saisie à protéger', async () => {
    await display();
    await enter('donation_beneficiary', 'Autre nom');
    await enter('donation_beneficiary', '');

    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(false);
  });

  it('fait confirmer la fermeture de l’onglet tant que la saisie n’est pas enregistrée', async () => {
    await display();
    const leave = () => {
      const event = new Event('beforeunload', { cancelable: true });
      dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(leave()).toBe(false);

    await enter('donation_beneficiary', 'Autre nom');

    expect(leave()).toBe(true);
  });

  it('sur une panne du réseau, la saisie reste et protège toujours la sortie (FR-005)', async () => {
    await display();
    await enter('donation_beneficiary', 'Autre nom');

    submit().click();
    await wait(fixture);
    http.expectOne((r) => r.method !== 'GET').error(new ProgressEvent('error'), { status: 0 });
    await wait(fixture);

    expect(field('donation_beneficiary').value).toBe('Autre nom');
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(true);
  });

  it('affiche l’erreur 422 sous le bon champ, garde la saisie et place le focus', async () => {
    await display();
    await enter('donation_masrvi', '12 34');
    await enter('donation_beneficiary', 'Club');
    await save();

    http.expectOne('/api/admin/settings').flush(
      {
        status: 422,
        errors: [{ field: 'donation_masrvi', message: 'Le numéro doit contenir 8 chiffres' }],
      },
      { status: 422, statusText: 'Unprocessable Content' },
    );
    await wait(fixture);
    await wait(fixture);

    expect(page.querySelector('#error-donation_masrvi')!.textContent).toContain(
      'Le numéro doit contenir 8 chiffres',
    );
    expect(field('donation_masrvi').getAttribute('aria-invalid')).toBe('true');
    expect(field('donation_masrvi').getAttribute('aria-describedby')).toContain(
      'error-donation_masrvi',
    );
    // SC-006 : le reste de la saisie n'est pas perdu.
    expect(field('donation_masrvi').value).toBe('12 34');
    expect(field('donation_beneficiary').value).toBe('Club');
    expect(page.querySelector('[role="alert"]')!.textContent).toContain('Rien n’a été enregistré');
    expect(document.activeElement).toBe(field('donation_masrvi'));
  });

  it('déplie la section repliée qui contient une erreur et y place le focus', async () => {
    await display();
    await enter('donation_masrvi', '12');
    page.querySelector<HTMLButtonElement>('[aria-controls="fields-DONATIONS"]')!.click();
    await wait(fixture);
    expect(page.querySelector('#field-donation_masrvi')).toBeNull();
    // Le champ modifié est dans la section repliée : la saisie est conservée dans le formulaire.
    await save();
    http.expectOne('/api/admin/settings').flush(
      {
        status: 422,
        errors: [{ field: 'donation_masrvi', message: 'Le numéro doit contenir 8 chiffres' }],
      },
      { status: 422, statusText: 'Unprocessable Content' },
    );
    await wait(fixture);
    await wait(fixture);

    expect(
      page.querySelector('[aria-controls="fields-DONATIONS"]')!.getAttribute('aria-expanded'),
    ).toBe('true');
    expect(document.activeElement).toBe(field('donation_masrvi'));
  });

  it('retire l’erreur d’un champ dès qu’on le corrige', async () => {
    await display();
    await enter('donation_masrvi', '12');
    await save();
    http.expectOne('/api/admin/settings').flush(
      {
        status: 422,
        errors: [{ field: 'donation_masrvi', message: 'Le numéro doit contenir 8 chiffres' }],
      },
      { status: 422, statusText: 'Unprocessable Content' },
    );
    await wait(fixture);
    expect(field('donation_masrvi').getAttribute('aria-invalid')).toBe('true');

    await enter('donation_masrvi', '22 33 44 55');

    expect(field('donation_masrvi').getAttribute('aria-invalid')).toBeNull();
    expect(page.querySelector('#error-donation_masrvi')).toBeNull();
  });

  it('affiche les avertissements non bloquants après l’enregistrement', async () => {
    await display();
    await enter('youtube', 'facebook.com/club');
    await save();
    http.expectOne('/api/admin/settings').flush({
      settings: [
        setting('youtube', 'URL', { required: false, value: 'https://facebook.com/club' }),
      ],
      fieldsToComplete: 9,
      warnings: [{ field: 'youtube', message: 'Ce lien ne semble pas être une page YouTube' }],
    });
    await wait(fixture);

    expect(page.textContent).toContain('Paramètres enregistrés.');
    expect(page.textContent).toContain('YouTube : Ce lien ne semble pas être une page YouTube');
  });

  it('a un seul bouton « Enregistrer », collant en bas, et des zones tactiles de 44 px', async () => {
    await display();

    const buttons = [...page.querySelectorAll('button[type="submit"]')];
    expect(buttons.length).toBe(1);
    expect(buttons[0].textContent).toContain('Enregistrer');
    expect(buttons[0].closest('.sticky')).not.toBeNull();
    expect(buttons[0].className).toContain('min-h-12');
    expect(field('donation_bankily').className).toContain('min-h-12');
  });

  it('écrit les champs arabes de droite à gauche', async () => {
    await display();

    expect(field('headquarters_ar').getAttribute('dir')).toBe('rtl');
    expect(field('headquarters_ar').getAttribute('lang')).toBe('ar');
    expect(field('donation_bankily').getAttribute('dir')).toBeNull();
  });

  it('replie et déplie une section', async () => {
    await display();
    const button = page.querySelector<HTMLButtonElement>('[aria-controls="fields-DONATIONS"]')!;

    button.click();
    await wait(fixture);
    expect(page.querySelector('#field-donation_bankily')).toBeNull();
    expect(button.getAttribute('aria-expanded')).toBe('false');

    button.click();
    await wait(fixture);
    expect(page.querySelector('#field-donation_bankily')).not.toBeNull();
  });

  it('n’affiche aucun badge quand tout est renseigné', async () => {
    await display({
      donation_bankily: '22334455',
      donation_masrvi: '22334455',
      donation_beneficiary: 'Club',
      main_phone: '22334455',
      email_public: 'a@b.test',
      headquarters_ar: 'x',
      registration_receipt: 'x',
      messages_recipient_email: 'a@b.test',
      logo: 'logo/x.png',
    });

    expect(page.querySelector('#badge-a-complete')).toBeNull();
  });

  it('affiche le logo actuel et le repère quand il manque', async () => {
    await display();
    expect(page.querySelector('img')).toBeNull();
    expect(page.querySelector('#placeholder-logo')!.textContent).toContain(
      'Vide : le site affiche « [LOGO] ».',
    );
    expect(page.querySelector('#field-logo')!.getAttribute('accept')).toBe('image/png,image/jpeg');
  });

  it('téléverse le logo dès le choix du fichier, puis relit le compteur', async () => {
    await display();
    const entry = field('logo');
    const file = new File([new Uint8Array([137, 80, 78, 71])], 'logo.png', {
      type: 'image/png',
    });
    Object.defineProperty(entry, 'files', { value: [file], configurable: true });
    entry.dispatchEvent(new Event('change'));
    await wait(fixture);

    const upload = http.expectOne('/api/admin/settings/logo');
    expect(upload.request.method).toBe('POST');
    expect((upload.request.body as FormData).get('file')).toBeInstanceOf(File);
    upload.flush(setting('logo', 'IMAGE', { value: 'logo/abc.png', sensitive: true }));
    await wait(fixture);

    const review = response({ logo: 'logo/abc.png' });
    http.expectOne('/api/admin/settings').flush(review);
    await wait(fixture);

    expect(page.textContent).toContain('Logo remplacé.');
    expect(page.querySelector('img')!.getAttribute('src')).toBe('/media/logo/abc.png');
    expect(page.querySelector('#badge-a-complete')!.textContent).toContain('8 champs à compléter');
    expect(page.querySelector('#placeholder-logo')).toBeNull();
  });

  it('affiche le refus du logo et conserve l’ancien', async () => {
    await display({ logo: 'logo/ancien.png' });
    const entry = field('logo');
    Object.defineProperty(entry, 'files', {
      value: [new File(['x'], 'fake.png')],
      configurable: true,
    });
    entry.dispatchEvent(new Event('change'));
    await wait(fixture);

    http
      .expectOne('/api/admin/settings/logo')
      .flush(
        { status: 422, detail: 'Le logo doit être une image PNG ou JPEG.' },
        { status: 422, statusText: 'Unprocessable Content' },
      );
    await wait(fixture);
    await wait(fixture);

    expect(page.querySelector('#error-logo')!.textContent).toContain(
      'Le logo doit être une image PNG ou JPEG.',
    );
    expect(page.querySelector('img')!.getAttribute('src')).toBe('/media/logo/ancien.png');
    expect(document.activeElement).toBe(field('logo'));
  });

  it('explique à quoi sert l’adresse de réception des messages', async () => {
    await display();

    expect(
      page.querySelector('label[for="field-messages_recipient_email"]')!.textContent,
    ).toContain('Recevoir les messages du formulaire sur');
    expect(page.querySelector('#help-messages_recipient_email')!.textContent).toContain(
      'Une copie de chaque message est envoyée à cette adresse',
    );
    expect(field('messages_recipient_email').getAttribute('aria-describedby')).toContain(
      'help-messages_recipient_email',
    );
  });

  it('au téléphone, déplie la section qui affiche le champ en erreur', async () => {
    await display();
    await enter('messages_recipient_email', 'club@');
    const toggle = field('messages_recipient_email')
      .closest('section')!
      .querySelector<HTMLButtonElement>('button[aria-expanded]')!;
    toggle.click();
    await wait(fixture);
    expect(field('messages_recipient_email')).toBeNull();

    await save();
    await wait(fixture);

    expect(document.activeElement).toBe(field('messages_recipient_email'));
  });

  it('est accessible (axe)', async () => {
    await display();
    await verifyAccessibility(page);
  });
});
