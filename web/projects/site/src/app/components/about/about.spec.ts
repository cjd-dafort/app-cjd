import { beforeEach, describe, expect, it } from 'vitest';
import { ABOUT_EMPTY, AboutDisplay } from '../../about/about.models';
import { PublicSettings } from '../../settings/settings.models';
import { verifyAccessibility } from '../../testing/axe';
import { configureTranslation, render } from '../../testing/render';
import { About, formatDate } from './about';

beforeEach(() => configureTranslation());

const ABOUT: AboutDisplay = {
  title: 'Une association d’étudiants.',
  presentation: 'Une organisation communautaire.',
  vision: 'Une jeunesse instruite.',
  actionArea: 'Dafort et Nouakchott',
  missions: ['Lutter contre l’échec scolaire', 'Promouvoir l’excellence'],
};
const SETTINGS: PublicSettings = {
  settings: {
    creation_date: { value: '2025-05-13' },
    headquarters: { value: 'Nouakchott' },
    registration_receipt: { value: 'AB 123' },
  },
};
const INPUTS = { about: ABOUT, settings: SETTINGS, lang: 'fr' };

describe('About (« Qui sommes-nous »)', () => {
  it('porte l’ancre `about` et montre titre, présentation, vision et missions', async () => {
    const { page } = await render(About, INPUTS);
    expect(page.querySelector('#about')).not.toBeNull();
    for (const text of [ABOUT.title!, ABOUT.presentation!, ABOUT.vision!]) {
      expect(page.textContent).toContain(text);
    }
    expect(
      [...page.querySelectorAll('[data-testid="missions"] li')].map((li) => li.textContent!.trim()),
    ).toEqual(ABOUT.missions);
  });

  it('montre la fiche : création mise en forme, siège, récépissé (paramètres) et zone d’action', async () => {
    const { page } = await render(About, INPUTS);
    const fiche = page.querySelector('[data-testid="fiche"]')!.textContent!;
    expect(fiche).toContain('13 mai 2025');
    expect(fiche).toContain('Nouakchott');
    expect(fiche).toContain('AB 123');
    expect(fiche).toContain('Dafort et Nouakchott');
  });

  it('met un repère pour le titre, la présentation et la vision vides, et masque le facultatif', async () => {
    const { page } = await render(About, {
      ...INPUTS,
      about: ABOUT_EMPTY,
      settings: { settings: {} },
    });
    expect(page.querySelectorAll('h2, p, blockquote p').length).toBeGreaterThan(0);
    expect(page.textContent).toContain('[À CONFIRMER]');
    expect(page.querySelector('[data-testid="missions"]')).toBeNull();
    expect(page.querySelector('[data-testid="fiche"]')!.textContent).not.toContain('Zone d’action');
  });

  it('ne montre pas de français sur la page arabe quand une mission n’a pas de traduction', async () => {
    const arabic: AboutDisplay = {
      ...ABOUT,
      title: 'جمعية طلابية.',
      presentation: 'منظمة.',
      vision: 'شباب متعلم.',
      actionArea: null,
      missions: ['مكافحة الرسوب'],
    };
    const { page } = await render(About, { ...INPUTS, about: arabic, lang: 'ar' }, 'ar');
    expect(page.querySelectorAll('[data-testid="missions"] li').length).toBe(1);
    expect(page.querySelector('h2')!.textContent).toContain('جمعية');
  });

  it('formate la date dans la langue, en chiffres occidentaux en arabe', () => {
    expect(formatDate('2025-05-13', 'fr')).toBe('13 mai 2025');
    expect(formatDate('2025-05-13', 'ar')).toMatch(/2025/);
    expect(formatDate('n’importe quoi', 'fr')).toBeNull();
    expect(formatDate(null, 'fr')).toBeNull();
  });

  it('a une région au nom fixe et est accessible en français et en arabe (axe)', async () => {
    const { page } = await render(About, INPUTS);
    expect(page.querySelector('#about')!.getAttribute('aria-label')).toBe('Qui sommes-nous ?');
    await verifyAccessibility(page);
    await verifyAccessibility((await render(About, { ...INPUTS, lang: 'ar' }, 'ar')).page);
  });
});
