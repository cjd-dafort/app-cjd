import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTransloco, TranslocoService } from '@jsverse/transloco';
import { DISPLAY_EMPTY, HeroDisplay } from '../../hero/hero.models';
import { Home } from '../../pages/home/home';
import { verifyAccessibility } from '../../testing/axe';
import { DictionaryLoader } from '../../transloco-loader';

async function wait(fixture: ComponentFixture<unknown>) {
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

const PHOTO = {
  src: '/media/2026/10/p-r1-960.jpg',
  srcsetWebp: '/media/p-480.webp 480w, /media/p-960.webp 960w',
  srcsetJpeg: '/media/p-480.jpg 480w, /media/p-960.jpg 960w',
  width: 960,
  height: 640,
  alt: 'Les membres du club avec des élèves',
  missingAlt: false,
};

const FR: HeroDisplay = {
  title: 'Aidons chaque élève de Dafort à réussir ses examens.',
  highlightedWord: 'réussir',
  intro: 'Depuis mai 2025, des étudiants bénévoles donnent des cours de soutien.',
  button1: 'Faire un don',
  button2: 'Devenir bénévole',
  photo: PHOTO,
  preview: false,
};

const AR: HeroDisplay = {
  title: 'لنساعد كل تلميذ في دافورت على النجاح',
  highlightedWord: 'النجاح',
  intro: 'منذ مايو 2025، يقدم طلاب متطوعون دروس دعم.',
  button1: 'تبرّع الآن',
  button2: 'انضم متطوعًا',
  photo: { ...PHOTO, alt: 'أعضاء النادي مع التلاميذ' },
  preview: false,
};

/** Couleur d'un jeton de `tokens.css` (`--color-or: #f5b400;`). */
function token(name: string): [number, number, number] {
  const css = readFileSync(join(process.cwd(), 'projects/ui/src/styles/tokens.css'), 'utf-8');
  const hex = new RegExp(`--color-${name}:\\s*#([0-9a-f]{6})`, 'i').exec(css)?.[1];
  if (!hex) {
    throw new Error(`Jeton --color-${name} introuvable`);
  }
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
}

/** Rapport de contraste WCAG 2 entre deux couleurs. */
function contrast(a: [number, number, number], b: [number, number, number]): number {
  const luminance = ([r, g, bl]: [number, number, number]) => {
    const [lr, lg, lb] = [r, g, bl].map((c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
  };
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/**
 * WCAG 2.2 AA pour l'accroche du site, en français et en arabe, avec photo, sans photo et sous le bandeau d'aperçu
 * (US4, SC-004). jsdom ne calcule pas les couleurs : les contrastes sont mesurés sur les jetons réellement utilisés par
 * les classes du rendu, et le parcours E2E les vérifie dans un vrai navigateur (`web/e2e/accroche.spec.ts`).
 */
describe('Accueil — accessibilité de l’accroche', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Home],
      providers: [
        provideTransloco({
          config: { availableLangs: ['fr', 'ar'], defaultLang: 'fr', reRenderOnLangChange: true },
          loader: DictionaryLoader,
        }),
      ],
    });
  });

  async function create(hero: HeroDisplay, language: 'fr' | 'ar') {
    const transloco = TestBed.inject(TranslocoService);
    transloco.setActiveLang(language);
    await new Promise<void>((resolve) => transloco.load(language).subscribe(() => resolve()));
    const fixture = TestBed.createComponent(Home);
    fixture.componentRef.setInput('lang', language);
    fixture.componentRef.setInput('hero', hero);
    fixture.detectChanges();
    await wait(fixture);
    return fixture.nativeElement as HTMLElement;
  }

  it('est accessible en français avec photo', async () => {
    await verifyAccessibility(await create(FR, 'fr'));
  });

  it('est accessible en arabe avec photo', async () => {
    await verifyAccessibility(await create(AR, 'ar'));
  });

  it('est accessible sans photo, en français et en arabe', async () => {
    await verifyAccessibility(await create({ ...FR, photo: null }, 'fr'));
    await verifyAccessibility(await create({ ...AR, photo: null }, 'ar'));
  });

  it('est accessible quand tout est encore un repère (rien de publié)', async () => {
    await verifyAccessibility(await create(DISPLAY_EMPTY, 'fr'));
    await verifyAccessibility(await create(DISPLAY_EMPTY, 'ar'));
  });

  it('est accessible sous le bandeau d’aperçu', async () => {
    const page = await create({ ...FR, preview: true }, 'fr');
    expect(page.querySelector('#banner-preview')?.getAttribute('role')).toBe('status');
    await verifyAccessibility(page);
    await verifyAccessibility(await create({ ...AR, preview: true }, 'ar'));
  });

  it('le mot en or reste lisible sur le fond bleu nuit (contraste ≥ 4,5:1)', async () => {
    const page = await create(FR, 'fr');
    const word = page.querySelector('#hero-highlighted-word')!;

    // Le rendu pose bien « text-or » sur un fond « bg-nuit » : ce sont ces deux jetons qui sont mesurés.
    expect(word.classList.contains('text-gold')).toBe(true);
    expect(word.closest('.bg-navy')).not.toBeNull();
    expect(contrast(token('gold'), token('navy'))).toBeGreaterThanOrEqual(4.5);
  });

  it('les boutons et le bandeau ont un texte lisible sur leur fond (contraste ≥ 4,5:1)', async () => {
    const page = await create({ ...FR, preview: true }, 'fr');

    expect(page.querySelector('#hero-button-principal')?.className).toContain('bg-gold');
    expect(page.querySelector('#hero-button-principal')?.className).toContain('text-navy');
    expect(page.querySelector('#banner-preview')?.className).toContain('bg-warning');
    expect(contrast(token('navy'), token('gold'))).toBeGreaterThanOrEqual(4.5); // bouton principal et bouton Publier
    expect(contrast(token('white'), token('warning'))).toBeGreaterThanOrEqual(4.5); // bandeau d'aperçu
    expect(contrast(token('white'), token('navy'))).toBeGreaterThanOrEqual(4.5); // texte courant sur fond nuit
  });
});
