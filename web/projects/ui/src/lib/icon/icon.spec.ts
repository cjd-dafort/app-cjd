import { TestBed } from '@angular/core/testing';
import { UiIcon, UiIconName } from './icon';

const NAMES: UiIconName[] = [
  'home',
  'book',
  'news',
  'mail',
  'more',
  'cash',
  'member-check',
  'chart',
  'settings',
  'user',
  'users',
  'building',
  'eye',
  'logout',
  'plus',
  'chevron',
  'search',
  'trash',
  'arrow-up',
  'arrow-down',
  'grip',
  'transfer',
  'minus',
  'edit',
  'warning',
  'check',
  'file',
  'wallet',
  'sidebar',
];

describe('UiIcon', () => {
  function create(name: string, extra: Record<string, unknown> = {}) {
    const fixture = TestBed.createComponent(UiIcon);
    fixture.componentRef.setInput('name', name);
    for (const [key, value] of Object.entries(extra)) {
      fixture.componentRef.setInput(key, value);
    }
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it.each(NAMES)('« %s » rend un SVG décoratif avec au moins une forme', (name) => {
    const svg = create(name).querySelector('svg')!;
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('stroke')).toBe('currentColor');
    expect(svg.querySelectorAll('path, circle, rect').length).toBeGreaterThan(0);
  });

  it('un nom inconnu ne rend aucune forme', () => {
    expect(create('inconnu').querySelectorAll('path, circle, rect').length).toBe(0);
  });

  it('applique la taille et un trait plus gras aux trois points', () => {
    const svg = create('more', { size: 24 }).querySelector('svg')!;
    expect(svg.getAttribute('width')).toBe('24');
    expect(svg.getAttribute('stroke-width')).toBe('3.5');
    expect(create('home').querySelector('svg')!.getAttribute('stroke-width')).toBe('1.8');
  });

  it('retourne l’icône en écriture de droite à gauche quand on le demande', () => {
    expect(create('chevron', { flip: true }).querySelector('svg')!.getAttribute('class')).toContain(
      'rtl:-scale-x-100',
    );
    expect(create('chevron').querySelector('svg')!.getAttribute('class') ?? '').not.toContain(
      'rtl:',
    );
  });
});
