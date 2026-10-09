import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTransloco, TranslocoService } from '@jsverse/transloco';
import { AFFICHAGE_VIDE, AffichageAccroche } from '../../accroche/accroche.models';
import { verifierAccessibilite } from '../../testing/axe';
import { DictionnaireLoader } from '../../transloco-loader';
import { Accroche } from './accroche';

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
  photo: null,
  apercu: false,
};

describe('Accroche (bloc du site)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Accroche],
      providers: [
        provideTransloco({
          config: { availableLangs: ['fr', 'ar'], defaultLang: 'fr', reRenderOnLangChange: true },
          loader: DictionnaireLoader,
        }),
      ],
    });
  });

  async function creer(accroche: AffichageAccroche, langue: 'fr' | 'ar' = 'fr') {
    const transloco = TestBed.inject(TranslocoService);
    transloco.setActiveLang(langue);
    await new Promise<void>((resolve) => transloco.load(langue).subscribe(() => resolve()));
    const fixture = TestBed.createComponent(Accroche);
    fixture.componentRef.setInput('accroche', accroche);
    fixture.detectChanges();
    await attendre(fixture);
    return { fixture, page: fixture.nativeElement as HTMLElement };
  }

  it('affiche le titre, l’introduction et les libellés des boutons dans la langue donnée', async () => {
    const { page } = await creer(FR);

    expect(page.querySelector('h1')?.textContent).toContain('Aidons chaque élève de Dafort');
    expect(page.textContent).toContain('Depuis mai 2025');
    expect(page.querySelector('#accroche-bouton-principal')?.textContent).toContain('Faire un don');
    expect(page.querySelector('#accroche-bouton-secondaire')?.textContent).toContain('Devenir bénévole');
  });

  it('met le mot mis en valeur en or dans le titre, le reste gardant sa couleur (US2-1)', async () => {
    const { page } = await creer(FR);

    const mot = page.querySelector('#accroche-mot-valeur') as HTMLElement;
    expect(mot.textContent).toBe('réussir');
    expect(mot.className).toContain('text-or');
    expect(page.querySelector('h1')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(FR.titre);
    expect(page.querySelectorAll('h1 .text-or')).toHaveLength(1);
  });

  it('affiche le titre entier, sans mise en valeur, quand le mot est vide ou absent du titre (US2-3)', async () => {
    const vide = await creer({ ...FR, motValeur: null });
    expect(vide.page.querySelector('#accroche-mot-valeur')).toBeNull();
    expect(vide.page.querySelector('h1')?.textContent).toContain(FR.titre!);

    const absent = await creer({ ...FR, motValeur: 'inconnu' });
    expect(absent.page.querySelector('#accroche-mot-valeur')).toBeNull();
    expect(absent.page.querySelector('h1')?.textContent).toContain(FR.titre!);
  });

  it('ne met en valeur que la première occurrence du mot (US2-4)', async () => {
    const { page } = await creer({ ...FR, titre: 'réussir, toujours réussir', motValeur: 'réussir' });

    expect(page.querySelectorAll('#accroche-mot-valeur')).toHaveLength(1);
    expect(page.querySelector('h1')?.textContent?.replace(/\s+/g, ' ').trim()).toBe('réussir, toujours réussir');
  });

  it('met en valeur un mot arabe dans le titre arabe', async () => {
    const { page } = await creer(
      { ...FR, titre: 'لنساعد كل تلميذ على النجاح', motValeur: 'النجاح' },
      'ar',
    );

    expect(page.querySelector('#accroche-mot-valeur')?.textContent).toBe('النجاح');
  });

  it('les cibles des boutons sont fixes : Nous soutenir (#don) et Contact (#contact)', async () => {
    const { page } = await creer(FR);

    expect(page.querySelector('#accroche-bouton-principal')?.getAttribute('href')).toBe('#don');
    expect(page.querySelector('#accroche-bouton-secondaire')?.getAttribute('href')).toBe('#contact');
  });

  it('affiche le repère à la place d’un texte vide, jamais le texte de l’autre langue', async () => {
    const { page } = await creer({ ...AFFICHAGE_VIDE, titre: 'Titre arabe', bouton1: null }, 'ar');

    expect(page.querySelector('h1')?.textContent).toContain('Titre arabe');
    expect(page.querySelector('#accroche-bouton-principal')?.textContent).toContain('[بانتظار التأكيد]');
    expect(page.textContent).not.toContain('Faire un don');
  });

  it('affiche le repère [À CONFIRMER] pour toute l’accroche tant que rien n’est publié', async () => {
    const { page } = await creer(AFFICHAGE_VIDE);

    expect(page.querySelector('h1')?.textContent?.trim()).toBe('[À CONFIRMER]');
    expect(page.querySelector('#accroche-bouton-principal')?.textContent?.trim()).toBe('[À CONFIRMER]');
    expect(page.querySelector('#accroche-bouton-secondaire')?.textContent?.trim()).toBe('[À CONFIRMER]');
    expect(page.textContent?.match(/\[À CONFIRMER]/g)).toHaveLength(5); // titre, introduction, deux boutons, photo
  });

  it('affiche les textes comme du texte brut : aucun balisage n’est interprété (FR-015)', async () => {
    const { page } = await creer({
      ...FR,
      titre: '<b>Gras</b> <img src=x onerror=alert(1)>',
      intro: '<script>alert(1)</script>',
    });

    expect(page.querySelector('h1')?.textContent).toContain('<b>Gras</b> <img src=x onerror=alert(1)>');
    expect(page.querySelector('h1 b')).toBeNull();
    expect(page.querySelector('img')).toBeNull();
    expect(page.querySelector('script')).toBeNull();
  });

  it('n’utilise aucune propriété CSS physique', async () => {
    const { page } = await creer(FR);
    const classes = Array.from(page.querySelectorAll('[class]'))
      .map((e) => e.getAttribute('class') ?? '')
      .join(' ');

    expect(classes).not.toMatch(/(^|\s)(ml|mr|pl|pr|left|right)-|text-(left|right)/);
  });

  it('affiche la photo d’accroche en priorité, avec sa description dans la langue (US3-1)', async () => {
    const { page } = await creer({ ...FR, photo: PHOTO });

    const img = page.querySelector('[data-testid=photo-accroche] img') as HTMLImageElement;
    expect(img.getAttribute('alt')).toBe('Les membres du club avec des élèves');
    expect(img.getAttribute('loading')).toBe('eager');
    expect(img.getAttribute('fetchpriority')).toBe('high');
    expect(page.querySelector('[data-testid=photo-accroche] source[type="image/webp"]')).not.toBeNull();
    expect(page.querySelector('#accroche-photo-absente')).toBeNull();
  });

  it('affiche un bloc neutre au ratio 3:2 avec le repère quand il n’y a pas de photo', async () => {
    const { page } = await creer({ ...FR, photo: null });

    const bloc = page.querySelector('#accroche-photo-absente') as HTMLElement;
    expect(bloc.textContent?.trim()).toBe('[À CONFIRMER]');
    expect(bloc.className).toContain('aspect-3/2');
    expect(page.querySelector('img')).toBeNull();
  });

  it('montre le repère de description quand la description de la langue manque, sans inventer de texte', async () => {
    const { page } = await creer({ ...FR, photo: { ...PHOTO, alt: '', altAbsente: true } }, 'ar');

    expect(page.querySelector('img')?.getAttribute('alt')).toBe('');
    expect(page.querySelector('[data-testid=photo-accroche]')?.textContent).toContain('[الوصف بانتظار التأكيد]');
  });

  it('remplace une photo qui ne se charge pas par un bloc neutre, sans image cassée (cas « photo introuvable »)', async () => {
    const { fixture, page } = await creer({ ...FR, photo: PHOTO });

    page.querySelector('[data-testid=photo-accroche] img')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(page.querySelector('[data-testid=photo-accroche] img')).toBeNull();
    expect(page.querySelector('[data-testid=photo-accroche] [role=img]')?.getAttribute('aria-label')).toBe(
      'Les membres du club avec des élèves',
    );
  });

  it('est accessible en français et en arabe', async () => {
    const fr = await creer({ ...FR, photo: PHOTO });
    await verifierAccessibilite(fr.page);
    const ar = await creer({ ...FR, photo: { ...PHOTO, alt: '', altAbsente: true } }, 'ar');
    await verifierAccessibilite(ar.page);
    const sansPhoto = await creer(FR);
    await verifierAccessibilite(sansPhoto.page);
  });
});
