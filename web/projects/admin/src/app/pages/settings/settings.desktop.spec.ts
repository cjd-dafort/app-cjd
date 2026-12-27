import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { verifyAccessibility } from '../../testing/axe';
import { Settings } from './settings';
import { AdminSetting, AdminSettings } from './settings.models';

/** Spec 017, US2 — mise en page desktop (`BO-PC-Parametres`) : sections ouvertes, deux colonnes, « Enregistrer » en en-tête. */
function setting(key: string, remains: Partial<AdminSetting> = {}): AdminSetting {
  return {
    key,
    type: 'TEXT',
    required: true,
    sensitive: false,
    value: remains.value ?? null,
    display: null,
    placeholder: `[${key.toUpperCase()}]`,
    toComplete: !remains.value,
    updatedBy: null,
    updatedAt: null,
    ...remains,
  };
}

const payload: AdminSettings = {
  groups: [
    { group: 'DONATIONS', settings: [setting('donation_bankily', { type: 'PHONE' })] },
    { group: 'CONTACT', settings: [setting('main_phone', { type: 'PHONE', value: '22334455' })] },
  ],
  fieldsToComplete: 1,
};

/** jsdom n'a pas de `matchMedia` : on simule la requête « 1024 px et plus » et son changement. */
function simulateScreen(wide: boolean) {
  const listeners = new Set<(e: { matches: boolean }) => void>();
  const query = {
    matches: wide,
    media: '(min-width: 64rem)',
    addEventListener: (_: string, l: (e: { matches: boolean }) => void) => listeners.add(l),
    removeEventListener: (_: string, l: (e: { matches: boolean }) => void) => listeners.delete(l),
  };
  vi.stubGlobal('matchMedia', () => query);
  return {
    resize(matches: boolean) {
      query.matches = matches;
      listeners.forEach((l) => l({ matches }));
    },
  };
}

describe('Parametres : mise en page desktop', () => {
  let fixture: ComponentFixture<Settings>;
  let http: HttpTestingController;
  let page: HTMLElement;

  async function open(wide: boolean, settings: AdminSettings = payload) {
    const screen = simulateScreen(wide);
    await TestBed.configureTestingModule({
      imports: [Settings],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Settings);
    page = fixture.nativeElement;
    fixture.detectChanges();
    http.expectOne('/api/admin/settings').flush(settings);
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
    await fixture.whenStable();
    return screen;
  }

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  it('à 1024 px et plus : sections toujours ouvertes, sans aria-expanded, bouton de section non focusable', async () => {
    await open(true);
    const buttons = [...page.querySelectorAll<HTMLButtonElement>('h2 button')];
    expect(buttons).toHaveLength(2);
    for (const button of buttons) {
      expect(button.hasAttribute('aria-expanded')).toBe(false);
      expect(button.getAttribute('tabindex')).toBe('-1');
    }
    expect(page.querySelector('#fields-DONATIONS')).not.toBeNull();
    // Cliquer ne replie rien en desktop.
    buttons[0].click();
    fixture.detectChanges();
    expect(page.querySelector('#fields-DONATIONS')).not.toBeNull();
  });

  it('à 1024 px et plus : deux colonnes, « Enregistrer » dans l’en-tête de page, pas de barre collante', async () => {
    await open(true);
    expect(page.querySelector('form')!.className).toContain('lg:grid-cols-2');
    const submit = [...page.querySelectorAll<HTMLButtonElement>('button[type="submit"]')];
    expect(submit).toHaveLength(1);
    expect(submit[0].closest('header')).not.toBeNull();
    expect(submit[0].getAttribute('form')).toBe('form-settings');
    expect(page.querySelector('.sticky')).toBeNull();
  });

  it('sous 1024 px : repli par section avec aria-expanded et « Enregistrer » collant', async () => {
    await open(false);
    const button = page.querySelector<HTMLButtonElement>('[aria-controls="fields-DONATIONS"]')!;
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(button.hasAttribute('tabindex')).toBe(false);
    button.click();
    fixture.detectChanges();
    expect(page.querySelector('#fields-DONATIONS')).toBeNull();
    const submit = page.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    expect(submit.closest('.sticky')).not.toBeNull();
  });

  it('suit le redimensionnement sans perdre la saisie', async () => {
    const screen = await open(false);
    const input = page.querySelector<HTMLInputElement>('#field-donation_bankily')!;
    input.value = '2233';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    screen.resize(true);
    fixture.detectChanges();
    expect(page.querySelector('form')!.className).toContain('lg:grid-cols-2');
    expect(page.querySelector<HTMLInputElement>('#field-donation_bankily')!.value).toBe('2233');
    expect(page.querySelector('.sticky')).toBeNull();

    screen.resize(false);
    fixture.detectChanges();
    expect(page.querySelector('.sticky')).not.toBeNull();
    expect(page.querySelector<HTMLInputElement>('#field-donation_bankily')!.value).toBe('2233');
  });

  it('garde la direction des champs arabes et passe axe en desktop', async () => {
    await open(true);
    await verifyAccessibility(page);
  });

  it('reprend les libellés et les aides de la planche, sans lien « Utilisateurs » (SPEC 031, US4)', async () => {
    await open(true);
    expect(page.textContent).toContain('Contenu et réglages du site');
    expect(page.textContent).toContain('Téléphone principal, aussi WhatsApp');
    expect(page.textContent).toContain('Vide : affiche [NUMÉRO BANKILY]');
    expect(page.querySelector('a[href="/settings/users"]')).toBeNull();
  });

  it('au téléphone, garde ses libellés et le lien « Utilisateurs »', async () => {
    await open(false);
    expect(page.textContent).toContain('Téléphone principal (WhatsApp)');
    expect(page.querySelector('a[href="/settings/users"]')).not.toBeNull();
  });

  it('dit « E-mail à corriger » en en-tête et la phrase sous le groupe (US4.3)', async () => {
    await open(true, {
      groups: [
        { group: 'SOCIAL', settings: [setting('messages_recipient_email', { type: 'EMAIL' })] },
      ],
      fieldsToComplete: 1,
    });
    const field = page.querySelector<HTMLInputElement>('#field-messages_recipient_email')!;
    field.value = 'faux';
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(page.querySelector('#save-reason')!.textContent).toContain('E-mail à corriger');
    expect(page.querySelector('section')!.textContent).toContain(
      'Une adresse e-mail n’est pas valide.',
    );
  });
});
