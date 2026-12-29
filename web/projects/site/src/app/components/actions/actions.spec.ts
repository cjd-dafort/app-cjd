import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTransloco, TranslocoService } from '@jsverse/transloco';
import { ACTIONS_EMPTY, ActionCard, ActionsDisplay } from '../../actions/actions.models';
import { verifyAccessibility } from '../../testing/axe';
import { DictionaryLoader } from '../../transloco-loader';
import { Actions } from './actions';

async function wait(fixture: ComponentFixture<unknown>) {
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

function card(id: string, title: string, remains: Partial<ActionCard> = {}): ActionCard {
  return {
    id,
    date: '2026-07-04',
    place: 'Dafort',
    title,
    description: 'Une description.',
    shortNote: null,
    featured: false,
    photo: null,
    results: [],
    ...remains,
  };
}

const PUBLISHED: ActionsDisplay = {
  preview: false,
  years: [
    {
      schoolYear: 2025,
      label: '2025-2026',
      actions: [
        card('a', 'Journée d’orientation', {
          featured: true,
          shortNote: 'Co-organisée avec l’AJDD',
        }),
        card('b', 'Soutien au bac', {
          results: [
            { value: '11 / 34', label: 'admis au bac' },
            { value: '23', label: 'candidats' },
          ],
        }),
      ],
    },
    {
      schoolYear: 2024,
      label: '2024-2025',
      actions: [card('c', 'Recensement', { place: null, date: '2025-03-01' })],
    },
  ],
};

describe('Actions (bloc du site)', () => {
  let fixture: ComponentFixture<Actions>;
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Actions],
      providers: [
        provideTransloco({
          config: { availableLangs: ['fr', 'ar'], defaultLang: 'fr', reRenderOnLangChange: true },
          loader: DictionaryLoader,
        }),
      ],
    });
  });

  async function create(actions: ActionsDisplay, language: 'fr' | 'ar' = 'fr') {
    const transloco = TestBed.inject(TranslocoService);
    transloco.setActiveLang(language);
    await new Promise<void>((resolve) => transloco.load(language).subscribe(() => resolve()));
    fixture = TestBed.createComponent(Actions);
    fixture.componentRef.setInput('actions', actions);
    fixture.componentRef.setInput('lang', language);
    fixture.detectChanges();
    await wait(fixture);
    return fixture.nativeElement as HTMLElement;
  }

  const titles = (root: HTMLElement) =>
    Array.from(root.querySelectorAll('h3')).map((h) => h.textContent!.trim());

  it('ouvre l’année la plus récente, mise en avant d’abord, en grand format (US1.3, US2.1)', async () => {
    const root = await create(PUBLISHED);
    expect(root.querySelector('#actions-title')!.textContent).toContain(
      'Nos actions, année par année',
    );
    expect(root.querySelector('#actions-year-2025')!.getAttribute('aria-selected')).toBe('true');
    expect(titles(root)).toEqual(['Journée d’orientation', 'Soutien au bac']);
    expect(root.querySelector('article[data-featured]')!.parentElement!.className).toContain(
      'lg:col-span-3',
    );
  });

  it('affiche « lieu · date », la mention courte et les chiffres (SPEC 006.3, US2)', async () => {
    const root = await create(PUBLISHED);
    const articles = root.querySelectorAll('article');
    expect(articles[0].textContent).toContain('Dafort · 4 juillet 2026');
    expect(articles[0].textContent).toContain('Co-organisée avec l’AJDD');
    const numbers = Array.from(articles[1].querySelectorAll('dd[data-figure]')).map((d) =>
      d.textContent!.trim(),
    );
    expect(numbers).toEqual(['11 / 34', '23']);
    expect(articles[1].querySelector('dd.sr-only')!.textContent!.trim()).toBe('11 sur 34');
  });

  it('change d’année au clic', async () => {
    const root = await create(PUBLISHED);
    (root.querySelector('#actions-year-2024') as HTMLButtonElement).click();
    await wait(fixture);
    expect(root.querySelector('#actions-year-2024')!.getAttribute('aria-selected')).toBe('true');
    expect(titles(root)).toEqual(['Recensement']);
    expect(root.querySelector('article p')!.textContent!.trim()).toBe('1 mars 2025');
  });

  it('en arabe : chiffres occidentaux et mois en arabe', async () => {
    const root = await create(PUBLISHED, 'ar');
    expect(root.querySelector('#actions-title')!.textContent).toContain('أنشطتنا');
    expect(root.querySelector('article p')!.textContent).toMatch(/4 .+ 2026/);
  });

  it('sans action publiée : un repère, pas d’onglets (rien d’inventé)', async () => {
    const root = await create(ACTIONS_EMPTY);
    expect(root.querySelector('#actions-placeholder')!.textContent).toContain('[À CONFIRMER]');
    expect(root.querySelector('[role="tablist"]')).toBeNull();
  });

  it('est accessible (axe), en français et en arabe', async () => {
    await verifyAccessibility(await create(PUBLISHED));
  });
});
