import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Meta } from '@angular/platform-browser';
import { provideTransloco, TranslocoService } from '@jsverse/transloco';
import { DISPLAY_EMPTY, HeroDisplay } from '../../hero/hero.models';
import { FINDINGS_EMPTY, FindingsDisplay } from '../../findings/findings.models';
import { DictionaryLoader } from '../../transloco-loader';
import { Home } from './home';

async function wait(fixture: ComponentFixture<unknown>) {
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

const PUBLISHED: HeroDisplay = {
  ...DISPLAY_EMPTY,
  title: 'Titre publié',
  intro: 'Introduction publiée',
  button1: 'Faire un don',
  button2: 'Devenir bénévole',
};

describe('Accueil', () => {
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

  async function create(
    hero: HeroDisplay,
    language: 'fr' | 'ar' = 'fr',
    findings: FindingsDisplay = FINDINGS_EMPTY,
  ) {
    const transloco = TestBed.inject(TranslocoService);
    transloco.setActiveLang(language);
    await new Promise<void>((resolve) => transloco.load(language).subscribe(() => resolve()));
    const fixture = TestBed.createComponent(Home);
    fixture.componentRef.setInput('lang', language);
    fixture.componentRef.setInput('hero', hero);
    fixture.componentRef.setInput('findings', findings);
    fixture.detectChanges();
    await wait(fixture);
    return fixture.nativeElement as HTMLElement;
  }

  it('affiche l’accroche en tête de page, sans bandeau, pour la version publiée', async () => {
    const page = await create(PUBLISHED);

    expect(page.querySelector('cjd-hero h1')?.textContent).toContain('Titre publié');
    expect(page.querySelector('#banner-preview')).toBeNull();
    expect(TestBed.inject(Meta).getTag('name="robots"')).toBeNull();
  });

  it('affiche le bandeau « Aperçu — non publié » et demande de ne pas indexer pour un aperçu', async () => {
    const page = await create({ ...PUBLISHED, title: 'Titre en préparation', preview: true });

    const banner = page.querySelector('#banner-preview') as HTMLElement;
    expect(banner.textContent?.trim()).toBe('Aperçu — non publié');
    expect(banner.getAttribute('role')).toBe('status');
    expect(page.querySelector('cjd-hero h1')?.textContent).toContain('Titre en préparation');
    expect(TestBed.inject(Meta).getTag('name="robots"')?.content).toBe('noindex');
  });

  it('affiche le bandeau en arabe pour un aperçu arabe', async () => {
    const page = await create({ ...PUBLISHED, preview: true }, 'ar');

    expect(page.querySelector('#banner-preview')?.textContent?.trim()).toBe('معاينة — غير منشورة');
  });

  it('propose toujours l’autre langue', async () => {
    const page = await create(PUBLISHED);

    expect(page.querySelector('a[href="/ar"]')).not.toBeNull();
  });

  it('place le constat sous l’accroche (SPEC 005)', async () => {
    const page = await create(PUBLISHED, 'fr', { ...FINDINGS_EMPTY, title: 'Le constat' });

    const blocks = Array.from(page.querySelectorAll('main > *')).map((e) =>
      e.tagName.toLowerCase(),
    );
    expect(blocks.indexOf('cjd-findings')).toBe(blocks.indexOf('cjd-hero') + 1);
    expect(page.querySelector('#findings-title')?.textContent).toContain('Le constat');
  });

  it('affiche le bandeau d’aperçu quand seul le constat est en aperçu (accroche publiée)', async () => {
    const page = await create(PUBLISHED, 'fr', { ...FINDINGS_EMPTY, preview: true });

    expect(page.querySelector('#banner-preview')).not.toBeNull();
    expect(page.querySelector('cjd-hero h1')?.textContent).toContain('Titre publié');
    expect(TestBed.inject(Meta).getTag('name="robots"')?.content).toBe('noindex');
  });
});
