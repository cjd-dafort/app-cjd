import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTransloco, TranslocoService } from '@jsverse/transloco';
import { AFFICHAGE_VIDE, AffichageAccroche } from '../../accroche/accroche.models';
import { Accueil } from '../../pages/accueil/accueil';
import { verifierAccessibilite } from '../../testing/axe';
import { DictionnaireLoader } from '../../transloco-loader';

async function attendre(fixture: ComponentFixture<unknown>) {
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

const PHOTO = {
  src: '/media/2026/10/p-r1-960.jpg',
  srcsetWebp: '/media/p-480.webp 480w, /media/p-960.webp 960w',
  srcsetJpeg: '/media/p-480.jpg 480w, /media/p-960.jpg 960w',
  largeur: 960,
  hauteur: 640,
  alt: 'Les membres du club avec des élèves',
  altAbsente: false,
};

const FR: AffichageAccroche = {
  titre: 'Aidons chaque élève de Dafort à réussir ses examens.',
  motValeur: 'réussir',
  intro: 'Depuis mai 2025, des étudiants bénévoles donnent des cours de soutien.',
  bouton1: 'Faire un don',
  bouton2: 'Devenir bénévole',
  photo: PHOTO,
  apercu: false,
};

const AR: AffichageAccroche = {
  titre: 'لنساعد كل تلميذ في دافورت على النجاح',
  motValeur: 'النجاح',
  intro: 'منذ مايو 2025، يقدم طلاب متطوعون دروس دعم.',
  bouton1: 'تبرّع الآن',
  bouton2: 'انضم متطوعًا',
  photo: { ...PHOTO, alt: 'أعضاء النادي مع التلاميذ' },
  apercu: false,
};

/** Couleur d'un jeton de `tokens.css` (`--color-or: #f5b400;`). */
function jeton(nom: string): [number, number, number] {
  const css = readFileSync(join(process.cwd(), 'projects/ui/src/styles/tokens.css'), 'utf-8');
  const hex = new RegExp(`--color-${nom}:\\s*#([0-9a-f]{6})`, 'i').exec(css)?.[1];
  if (!hex) {
    throw new Error(`Jeton --color-${nom} introuvable`);
  }
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
}

/** Rapport de contraste WCAG 2 entre deux couleurs. */
function contraste(a: [number, number, number], b: [number, number, number]): number {
  const luminance = ([r, g, bl]: [number, number, number]) => {
    const [lr, lg, lb] = [r, g, bl].map((c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
  };
  const [clair, sombre] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (clair + 0.05) / (sombre + 0.05);
}

/**
 * WCAG 2.2 AA pour l'accroche du site, en français et en arabe, avec photo, sans photo et sous le bandeau d'aperçu
 * (US4, SC-004). jsdom ne calcule pas les couleurs : les contrastes sont mesurés sur les jetons réellement utilisés par
 * les classes du rendu, et le parcours E2E les vérifie dans un vrai navigateur (`web/e2e/accroche.spec.ts`).
 */
describe('Accueil — accessibilité de l’accroche', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Accueil],
      providers: [
        provideTransloco({
          config: { availableLangs: ['fr', 'ar'], defaultLang: 'fr', reRenderOnLangChange: true },
          loader: DictionnaireLoader,
        }),
      ],
    });
  });

  async function creer(accroche: AffichageAccroche, langue: 'fr' | 'ar') {
    const transloco = TestBed.inject(TranslocoService);
    transloco.setActiveLang(langue);
    await new Promise<void>((resolve) => transloco.load(langue).subscribe(() => resolve()));
    const fixture = TestBed.createComponent(Accueil);
    fixture.componentRef.setInput('lang', langue);
    fixture.componentRef.setInput('accroche', accroche);
    fixture.detectChanges();
    await attendre(fixture);
    return fixture.nativeElement as HTMLElement;
  }

  it('est accessible en français avec photo', async () => {
    await verifierAccessibilite(await creer(FR, 'fr'));
  });

  it('est accessible en arabe avec photo', async () => {
    await verifierAccessibilite(await creer(AR, 'ar'));
  });

  it('est accessible sans photo, en français et en arabe', async () => {
    await verifierAccessibilite(await creer({ ...FR, photo: null }, 'fr'));
    await verifierAccessibilite(await creer({ ...AR, photo: null }, 'ar'));
  });

  it('est accessible quand tout est encore un repère (rien de publié)', async () => {
    await verifierAccessibilite(await creer(AFFICHAGE_VIDE, 'fr'));
    await verifierAccessibilite(await creer(AFFICHAGE_VIDE, 'ar'));
  });

  it('est accessible sous le bandeau d’aperçu', async () => {
    const page = await creer({ ...FR, apercu: true }, 'fr');
    expect(page.querySelector('#bandeau-apercu')?.getAttribute('role')).toBe('status');
    await verifierAccessibilite(page);
    await verifierAccessibilite(await creer({ ...AR, apercu: true }, 'ar'));
  });

  it('le mot en or reste lisible sur le fond bleu nuit (contraste ≥ 4,5:1)', async () => {
    const page = await creer(FR, 'fr');
    const mot = page.querySelector('#accroche-mot-valeur')!;

    // Le rendu pose bien « text-or » sur un fond « bg-nuit » : ce sont ces deux jetons qui sont mesurés.
    expect(mot.classList.contains('text-or')).toBe(true);
    expect(mot.closest('.bg-nuit')).not.toBeNull();
    expect(contraste(jeton('or'), jeton('nuit'))).toBeGreaterThanOrEqual(4.5);
  });

  it('les boutons et le bandeau ont un texte lisible sur leur fond (contraste ≥ 4,5:1)', async () => {
    const page = await creer({ ...FR, apercu: true }, 'fr');

    expect(page.querySelector('#accroche-bouton-principal')?.className).toContain('bg-or');
    expect(page.querySelector('#accroche-bouton-principal')?.className).toContain('text-nuit');
    expect(page.querySelector('#bandeau-apercu')?.className).toContain('bg-or');
    expect(contraste(jeton('nuit'), jeton('or'))).toBeGreaterThanOrEqual(4.5); // bouton principal et bandeau
    expect(contraste(jeton('blanc'), jeton('nuit'))).toBeGreaterThanOrEqual(4.5); // texte courant sur fond nuit
  });
});
