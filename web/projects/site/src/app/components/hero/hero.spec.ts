import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTransloco, TranslocoService } from '@jsverse/transloco';
import { DISPLAY_EMPTY, HeroDisplay } from '../../hero/hero.models';
import { verifyAccessibility } from '../../testing/axe';
import { DictionaryLoader } from '../../transloco-loader';
import { Hero } from './hero';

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
  photo: null,
  preview: false,
};

describe('Accroche (bloc du site)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Hero],
      providers: [
        provideTransloco({
          config: { availableLangs: ['fr', 'ar'], defaultLang: 'fr', reRenderOnLangChange: true },
          loader: DictionaryLoader,
        }),
      ],
    });
  });

  async function create(hero: HeroDisplay, language: 'fr' | 'ar' = 'fr') {
    const transloco = TestBed.inject(TranslocoService);
    transloco.setActiveLang(language);
    await new Promise<void>((resolve) => transloco.load(language).subscribe(() => resolve()));
    const fixture = TestBed.createComponent(Hero);
    fixture.componentRef.setInput('hero', hero);
    fixture.detectChanges();
    await wait(fixture);
    return { fixture, page: fixture.nativeElement as HTMLElement };
  }

  it('affiche le titre, l’introduction et les libellés des boutons dans la langue donnée', async () => {
    const { page } = await create(FR);

    expect(page.querySelector('h1')?.textContent).toContain('Aidons chaque élève de Dafort');
    expect(page.textContent).toContain('Depuis mai 2025');
    expect(page.querySelector('#hero-button-principal')?.textContent).toContain('Faire un don');
    expect(page.querySelector('#hero-button-secondary')?.textContent).toContain('Devenir bénévole');
  });

  it('met le mot mis en valeur en or dans le titre, le reste gardant sa couleur (US2-1)', async () => {
    const { page } = await create(FR);

    const word = page.querySelector('#hero-highlighted-word') as HTMLElement;
    expect(word.textContent).toBe('réussir');
    expect(word.className).toContain('text-gold');
    expect(page.querySelector('h1')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(FR.title);
    expect(page.querySelectorAll('h1 .text-gold')).toHaveLength(1);
  });

  it('affiche le titre entier, sans mise en valeur, quand le mot est vide ou absent du titre (US2-3)', async () => {
    const empty = await create({ ...FR, highlightedWord: null });
    expect(empty.page.querySelector('#hero-highlighted-word')).toBeNull();
    expect(empty.page.querySelector('h1')?.textContent).toContain(FR.title!);

    const missing = await create({ ...FR, highlightedWord: 'inconnu' });
    expect(missing.page.querySelector('#hero-highlighted-word')).toBeNull();
    expect(missing.page.querySelector('h1')?.textContent).toContain(FR.title!);
  });

  it('ne met en valeur que la première occurrence du mot (US2-4)', async () => {
    const { page } = await create({
      ...FR,
      title: 'réussir, toujours réussir',
      highlightedWord: 'réussir',
    });

    expect(page.querySelectorAll('#hero-highlighted-word')).toHaveLength(1);
    expect(page.querySelector('h1')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'réussir, toujours réussir',
    );
  });

  it('met en valeur un mot arabe dans le titre arabe', async () => {
    const { page } = await create(
      { ...FR, title: 'لنساعد كل تلميذ على النجاح', highlightedWord: 'النجاح' },
      'ar',
    );

    expect(page.querySelector('#hero-highlighted-word')?.textContent).toBe('النجاح');
  });

  it('les cibles des boutons sont fixes : Nous soutenir (#donation) et Contact (#contact)', async () => {
    const { page } = await create(FR);

    expect(page.querySelector('#hero-button-principal')?.getAttribute('href')).toBe('#donation');
    expect(page.querySelector('#hero-button-secondary')?.getAttribute('href')).toBe('#contact');
  });

  it('affiche le repère à la place d’un texte vide, jamais le texte de l’autre langue', async () => {
    const { page } = await create({ ...DISPLAY_EMPTY, title: 'Titre arabe', button1: null }, 'ar');

    expect(page.querySelector('h1')?.textContent).toContain('Titre arabe');
    expect(page.querySelector('#hero-button-principal')?.textContent).toContain(
      '[بانتظار التأكيد]',
    );
    expect(page.textContent).not.toContain('Faire un don');
  });

  it('affiche le repère [À CONFIRMER] pour toute l’accroche tant que rien n’est publié', async () => {
    const { page } = await create(DISPLAY_EMPTY);

    expect(page.querySelector('h1')?.textContent?.trim()).toBe('[À CONFIRMER]');
    expect(page.querySelector('#hero-button-principal')?.textContent?.trim()).toBe('[À CONFIRMER]');
    expect(page.querySelector('#hero-button-secondary')?.textContent?.trim()).toBe('[À CONFIRMER]');
    expect(page.textContent?.match(/\[À CONFIRMER]/g)).toHaveLength(5); // titre, introduction, deux boutons, photo
  });

  it('affiche les textes comme du texte brut : aucun balisage n’est interprété (FR-015)', async () => {
    const { page } = await create({
      ...FR,
      title: '<b>Gras</b> <img src=x onerror=alert(1)>',
      intro: '<script>alert(1)</script>',
    });

    expect(page.querySelector('h1')?.textContent).toContain(
      '<b>Gras</b> <img src=x onerror=alert(1)>',
    );
    expect(page.querySelector('h1 b')).toBeNull();
    expect(page.querySelector('img')).toBeNull();
    expect(page.querySelector('script')).toBeNull();
  });

  it('n’utilise aucune propriété CSS physique', async () => {
    const { page } = await create(FR);
    const classes = Array.from(page.querySelectorAll('[class]'))
      .map((e) => e.getAttribute('class') ?? '')
      .join(' ');

    expect(classes).not.toMatch(/(^|\s)(ml|mr|pl|pr|left|right)-|text-(left|right)/);
  });

  it('affiche la photo d’accroche en priorité, avec sa description dans la langue (US3-1)', async () => {
    const { page } = await create({ ...FR, photo: PHOTO });

    const img = page.querySelector('[data-testid=photo-hero] img') as HTMLImageElement;
    expect(img.getAttribute('alt')).toBe('Les membres du club avec des élèves');
    expect(img.getAttribute('loading')).toBe('eager');
    expect(img.getAttribute('fetchpriority')).toBe('high');
    expect(page.querySelector('[data-testid=photo-hero] source[type="image/webp"]')).not.toBeNull();
    expect(page.querySelector('#hero-photo-missing')).toBeNull();
  });

  it('affiche un bloc neutre au format 27:20 avec le repère quand il n’y a pas de photo (SPEC 032)', async () => {
    const { page } = await create({ ...FR, photo: null });

    const block = page.querySelector('#hero-photo-missing') as HTMLElement;
    expect(block.textContent?.trim()).toBe('[À CONFIRMER]');
    expect(block.className).toContain('aspect-[27/20]');
    expect(page.querySelector('img')).toBeNull();
  });

  it('montre le repère de description quand la description de la langue manque, sans inventer de texte', async () => {
    const { page } = await create({ ...FR, photo: { ...PHOTO, alt: '', missingAlt: true } }, 'ar');

    expect(page.querySelector('img')?.getAttribute('alt')).toBe('');
    expect(page.querySelector('[data-testid=photo-hero]')?.textContent).toContain(
      '[الوصف بانتظار التأكيد]',
    );
  });

  it('remplace une photo qui ne se charge pas par un bloc neutre, sans image cassée (cas « photo introuvable »)', async () => {
    const { fixture, page } = await create({ ...FR, photo: PHOTO });

    page.querySelector('[data-testid=photo-hero] img')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(page.querySelector('[data-testid=photo-hero] img')).toBeNull();
    expect(
      page.querySelector('[data-testid=photo-hero] [role=img]')?.getAttribute('aria-label'),
    ).toBe('Les membres du club avec des élèves');
  });

  it('est accessible en français et en arabe', async () => {
    const fr = await create({ ...FR, photo: PHOTO });
    await verifyAccessibility(fr.page);
    const ar = await create({ ...FR, photo: { ...PHOTO, alt: '', missingAlt: true } }, 'ar');
    await verifyAccessibility(ar.page);
    const withoutPhoto = await create(FR);
    await verifyAccessibility(withoutPhoto.page);
  });
});
