import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTransloco, TranslocoService } from '@jsverse/transloco';
import { DictionnaireLoader } from '../../transloco-loader';
import { verifierAccessibilite } from '../../testing/axe';
import { ValeurPublique } from '../../parametres/parametres.models';
import { NumeroDon } from './numero-don';

async function attendre(fixture: ComponentFixture<unknown>) {
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

describe('NumeroDon', () => {
  let ecrit: string[];

  beforeEach(() => {
    ecrit = [];
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async (texte: string) => void ecrit.push(texte) },
    });
    TestBed.configureTestingModule({
      imports: [NumeroDon],
      providers: [
        provideTransloco({
          config: { availableLangs: ['fr', 'ar'], defaultLang: 'fr', reRenderOnLangChange: true },
          loader: DictionnaireLoader,
        }),
      ],
    });
  });

  async function creer(donnee: ValeurPublique, langue: 'fr' | 'ar' = 'fr') {
    const transloco = TestBed.inject(TranslocoService);
    transloco.setActiveLang(langue);
    await new Promise<void>((resolve) => transloco.load(langue).subscribe(() => resolve()));
    const fixture = TestBed.createComponent(NumeroDon);
    fixture.componentRef.setInput('donnee', donnee);
    fixture.detectChanges();
    await attendre(fixture);
    return { fixture, page: fixture.nativeElement as HTMLElement };
  }

  it('affiche le numéro groupé XX XX XX XX avec le bouton « Copier le numéro »', async () => {
    const { page } = await creer({ valeur: '22334455', affichage: '22 33 44 55' });

    expect(page.textContent).toContain('22 33 44 55');
    const bouton = page.querySelector('button')!;
    expect(bouton.textContent).toContain('Copier le numéro');
    expect(bouton.className).toContain('min-h-11'); // zone tactile d'au moins 44 px
    expect(bouton.className).toContain('min-w-11');
  });

  it('copie les 8 chiffres sans espaces puis confirme', async () => {
    const { fixture, page } = await creer({ valeur: '22334455', affichage: '22 33 44 55' });

    page.querySelector('button')!.click();
    await attendre(fixture);

    expect(ecrit).toEqual(['22334455']);
    expect(page.querySelector('[role="status"]')!.textContent).toContain('Numéro copié');
  });

  it('formate lui-même un numéro quand « affichage » est absent', async () => {
    const { page } = await creer({ valeur: '22334455' });

    expect(page.textContent).toContain('22 33 44 55');
  });

  it('affiche le libellé et la confirmation en arabe', async () => {
    const { fixture, page } = await creer({ valeur: '22334455', affichage: '22 33 44 55' }, 'ar');
    expect(page.querySelector('button')!.textContent).toContain('نسخ الرقم');

    page.querySelector('button')!.click();
    await attendre(fixture);
    expect(page.querySelector('[role="status"]')!.textContent).toContain('تم نسخ الرقم');
  });

  it('n’affiche que le repère, sans bouton, quand le numéro est vide', async () => {
    const { page } = await creer({ repere: '[NUMÉRO BANKILY]' });

    expect(page.textContent).toContain('[NUMÉRO BANKILY]');
    expect(page.querySelector('button')).toBeNull();
  });

  it('n’est ni un lien d’appel ni un lien vers une application', async () => {
    const { page } = await creer({ valeur: '22334455', affichage: '22 33 44 55' });

    expect(page.querySelector('a')).toBeNull();
    expect(page.innerHTML).not.toContain('tel:');
  });

  it('est accessible (axe)', async () => {
    const { page } = await creer({ valeur: '22334455', affichage: '22 33 44 55' });
    await verifierAccessibilite(page);
  });
});
