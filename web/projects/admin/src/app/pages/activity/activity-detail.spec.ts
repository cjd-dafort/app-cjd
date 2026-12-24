import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../../testing/axe';
import { ActivityDetail } from './activity-detail';
import { ActivityChange } from './activity.models';

describe('ActivityDetail (SPEC 011.1, FR-002, FR-005, FR-024)', () => {
  function create(detail: string, changes: ActivityChange[] = []): HTMLElement {
    const fixture = TestBed.createComponent(ActivityDetail);
    fixture.componentRef.setInput('detail', detail);
    fixture.componentRef.setInput('changes', changes);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  /** Texte vu à l'écran, sans les mots réservés au lecteur d'écran. */
  function seen(root: HTMLElement): string {
    const copy = root.cloneNode(true) as HTMLElement;
    copy.querySelectorAll('.sr-only').forEach((node) => node.remove());
    return copy.textContent!.replace(/\s+/g, ' ').trim();
  }

  it('sans changement : le détail seul', () => {
    expect(seen(create('CJD-0009 · motif : carte perdue'))).toBe('CJD-0009 · motif : carte perdue');
  });

  it('champ nul : « Boubou Camara : Éditeur → Trésorier »', () => {
    const root = create('Boubou Camara', [
      { field: null, from: 'Éditeur', to: 'Trésorier', masked: false },
    ]);
    expect(seen(root)).toBe('Boubou Camara : Éditeur → Trésorier');
    expect(root.querySelector('[aria-hidden]')!.textContent).toBe('→');
    expect(root.querySelector('.sr-only')!.textContent).toBe('remplacé par');
  });

  it('plusieurs champs, valeur vide et donnée masquée', () => {
    const root = create('Cahiers', [
      { field: 'catégorie', from: 'Autres', to: 'Transport', masked: false },
      { field: 'date', from: null, to: '24 déc. 2026', masked: false },
      { field: 'photo', from: null, to: null, masked: true },
    ]);
    expect(seen(root)).toBe(
      'Cahiers · catégorie : Autres → Transport ; date : (vide) → 24 déc. 2026 ; photo : modifié',
    );
  });

  it('valeurs arabes : chacune dans son bdi, l’ancienne avant la nouvelle', () => {
    const root = create('Transport', [
      { field: 'nom arabe', from: 'نقل', to: 'النقل', masked: false },
    ]);
    expect([...root.querySelectorAll('bdi')].map((b) => b.textContent)).toEqual([
      'Transport',
      'نقل',
      'النقل',
    ]);
  });

  it('accessibilité (axe-core)', async () => {
    await verifyAccessibility(
      create('Boubou', [{ field: 'rôle', from: 'Éditeur', to: null, masked: false }]),
    );
  });
});
