import { beforeEach, describe, expect, it } from 'vitest';
import { verifyAccessibility } from '../../testing/axe';
import { configureTranslation, render, settle } from '../../testing/render';
import { LanguageSwitch } from './language-switch';

beforeEach(() => {
  history.replaceState(null, '', location.pathname); // une ancre laissée par un autre test ne doit pas fuiter
  configureTranslation();
});

describe('LanguageSwitch', () => {
  afterEach(() => history.replaceState(null, '', location.pathname));

  it('indique la langue courante et mène à l’autre langue', async () => {
    const { page } = await render(LanguageSwitch, { lang: 'fr' });
    expect(page.querySelector('[aria-current]')!.textContent).toContain('FR');
    const link = page.querySelector('a')!;
    expect(link.getAttribute('href')).toBe('/ar');
    expect(link.getAttribute('lang')).toBe('ar');
    expect(link.textContent).toContain('عربي');
  });

  it('mène vers le français depuis la page arabe', async () => {
    const { page } = await render(LanguageSwitch, { lang: 'ar' }, 'ar');
    expect(page.querySelector('a')!.getAttribute('href')).toBe('/fr');
    expect(page.querySelector('a')!.textContent).toContain('Français');
  });

  it('conserve l’ancre courante, y compris quand elle change', async () => {
    history.replaceState(null, '', '#actions');
    const { fixture, page } = await render(LanguageSwitch, { lang: 'fr' });
    expect(page.querySelector('a')!.getAttribute('href')).toBe('/ar#actions');

    history.replaceState(null, '', '#about');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await settle(fixture);
    expect(page.querySelector('a')!.getAttribute('href')).toBe('/ar#about');
  });

  it('conserve le jeton d’aperçu au changement de langue', async () => {
    history.replaceState(null, '', '/fr?preview=abc.def');
    const { page } = await render(LanguageSwitch, { lang: 'fr' });
    expect(page.querySelector('a')!.getAttribute('href')).toBe('/ar?preview=abc.def');
  });

  it('est accessible (axe) et a des cibles d’au moins 44 px', async () => {
    const { page } = await render(LanguageSwitch, { lang: 'fr' });
    await verifyAccessibility(page);
    for (const element of page.querySelectorAll('a, [aria-current]')) {
      expect(element.className).toContain('min-h-11');
      expect(element.className).toContain('min-w-11');
    }
  });
});
