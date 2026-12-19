import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { UiPasswordStrength, passwordStrength } from './password-strength';

describe('UiPasswordStrength', () => {
  function create(password: string) {
    const fixture = TestBed.createComponent(UiPasswordStrength);
    fixture.componentRef.setInput('password', password);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('calcule 4 niveaux selon la longueur et la diversité', () => {
    expect(passwordStrength('')).toBe(0);
    expect(passwordStrength('abc')).toBe(1);
    expect(passwordStrength('abcdefghij')).toBe(1);
    expect(passwordStrength('abcdefghIJ')).toBe(2);
    expect(passwordStrength('abcdefghIJ12')).toBe(3);
    expect(passwordStrength('abcdefghIJ12345!')).toBe(4);
  });

  it('dit le niveau en toutes lettres dans une région annoncée', () => {
    const root = create('abcdefghIJ12');
    expect(root.querySelector('p')!.textContent).toContain('12 caractères · bon');
    expect(root.querySelector('[role=status]')!.textContent).toContain('Solidité : bon');
  });

  it('garde la région annoncée présente et vide quand rien n’est saisi', () => {
    const root = create('');
    expect(root.querySelector('[role=status]')!.textContent!.trim()).toBe('');
  });

  it('ne bloque jamais : un mot de passe faible est seulement décrit', () => {
    expect(create('a').querySelector('p')!.textContent).toContain('faible');
  });

  it('est accessible (axe)', async () => {
    await verifyAccessibility(create('abcdefghIJ12'));
  });
});
