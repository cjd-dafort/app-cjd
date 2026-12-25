import { Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTransloco, TranslocoService } from '@jsverse/transloco';
import { DictionaryLoader } from '../transloco-loader';

/** Attend la fin du rendu (dictionnaire chargé, signaux propagés). */
export async function settle(fixture: ComponentFixture<unknown>): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

/** Configure Transloco comme l'application (FR et AR, dictionnaires réels). */
export function configureTranslation(extra: unknown[] = []): void {
  // Les fichiers de test partagent la même page : une ancre laissée par l'un changerait les liens de langue du suivant.
  history.replaceState(null, '', location.pathname);
  TestBed.configureTestingModule({
    providers: [
      provideTransloco({
        config: { availableLangs: ['fr', 'ar'], defaultLang: 'fr', reRenderOnLangChange: true },
        loader: DictionaryLoader,
      }),
      ...(extra as never[]),
    ],
  });
}

/** Crée un composant avec ses entrées dans la langue demandée et rend le fixture après chargement du dictionnaire. */
export async function render<T>(
  component: Type<T>,
  inputs: Record<string, unknown>,
  language: 'fr' | 'ar' = 'fr',
): Promise<{ fixture: ComponentFixture<T>; page: HTMLElement }> {
  const transloco = TestBed.inject(TranslocoService);
  transloco.setActiveLang(language);
  await new Promise<void>((resolve) => transloco.load(language).subscribe(() => resolve()));
  const fixture = TestBed.createComponent(component);
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  await settle(fixture);
  return { fixture, page: fixture.nativeElement as HTMLElement };
}
