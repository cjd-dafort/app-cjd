import { beforeEach, describe, expect, it } from 'vitest';
import { PublicSettings } from '../../settings/settings.models';
import { verifyAccessibility } from '../../testing/axe';
import { configureTranslation, render } from '../../testing/render';
import { Support } from './support';

beforeEach(() => configureTranslation());

const SETTINGS: PublicSettings = {
  settings: {
    donation_bankily: { value: '22334455', display: '22 33 44 55' },
    donation_masrvi: { placeholder: '[NUMÉRO MASRVI]' },
    donation_beneficiary: { value: 'Association X' },
  },
};
const AUDIENCES = [{ key: 'PUBLIC', title: 'Grand public', text: 'Un texte.' }];

describe('Support (« Nous soutenir »)', () => {
  it('porte l’ancre `donation` ciblée par « Faire un don »', async () => {
    const { page } = await render(Support, { settings: SETTINGS, audiences: AUDIENCES });
    expect(page.querySelector('#donation')).not.toBeNull();
  });

  it('montre les numéros avec « Copier », le repère sans bouton, et le bénéficiaire', async () => {
    const { page } = await render(Support, { settings: SETTINGS, audiences: AUDIENCES });
    const bankily = page.querySelector('[data-testid="donation-bankily"]')!;
    expect(bankily.textContent).toContain('22 33 44 55');
    expect(bankily.querySelector('button')).not.toBeNull();
    const masrvi = page.querySelector('[data-testid="donation-masrvi"]')!;
    expect(masrvi.textContent).toContain('[NUMÉRO MASRVI]');
    expect(masrvi.querySelector('button')).toBeNull();
    expect(page.querySelector('[data-testid="donation-beneficiary"]')!.textContent).toContain(
      'Association X',
    );
  });

  it('affiche des repères, jamais de valeurs inventées, quand les paramètres manquent', async () => {
    const { page } = await render(Support, { settings: { settings: {} }, audiences: [] });
    expect(page.querySelector('[data-testid="donation-bankily"]')!.textContent).toContain(
      '[À CONFIRMER]',
    );
    expect(page.querySelector('[data-testid="donation-beneficiary"]')!.textContent).toContain(
      '[À CONFIRMER]',
    );
    expect(page.querySelector('button')).toBeNull();
  });

  it('présente les publics cibles et « Proposer un partenariat » vers le contact', async () => {
    const { page } = await render(Support, { settings: SETTINGS, audiences: AUDIENCES });
    expect(page.textContent).toContain('Grand public');
    const cta = page.querySelector('#support-partnership')!;
    expect(cta.getAttribute('href')).toBe('#contact');
    expect(cta.textContent).toContain('Proposer un partenariat');
  });

  it('est en arabe sans français (hors noms de services) et accessible (axe)', async () => {
    const { page } = await render(Support, { settings: SETTINGS, audiences: AUDIENCES }, 'ar');
    expect(page.querySelector('#support-partnership')!.textContent).toContain('اقترح شراكة');
    await verifyAccessibility(page);
    await verifyAccessibility(
      (await render(Support, { settings: SETTINGS, audiences: AUDIENCES })).page,
    );
  });
});
