import { beforeEach, describe, expect, it, vi } from 'vitest';
import { navSections } from '../../pages/home/nav-sections';
import { verifyAccessibility } from '../../testing/axe';
import { configureTranslation, render, settle } from '../../testing/render';
import { SiteHeader } from './site-header';

beforeEach(() => configureTranslation());

const INPUTS = { lang: 'fr', sections: navSections(false), logo: null };

const toggle = (page: HTMLElement) =>
  page.querySelector<HTMLElement>('[aria-controls="site-menu"]')!;
/** État annoncé par le navigateur : celui de l'élément natif, pas une copie. */
const expanded = (page: HTMLElement) => page.querySelector('details')!.open;

describe('SiteHeader', () => {
  it('propose la navigation, « Faire un don » et le lien d’évitement', async () => {
    const { page } = await render(SiteHeader, INPUTS);
    const hrefs = [...page.querySelectorAll('nav a')].map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual(
      expect.arrayContaining(['#findings', '#actions', '#about', '#team', '#contact', '#donation']),
    );
    expect(page.querySelector('a[href="#main"]')?.textContent).toContain('Aller au contenu');
    expect(page.querySelector('header a[href="#donation"]')).not.toBeNull();
  });

  it('isole le sigle du sens de lecture arabe (SPEC 008, FR-001)', async () => {
    const { page } = await render(SiteHeader, INPUTS);
    expect(page.querySelector('header bdi[dir="ltr"]')?.textContent).toBe('C.J.D.');
  });

  it('n’a aucun lien vers « Transparence » sans bilan publié', async () => {
    const { page } = await render(SiteHeader, INPUTS);
    expect(page.querySelector('a[href="#transparency"]')).toBeNull();
    const withBalance = await render(SiteHeader, { ...INPUTS, sections: navSections(true) });
    expect(withBalance.page.querySelector('a[href="#transparency"]')).not.toBeNull();
  });

  it('avec JavaScript : menu fermé, bouton présent et en-tête collé en haut (SPEC 027, FR-004)', async () => {
    const { page } = await render(SiteHeader, INPUTS);
    expect(page.querySelector('#site-menu')!.classList.contains('hidden')).toBe(true);
    expect(toggle(page).classList.contains('inline-flex')).toBe(true);
    expect(page.querySelector('details')!.open).toBe(false);
    expect(page.querySelector('header')!.classList.contains('sticky')).toBe(true);
  });

  it('ouvre et ferme le menu, et l’annonce (SPEC 029, FR-007)', async () => {
    const { fixture, page } = await render(SiteHeader, INPUTS);
    const button = toggle(page);
    expect(expanded(page)).toBe(false);
    expect(button.getAttribute('aria-controls')).toBe('site-menu');
    button.click();
    await settle(fixture);
    expect(expanded(page)).toBe(true);
    expect(page.querySelector('#site-menu')!.classList.contains('hidden')).toBe(false);
    expect(button.getAttribute('aria-label')).toBe('Fermer le menu');
    button.click();
    await settle(fixture);
    expect(expanded(page)).toBe(false);
    expect(page.querySelector('#site-menu')!.classList.contains('hidden')).toBe(true);
    expect(button.getAttribute('aria-label')).toBe('Menu');
  });

  it('reprend un menu ouvert avant le démarrage du composant (SPEC 029, US2.1 et US2.3)', async () => {
    const early = vi.spyOn(HTMLDetailsElement.prototype, 'open', 'get').mockReturnValue(true);
    try {
      const { fixture, page } = await render(SiteHeader, INPUTS);
      await settle(fixture);
      expect(page.querySelector('#site-menu')!.classList.contains('hidden')).toBe(false);
      expect(toggle(page).getAttribute('aria-label')).toBe('Fermer le menu');
    } finally {
      early.mockRestore();
    }
  });

  it('ferme le menu par Échap et rend le focus au bouton', async () => {
    const { fixture, page } = await render(SiteHeader, INPUTS);
    document.body.appendChild(page);
    const button = toggle(page);
    button.click();
    await settle(fixture);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await settle(fixture);
    expect(expanded(page)).toBe(false);
    expect(document.activeElement).toBe(button);
    page.remove();
  });

  it('ferme le menu au choix d’un lien et au clic extérieur', async () => {
    const { fixture, page } = await render(SiteHeader, INPUTS);
    document.body.appendChild(page);
    const button = toggle(page);
    button.click();
    await settle(fixture);
    (page.querySelector('#site-menu a') as HTMLAnchorElement).click();
    await settle(fixture);
    expect(expanded(page)).toBe(false);

    button.click();
    await settle(fixture);
    document.body.click();
    await settle(fixture);
    expect(expanded(page)).toBe(false);
    page.remove();
  });

  it('montre le logo quand il existe, sans lui donner de texte alternatif redondant', async () => {
    const { page } = await render(SiteHeader, { ...INPUTS, logo: '/media/logo.png' });
    const logo = page.querySelector('img')!;
    expect(logo.getAttribute('src')).toBe('/media/logo.png');
    expect(logo.getAttribute('alt')).toBe('');
  });

  it('est accessible en français et en arabe (axe)', async () => {
    await verifyAccessibility((await render(SiteHeader, INPUTS)).page);
    await verifyAccessibility((await render(SiteHeader, { ...INPUTS, lang: 'ar' }, 'ar')).page);
  });
});
