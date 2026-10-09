import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Meta } from '@angular/platform-browser';
import { provideTransloco, TranslocoService } from '@jsverse/transloco';
import { AFFICHAGE_VIDE, AffichageAccroche } from '../../accroche/accroche.models';
import { DictionnaireLoader } from '../../transloco-loader';
import { Accueil } from './accueil';

async function attendre(fixture: ComponentFixture<unknown>) {
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

const PUBLIEE: AffichageAccroche = {
  ...AFFICHAGE_VIDE,
  titre: 'Titre publié',
  intro: 'Introduction publiée',
  bouton1: 'Faire un don',
  bouton2: 'Devenir bénévole',
};

describe('Accueil', () => {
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

  async function creer(accroche: AffichageAccroche, langue: 'fr' | 'ar' = 'fr') {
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

  it('affiche l’accroche en tête de page, sans bandeau, pour la version publiée', async () => {
    const page = await creer(PUBLIEE);

    expect(page.querySelector('cjd-accroche h1')?.textContent).toContain('Titre publié');
    expect(page.querySelector('#bandeau-apercu')).toBeNull();
    expect(TestBed.inject(Meta).getTag('name="robots"')).toBeNull();
  });

  it('affiche le bandeau « Aperçu — non publié » et demande de ne pas indexer pour un aperçu', async () => {
    const page = await creer({ ...PUBLIEE, titre: 'Titre en préparation', apercu: true });

    const bandeau = page.querySelector('#bandeau-apercu') as HTMLElement;
    expect(bandeau.textContent?.trim()).toBe('Aperçu — non publié');
    expect(bandeau.getAttribute('role')).toBe('status');
    expect(page.querySelector('cjd-accroche h1')?.textContent).toContain('Titre en préparation');
    expect(TestBed.inject(Meta).getTag('name="robots"')?.content).toBe('noindex');
  });

  it('affiche le bandeau en arabe pour un aperçu arabe', async () => {
    const page = await creer({ ...PUBLIEE, apercu: true }, 'ar');

    expect(page.querySelector('#bandeau-apercu')?.textContent?.trim()).toBe('معاينة — غير منشورة');
  });

  it('propose toujours l’autre langue', async () => {
    const page = await creer(PUBLIEE);

    expect(page.querySelector('a[href="/ar"]')).not.toBeNull();
  });
});
