import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTransloco, TranslocoService } from '@jsverse/transloco';
import { FINDINGS_EMPTY, FindingsDisplay } from '../../findings/findings.models';
import { verifyAccessibility } from '../../testing/axe';
import { DictionaryLoader } from '../../transloco-loader';
import { Findings } from './findings';

async function wait(fixture: ComponentFixture<unknown>) {
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

const PUBLISHED: FindingsDisplay = {
  title: 'En 2024-2025, aucun élève de Dafort n’a obtenu le brevet.',
  explanation: 'Nous avons répondu par des cours de soutien.',
  keyFigures: [
    { value: '0 %', label: 'de réussite au brevet' },
    { value: '14 %', label: 'au concours d’entrée au collège' },
  ],
  examResults: [
    { admitted: 57, total: 73, label: 'candidats admis au BEPC 2026', toConfirm: true },
    { admitted: 11, total: 34, label: 'candidats au bac admis en 2026', toConfirm: false },
  ],
  preview: false,
};

describe('Constat (bloc du site)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Findings],
      providers: [
        provideTransloco({
          config: { availableLangs: ['fr', 'ar'], defaultLang: 'fr', reRenderOnLangChange: true },
          loader: DictionaryLoader,
        }),
      ],
    });
  });

  async function create(findings: FindingsDisplay, language: 'fr' | 'ar' = 'fr') {
    const transloco = TestBed.inject(TranslocoService);
    transloco.setActiveLang(language);
    await new Promise<void>((resolve) => transloco.load(language).subscribe(() => resolve()));
    const fixture = TestBed.createComponent(Findings);
    fixture.componentRef.setInput('findings', findings);
    fixture.detectChanges();
    await wait(fixture);
    return fixture.nativeElement as HTMLElement;
  }

  it('affiche le titre, les grands chiffres, le texte et les résultats publiés (SC-001)', async () => {
    const page = await create(PUBLISHED);

    expect(page.querySelector('#findings-title')?.textContent).toContain('aucun élève de Dafort');
    const figures = page.querySelector('[data-testid="key-figures"]')!;
    expect(figures.textContent).toContain('0 %');
    expect(figures.textContent).toContain('14');
    expect(figures.textContent).toContain('au concours d’entrée au collège');
    expect(page.textContent).toContain('Nous avons répondu par des cours de soutien.');
    const results = page.querySelector('[data-testid="exam-results"]')!;
    expect(results.textContent).toContain('Les premiers résultats');
    expect(results.textContent).toContain('/ 34');
    expect(page.querySelector('a[href="#actions"]')?.textContent).toContain(
      'Voir toutes nos actions',
    );
  });

  it('un résultat à confirmer s’affiche entre crochets, sans compteur animé (US3-1, FR-007)', async () => {
    const page = await create(PUBLISHED);

    const number = page.querySelector('[data-to-confirm="true"]')!;
    expect(number.textContent?.replace(/\s+/g, ' ')).toContain('[57] / 73');
    expect(number.querySelector('[cjdCountUp], .cjd-count')).toBeNull();
    expect(page.textContent).toContain('nombre à confirmer'); // texte pour les lecteurs d'écran
    expect(page.textContent).toContain('57 sur 73');
  });

  it('rien de publié : repères visibles, chiffres et résultats masqués (FR-014)', async () => {
    const page = await create(FINDINGS_EMPTY);

    expect(page.querySelector('#findings-title')?.textContent).toContain('[À CONFIRMER]');
    expect(page.textContent).toContain('[À CONFIRMER]');
    expect(page.querySelector('[data-testid="key-figures"]')).toBeNull();
    expect(page.querySelector('[data-testid="exam-results"]')).toBeNull();
  });

  it('en arabe : repère arabe, textes fixes arabes, nombres de gauche à droite', async () => {
    const page = await create({ ...PUBLISHED, title: null }, 'ar');

    expect(page.querySelector('#findings-title')?.textContent).toContain('[بانتظار التأكيد]');
    expect(page.textContent).toContain('النتائج الأولى');
    expect(page.textContent).toContain('اطّلع على كل أنشطتنا');
    expect(page.querySelector('[data-to-confirm="true"]')?.getAttribute('dir')).toBe('ltr');
  });

  it('passe axe (WCAG 2.2 AA) en français et en arabe', async () => {
    await verifyAccessibility(await create(PUBLISHED));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [Findings],
      providers: [
        provideTransloco({
          config: { availableLangs: ['fr', 'ar'], defaultLang: 'fr', reRenderOnLangChange: true },
          loader: DictionaryLoader,
        }),
      ],
    });
    await verifyAccessibility(await create(PUBLISHED, 'ar'));
  });
});
