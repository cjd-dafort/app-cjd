import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTransloco, TranslocoService } from '@jsverse/transloco';
import { NewsCard } from '../../news/news.models';
import { verifyAccessibility } from '../../testing/axe';
import { DictionaryLoader } from '../../transloco-loader';
import { News } from './news';

function card(slug: string, title: string, displayDate = '2026-08-24'): NewsCard {
  return { slug, title, displayDate, summary: `Résumé ${title}`, cover: null };
}

describe('News (section Actualités du site)', () => {
  let fixture: ComponentFixture<News>;
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [News],
      providers: [
        provideTransloco({
          config: { availableLangs: ['fr', 'ar'], defaultLang: 'fr', reRenderOnLangChange: true },
          loader: DictionaryLoader,
        }),
      ],
    });
  });

  async function create(news: NewsCard[], language: 'fr' | 'ar' = 'fr') {
    const transloco = TestBed.inject(TranslocoService);
    transloco.setActiveLang(language);
    await new Promise<void>((resolve) => transloco.load(language).subscribe(() => resolve()));
    fixture = TestBed.createComponent(News);
    fixture.componentRef.setInput('news', news);
    fixture.componentRef.setInput('lang', language);
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('est absente sans actualité publiée (cas limite)', async () => {
    const root = await create([]);
    expect(root.querySelector('#news')).toBeNull();
  });

  it('affiche les actualités avec leur date, et un lien vers leur page (US1, FR-002)', async () => {
    const root = await create([
      card('rentree', 'La rentrée'),
      card('bac', 'Après mon bac', '2026-07-05'),
    ]);
    expect(root.querySelector('#news-title')!.textContent).toContain('Actualités');
    const links = [...root.querySelectorAll('h3 a')].map((a) => a.getAttribute('href'));
    expect(links).toEqual(['/fr/actualites/rentree', '/fr/actualites/bac']);
    expect(root.querySelector('time')!.textContent).toContain('24 août 2026');
  });

  it('écrit en arabe avec les liens arabes et des chiffres latins', async () => {
    const root = await create([card('rentree', 'الدخول')], 'ar');
    expect(root.querySelector('h3 a')!.getAttribute('href')).toBe('/ar/actualites/rentree');
    expect(root.querySelector('#news-title')!.textContent).toContain('الأخبار');
    expect(root.querySelector('time')!.textContent).toMatch(/24/);
  });

  it('suit la planche arabe : « اقرأ الخبر », première en grand, suivantes compactes (US2-1)', async () => {
    const root = await create(
      [card('rentree', 'الدخول'), card('bac', 'الباك'), card('cours', 'الدروس')],
      'ar',
    );
    expect(root.textContent).toContain('اقرأ الخبر');
    const links = [...root.querySelectorAll('h3 a')].map((a) => a.getAttribute('href'));
    expect(links.every((href) => href!.startsWith('/ar/actualites/'))).toBe(true);
    const compact = [...root.querySelectorAll('article')].map((a) =>
      a.className.includes('items-center'),
    );
    expect(compact).toEqual([false, true, true]);
  });

  it('est accessible', async () => {
    const root = await create([card('rentree', 'La rentrée'), card('bac', 'Après mon bac')]);
    await verifyAccessibility(root);
  });
});
