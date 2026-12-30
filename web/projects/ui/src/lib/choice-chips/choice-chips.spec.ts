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
  readonly variant = signal<'chips' | 'segmented' | 'segmented-navy'>('chips');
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

  it('variante segmentée : piste sur toute la largeur, choix en blanc sur la piste, mêmes règles et aucune violation axe', async () => {
    const { fixture, root, host } = await create();
    host.variant.set('segmented');
    fixture.detectChanges();
    const group = root.querySelector('[role=radiogroup]')!;
    expect(group.className).toContain('grid');
    radio(root, 'bankily').click();
    fixture.detectChanges();
    expect(radio(root, 'bankily').className).toContain('bg-white');
    expect(radio(root, 'bankily').getAttribute('aria-checked')).toBe('true');
    expect(radio(root, 'cash').className).not.toContain('bg-white');
    await verifyAccessibility(root);
  });

  it('variante segmentée bleu nuit : le choix en blanc sur bleu nuit, aucune violation axe', async () => {
    const { fixture, root, host } = await create();
    host.variant.set('segmented-navy');
    host.selected.set('bankily');
    fixture.detectChanges();
    expect(root.querySelector('[role=radiogroup]')!.className).toContain('grid');
    expect(radio(root, 'bankily').className).toContain('bg-navy');
    expect(radio(root, 'cash').className).not.toContain('bg-navy');
    await verifyAccessibility(root);
  });

  it('variante cartes : pastille radio, libellé et description ; carte désactivée atténuée', async () => {
    const fixture = TestBed.createComponent(UiChoiceChips);
    fixture.componentRef.setInput('choices', [
      { value: 'a', label: 'Administrateur', hint: 'Tout le backoffice' },
      { value: 'b', label: 'Éditeur', hint: 'Contenu', disabled: true },
    ]);
    fixture.componentRef.setInput('labelledBy', 'l');
    fixture.componentRef.setInput('idPrefix', 'r');
    fixture.componentRef.setInput('variant', 'cards');
    fixture.componentRef.setInput('selected', 'a');
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const a = root.querySelector<HTMLElement>('#r-a')!;
    expect(a.textContent).toContain('Tout le backoffice');
    expect(a.querySelector('[aria-hidden="true"]')!.className).toContain('rounded-full');
    expect(a.className).toContain('bg-blue-soft');
    expect(root.querySelector<HTMLElement>('#r-b')!.className).toContain('opacity-50');
  });

  it('segmented-navy : un choix désactivé se voit (SPEC 010.2)', async () => {
    const { fixture, root, host } = await create();
    host.variant.set('segmented-navy');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(root.querySelector('#account-off')!.classList).toContain('opacity-50');
    expect(root.querySelector('#account-cash')!.classList).not.toContain('opacity-50');
  });
});
