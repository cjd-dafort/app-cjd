import { verifyAccessibility } from '../testing/axe';
import { configureTranslation, render } from '../testing/render';
import { TransparencySection } from './transparency-section';
import { publicTransparency } from './transparency.testing';

describe('TransparencySection', () => {
  beforeEach(() => configureTranslation());

  const text = (page: HTMLElement) => page.textContent!.replace(/\s+/g, ' ');

  it('montre l’exercice, la part directe, les ressources, les dépenses, le restant, les bailleurs et la date', async () => {
    const { page } = await render(TransparencySection, { data: publicTransparency(), lang: 'fr' });
    expect(page.querySelector('h2#transparency-title')!.textContent).toContain('Où va l’argent');
    expect(text(page)).toContain('Texte d’introduction 2025-2026.');
    expect(page.querySelector('#transparency-direct')!.textContent!.replace(/\s+/g, ' ')).toContain(
      '83 %',
    );
    expect(page.querySelector('[role="img"]')!.getAttribute('aria-label')).toBe(
      'Ressources 2025-2026 : Dons 54 %, Subventions 33 %, Cotisations 13 %',
    );
    expect(text(page).replace(/ | /g, ' ')).toContain('760 000 MRU');
    expect(
      page.querySelector('#transparency-remaining')!.textContent!.replace(/\s+/g, ' '),
    ).toMatch(/182.000 MRU texte après le montant restant\./);
    expect(page.querySelector('#transparency-funders img')!.getAttribute('alt')).toBe('Bailleur A');
    expect(text(page)).toContain('Bailleur B');
    expect(text(page)).toContain('Et 27 dons de particuliers. Merci.');
    expect(text(page)).toContain('Bilan publié le 15 septembre 2026.');
    expect(text(page)).toContain('Les montants individuels des dons ne sont jamais publiés.');
    expect(page.querySelector('#transparency-full')!.getAttribute('href')).toBe('/fr/transparence');
    // Sur l'accueil, l'ancre reste sur la page affichée, aperçu compris (SPEC 027, FR-014).
    expect(page.querySelector('a[href$="#donation"]')!.getAttribute('href')).toBe('#donation');
    await verifyAccessibility(page);
  });

  it('sur la page « Transparence », « Faire un don » mène à l’accueil de la langue (SPEC 027, FR-014)', async () => {
    const { page } = await render(TransparencySection, {
      data: publicTransparency(),
      lang: 'ar',
      level: 1,
    });
    expect(page.querySelector('a[href="/ar#donation"]')).not.toBeNull();
  });

  it('sans montant restant : texte de repli ; un seul don au singulier', async () => {
    const { page } = await render(TransparencySection, {
      data: publicTransparency({ remaining: -2000, donationCount: 1, funders: [] }),
      lang: 'fr',
    });
    expect(page.querySelector('#transparency-remaining')!.textContent).toContain(
      'texte sans montant restant.',
    );
    expect(text(page)).toContain('Et 1 don de particulier. Merci.');
  });

  it('sans dépense : pas d’encart « 0 % aux élèves »', async () => {
    const data = publicTransparency({ expenses: { total: 0, parts: [] }, directShare: 0 });
    const { page } = await render(TransparencySection, { data, lang: 'fr' });
    expect(page.querySelector('#transparency-direct')).toBeNull();
    expect(page.textContent).toContain('Aucune dépense sur cet exercice.');
  });

  it('en arabe : libellés du dictionnaire arabe, chiffres latins, aucun texte français codé en dur', async () => {
    const { page } = await render(
      TransparencySection,
      { data: publicTransparency(), lang: 'ar' },
      'ar',
    );
    expect(page.querySelector('#transparency-title')!.textContent).toContain('أين تذهب الأموال');
    expect(text(page)).toContain('83 %');
    for (const label of [
      'Transparence financière',
      'Ressources',
      'Dépenses',
      'Faire un don',
      'Bilan complet',
      'Merci',
    ]) {
      expect(text(page)).not.toContain(label);
    }
    await verifyAccessibility(page);
  });

  it.each([
    [1, 'وتبرع واحد من فرد. شكرًا.'],
    [2, 'وتبرعان من أفراد. شكرًا.'],
    [5, 'و5 تبرعات من أفراد. شكرًا.'],
    [11, 'و11 تبرعًا من أفراد. شكرًا.'],
    [100, 'و100 تبرع من أفراد. شكرًا.'],
  ])('en arabe, %i don(s) : la phrase est accordée (US2-6, FR-014)', async (count, sentence) => {
    const data = publicTransparency({ donationCount: count });
    const { page } = await render(TransparencySection, { data, lang: 'ar' }, 'ar');
    expect(text(page)).toContain(sentence);
  });

  it('en arabe, aucun don : aucune phrase', async () => {
    const data = publicTransparency({ donationCount: 0 });
    const { page } = await render(TransparencySection, { data, lang: 'ar' }, 'ar');
    expect(text(page)).not.toContain('تبرعات من أفراد');
    expect(text(page)).not.toContain('شكرًا');
  });

  it('en arabe : libellés des planches, résumé ponctué en arabe, exercices isolés (US2-4, FR-007)', async () => {
    const base = publicTransparency();
    const data = publicTransparency({
      texts: { ...base.texts, intro: 'حصيلة السنة 2025-2026.' },
    });
    const { page } = await render(TransparencySection, { data, lang: 'ar' }, 'ar');
    for (const label of ['المصاريف', 'موّلونا هذه السنة', 'تبرّع الآن']) {
      expect(text(page)).toContain(label);
    }
    expect(page.querySelector('[role="img"]')!.getAttribute('aria-label')).toBe(
      'موارد \u20662025-2026\u2069: Dons 54 %، Subventions 33 %، Cotisations 13 %',
    );
    expect(text(page)).toContain('حصيلة السنة \u20662025-2026\u2069.');
  });

  it('sur la page dédiée : titre de niveau 1 et bouton d’impression', async () => {
    const { fixture, page } = await render(TransparencySection, {
      data: publicTransparency(),
      lang: 'fr',
      level: 1,
    });
    expect(page.querySelector('h1#transparency-title')).not.toBeNull();
    expect(page.querySelector('#transparency-full')).toBeNull();
    let printed = false;
    fixture.componentInstance.print.subscribe(() => (printed = true));
    (page.querySelector('#transparency-print') as HTMLButtonElement).click();
    expect(printed).toBe(true);
  });
});
