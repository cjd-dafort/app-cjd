import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { UiAvatar } from './avatar';

describe('UiAvatar', () => {
  function create(extra: Record<string, unknown> = {}) {
    const fixture = TestBed.createComponent(UiAvatar);
    fixture.componentRef.setInput('initials', 'SC');
    fixture.componentRef.setInput('name', 'Salou Camara');
    for (const [key, value] of Object.entries(extra)) {
      fixture.componentRef.setInput(key, value);
    }
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('affiche les initiales et donne le nom complet au lecteur d’écran', () => {
    const root = create();
    expect(root.textContent!.trim()).toBe('SC');
    expect(root.getAttribute('role')).toBe('img');
    expect(root.getAttribute('aria-label')).toBe('Salou Camara');
  });

  it('prend la taille demandée et la teinte du fond', () => {
    expect(create({ size: 44 }).className).toContain('size-11');
    expect(create({ size: 32 }).className).toContain('size-8');
    expect(create().className).toContain('bg-gold');
    expect(create({ tone: 'soft' }).className).toContain('bg-blue-soft');
  });

  it('est accessible (axe)', async () => {
    await verifyAccessibility(create());
  });
});
