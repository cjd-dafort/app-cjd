import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTransloco, TranslocoService } from '@jsverse/transloco';
import { DictionaryLoader } from '../../transloco-loader';
import { verifyAccessibility } from '../../testing/axe';
import { PublicValue } from '../../settings/settings.models';
import { DonationNumber } from './donation-number';

async function wait(fixture: ComponentFixture<unknown>) {
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

describe('DonationNumber', () => {
  let written: string[];

  beforeEach(() => {
    written = [];
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async (text: string) => void written.push(text) },
    });
    TestBed.configureTestingModule({
      imports: [DonationNumber],
      providers: [
        provideTransloco({
          config: { availableLangs: ['fr', 'ar'], defaultLang: 'fr', reRenderOnLangChange: true },
          loader: DictionaryLoader,
        }),
      ],
    });
  });

  async function create(datum: PublicValue, language: 'fr' | 'ar' = 'fr') {
    const transloco = TestBed.inject(TranslocoService);
    transloco.setActiveLang(language);
    await new Promise<void>((resolve) => transloco.load(language).subscribe(() => resolve()));
    const fixture = TestBed.createComponent(DonationNumber);
    fixture.componentRef.setInput('datum', datum);
    fixture.detectChanges();
    await wait(fixture);
    return { fixture, page: fixture.nativeElement as HTMLElement };
  }

  it('affiche le numéro groupé XX XX XX XX avec le bouton « Copier le numéro »', async () => {
    const { page } = await create({ value: '22334455', display: '22 33 44 55' });

    expect(page.textContent).toContain('22 33 44 55');
    const button = page.querySelector('button')!;
    expect(button.textContent).toContain('Copier le numéro');
    expect(button.className).toContain('min-h-11'); // zone tactile d'au moins 44 px
    expect(button.className).toContain('min-w-11');
  });

  it('copie les 8 chiffres sans espaces puis confirme', async () => {
    const { fixture, page } = await create({ value: '22334455', display: '22 33 44 55' });

    page.querySelector('button')!.click();
    await wait(fixture);

    expect(written).toEqual(['22334455']);
    expect(page.querySelector('[role="status"]')!.textContent).toContain('Numéro copié');
    expect(page.querySelector('button')!.textContent).toContain('Copié');
  });

  it('revient à « Copier le numéro » après 2 s', async () => {
    const { fixture, page } = await create({ value: '22334455', display: '22 33 44 55' });
    vi.useFakeTimers();
    try {
      page.querySelector('button')!.click();
      await vi.advanceTimersByTimeAsync(0);
      fixture.detectChanges();
      expect(page.querySelector('button')!.textContent).toContain('Copié');
      await vi.advanceTimersByTimeAsync(2000);
      fixture.detectChanges();
      expect(page.querySelector('button')!.textContent).toContain('Copier le numéro');
    } finally {
      vi.useRealTimers();
    }
  });

  it('formate lui-même un numéro quand « affichage » est absent', async () => {
    const { page } = await create({ value: '22334455' });

    expect(page.textContent).toContain('22 33 44 55');
  });

  it('affiche le libellé et la confirmation en arabe', async () => {
    const { fixture, page } = await create({ value: '22334455', display: '22 33 44 55' }, 'ar');
    expect(page.querySelector('button')!.textContent).toContain('نسخ الرقم');

    page.querySelector('button')!.click();
    await wait(fixture);
    expect(page.querySelector('[role="status"]')!.textContent).toContain('تم نسخ الرقم');
  });

  it('n’affiche que le repère, sans bouton, quand le numéro est vide', async () => {
    const { page } = await create({ placeholder: '[NUMÉRO BANKILY]' });

    expect(page.textContent).toContain('[NUMÉRO BANKILY]');
    expect(page.querySelector('button')).toBeNull();
  });

  it('n’est ni un lien d’appel ni un lien vers une application', async () => {
    const { page } = await create({ value: '22334455', display: '22 33 44 55' });

    expect(page.querySelector('a')).toBeNull();
    expect(page.innerHTML).not.toContain('phone:');
  });

  it('est accessible (axe)', async () => {
    const { page } = await create({ value: '22334455', display: '22 33 44 55' });
    await verifyAccessibility(page);
  });
});
