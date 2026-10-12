import { beforeEach, describe, expect, it } from 'vitest';
import { footerSections } from '../../pages/home/nav-sections';
import { PublicSettings } from '../../settings/settings.models';
import { verifyAccessibility } from '../../testing/axe';
import { configureTranslation, render } from '../../testing/render';
import { SiteFooter } from './site-footer';

beforeEach(() => configureTranslation());

const SETTINGS: PublicSettings = {
  settings: {
    name: { value: 'Club des Jeunes de Dafort' },
    registration_receipt: { value: 'AB 123' },
    main_phone: { value: '22334455', display: '22 33 44 55' },
    email_public: { value: 'contact@exemple.test' },
    facebook: { value: 'https://facebook.com/club' },
    linkedin: { value: 'http://linkedin.com/club' },
  },
};

const INPUTS = { settings: SETTINGS, sections: footerSections(), whatsappMessage: 'Bonjour' };

describe('SiteFooter', () => {
  it('affiche le nom, le récépissé, l’année en cours et les quatre liens', async () => {
    const { page } = await render(SiteFooter, INPUTS);
    expect(page.textContent).toContain('Club des Jeunes de Dafort');
    expect(page.textContent).toContain('Récépissé : AB 123');
    expect(page.textContent).toContain(`© ${new Date().getFullYear()} Club des Jeunes de Dafort`);
    const hrefs = [...page.querySelectorAll('nav a')].map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual(['#findings', '#actions', '#about', '#donation']);
  });

  it('ne montre que les réseaux renseignés, en https, plus WhatsApp et l’e-mail', async () => {
    const { page } = await render(SiteFooter, INPUTS);
    const links = [...page.querySelectorAll('ul')[0].querySelectorAll('a')].map((a) =>
      a.getAttribute('href'),
    );
    expect(links).toContain('https://facebook.com/club');
    expect(links).not.toContain('http://linkedin.com/club'); // http refusé
    expect(links).toContain('https://wa.me/22222334455?text=Bonjour');
    expect(links).toContain('mailto:contact@exemple.test');
    expect(page.querySelector('a[href="https://facebook.com/club"]')!.getAttribute('rel')).toBe(
      'noopener noreferrer',
    );
  });

  it('affiche des repères sans paramètres et masque les réseaux', async () => {
    const { page } = await render(SiteFooter, { ...INPUTS, settings: { settings: {} } });
    expect(page.textContent).toContain('[À CONFIRMER]');
    expect(page.textContent).not.toContain('Suivez-nous');
  });

  it('est accessible en français et en arabe (axe)', async () => {
    await verifyAccessibility((await render(SiteFooter, INPUTS)).page);
    await verifyAccessibility((await render(SiteFooter, INPUTS, 'ar')).page);
  });
});
