import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { verifyAccessibility } from '../testing/axe';
import { CountedField, lengthInput } from './counted-field';

@Component({
  imports: [CountedField],
  template: `<ui-counted-field
    identifier="field"
    label="Titre"
    [check]="check"
    [limit]="limit"
    [multiline]="multiline"
    [arabic]="arabic"
    [error]="error"
    [help]="help"
    [attention]="attention"
  />`,
})
class Host {
  check = new FormControl('', { nonNullable: true });
  limit = 10;
  multiline = false;
  arabic = false;
  error: string | null = null;
  help: string | null = null;
  attention = false;
}

async function render(settings: Partial<Host> = {}) {
  const fixture = TestBed.createComponent(Host);
  Object.assign(fixture.componentInstance, settings);
  fixture.detectChanges();
  await fixture.whenStable();
  return fixture;
}

function counter(fixture: { nativeElement: HTMLElement }): HTMLElement {
  return fixture.nativeElement.querySelector('#field-counter') as HTMLElement;
}

describe('lengthInput', () => {
  it('compte en points de code, comme l’API', () => {
    expect(lengthInput('réussir')).toBe(7);
    expect(lengthInput('réussir')).toBe(7); // é décomposé = é composé
    expect(lengthInput('😀')).toBe(1); // un émoji hors plan de base compte pour un
    expect(lengthInput('بَ')).toBe(2); // lettre arabe + voyelle brève : deux points de code
  });

  it('ignore les blancs de bord et réduit les blancs multiples', () => {
    expect(lengthInput('  a \n  b  ')).toBe(3);
    expect(lengthInput('   ')).toBe(0);
    expect(lengthInput(null)).toBe(0);
  });
});

describe('CountedField', () => {
  it('affiche le compteur « n / limite » et le met à jour à la saisie', async () => {
    const fixture = await render();
    expect(counter(fixture).textContent).toContain('0 / 10');

    fixture.componentInstance.check.setValue('Bonjour');
    fixture.detectChanges();
    expect(counter(fixture).textContent).toContain('7 / 10');
  });

  it('passe le compteur au rouge au-delà de la limite et marque le champ invalide', async () => {
    const fixture = await render();
    fixture.componentInstance.check.setValue('douze lettres');
    fixture.detectChanges();

    const field = fixture.nativeElement.querySelector('#field') as HTMLInputElement;
    expect(counter(fixture).className).toContain('text-error');
    expect(counter(fixture).textContent).toContain('13 / 10');
    expect(counter(fixture).textContent).toContain('3 en trop');
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(field.className).toContain('border-error');
  });

  it('compte un texte arabe avec voyelles et un émoji en points de code', async () => {
    const fixture = await render({ arabic: true });
    fixture.componentInstance.check.setValue('بَ😀');

    fixture.detectChanges();

    expect(counter(fixture).textContent).toContain('3 / 10');
    const field = fixture.nativeElement.querySelector('#field') as HTMLInputElement;
    expect(field.getAttribute('dir')).toBe('rtl');
    expect(field.getAttribute('lang')).toBe('ar');
  });

  it('lie le compteur, l’aide et l’erreur au champ et annonce l’erreur', async () => {
    const fixture = await render({
      error: 'Doit apparaître tel quel dans le titre',
      help: 'Une aide',
    });

    const field = fixture.nativeElement.querySelector('#field') as HTMLInputElement;
    expect(field.getAttribute('aria-describedby')).toBe('field-error field-help field-counter');
    // Pas de role="alert" par champ : l'erreur est liée par aria-describedby et le focus va sur le premier champ.
    expect(fixture.nativeElement.querySelector('#field-error')?.getAttribute('role')).toBeNull();
    expect(field.getAttribute('aria-invalid')).toBe('true');
  });

  it('utilise une zone de texte quand on le demande', async () => {
    const fixture = await render({ multiline: true });

    expect(fixture.nativeElement.querySelector('textarea#field')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('input#field')).toBeNull();
  });

  it('est accessible', async () => {
    const fixture = await render({ help: 'Une aide' });
    await verifyAccessibility(fixture.nativeElement);
  });

  it('signale un champ à compléter sans le mettre en erreur', async () => {
    const fixture = await render({ attention: true, help: 'Traduction manquante' });
    const field = fixture.nativeElement.querySelector('#field') as HTMLElement;
    expect(field.className).toContain('border-warning');
    expect(field.className).toContain('bg-warning-field');
    expect(field.getAttribute('aria-invalid')).toBeNull();
    expect(field.getAttribute('aria-describedby')).toContain('field-help');
    expect((fixture.nativeElement.querySelector('#field-help') as HTMLElement).className).toContain(
      'text-warning',
    );
  });
});
