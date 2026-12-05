import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { UiChoice, UiChoiceChips } from './choice-chips';

@Component({
  imports: [UiChoiceChips],
  template: `
    <div [attr.dir]="dir()">
      <p id="account-label">Compte</p>
      <ui-choice-chips
        idPrefix="account"
        labelledBy="account-label"
        [choices]="choices"
        [(selected)]="selected"
        [variant]="variant()"
      />
    </div>
  `,
})
class Host {
  readonly dir = signal('ltr');
  readonly variant = signal<'chips' | 'segmented'>('chips');
  readonly selected = signal<string | null>(null);
  readonly choices: UiChoice[] = [
    { value: 'cash', label: 'Espèces', hint: '18 400 MRU' },
    { value: 'off', label: 'Fermé', disabled: true },
    { value: 'bankily', label: 'Bankily' },
    { value: 'bank', label: 'Banque' },
  ];
}

describe('UiChoiceChips', () => {
  async function create() {
    const fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    await fixture.whenStable();
    return { fixture, root: fixture.nativeElement as HTMLElement, host: fixture.componentInstance };
  }
  const radio = (root: HTMLElement, value: string) =>
    root.querySelector<HTMLButtonElement>('#account-' + value)!;

  it('est un groupe radio nommé par son libellé ; la première puce disponible prend le focus', async () => {
    const { root } = await create();
    const group = root.querySelector('[role=radiogroup]')!;
    expect(group.getAttribute('aria-labelledby')).toBe('account-label');
    expect(radio(root, 'cash').getAttribute('tabindex')).toBe('0');
    expect(radio(root, 'bankily').getAttribute('tabindex')).toBe('-1');
    expect(radio(root, 'cash').textContent).toContain('18 400 MRU');
  });

  it('choisit au clic ; une puce indisponible ne se choisit pas', async () => {
    const { fixture, root, host } = await create();
    radio(root, 'off').click();
    expect(host.selected()).toBeNull();
    radio(root, 'bankily').click();
    fixture.detectChanges();
    expect(host.selected()).toBe('bankily');
    expect(radio(root, 'bankily').getAttribute('aria-checked')).toBe('true');
    expect(radio(root, 'bankily').getAttribute('tabindex')).toBe('0');
  });

  it('les flèches sautent les puces indisponibles et suivent le sens d’écriture', async () => {
    const { fixture, root, host } = await create();
    host.selected.set('cash');
    fixture.detectChanges();
    const press = (key: string) =>
      radio(root, host.selected()!).dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true }),
      );
    press('ArrowRight');
    expect(host.selected()).toBe('bankily');
    press('End');
    expect(host.selected()).toBe('bank');
    host.dir.set('rtl');
    fixture.detectChanges();
    press('ArrowLeft');
    expect(host.selected()).toBe('cash');
  });

  it('est accessible (axe)', async () => {
    const { root } = await create();
    await verifyAccessibility(root);
  });

  it('variante segmentée : piste sur toute la largeur, choix en bleu nuit, mêmes règles et aucune violation axe', async () => {
    const { fixture, root, host } = await create();
    host.variant.set('segmented');
    fixture.detectChanges();
    const group = root.querySelector('[role=radiogroup]')!;
    expect(group.className).toContain('grid');
    radio(root, 'bankily').click();
    fixture.detectChanges();
    expect(radio(root, 'bankily').className).toContain('bg-navy');
    expect(radio(root, 'bankily').getAttribute('aria-checked')).toBe('true');
    expect(radio(root, 'cash').className).not.toContain('bg-navy');
    await verifyAccessibility(root);
  });
});
