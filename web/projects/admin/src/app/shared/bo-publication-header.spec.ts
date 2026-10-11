import { ComponentRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { BoPublicationHeader } from './bo-publication-header';

describe('BoPublicationHeader', () => {
  function create(inputs: Record<string, unknown>) {
    const fixture = TestBed.createComponent(BoPublicationHeader);
    const ref = fixture.componentRef as ComponentRef<BoPublicationHeader>;
    ref.setInput('heading', 'Constat et résultats');
    for (const [k, v] of Object.entries(inputs)) {
      ref.setInput(k, v);
    }
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('n’affiche ni pastille ni ligne tant que rien n’est chargé', () => {
    const root = create({});

    expect(root.querySelector('h1')?.textContent).toContain('Constat et résultats');
    expect(root.querySelector('#badge-status')).toBeNull();
    expect(root.querySelector('#line-modification')).toBeNull();
  });

  it('affiche l’état et l’auteur de la dernière modification', async () => {
    const root = create({
      status: 'PUBLISHED_MODIFIED',
      updatedBy: 'Aïssata',
      updatedAt: '2026-10-09T02:03:00Z',
    });

    expect(root.querySelector('#badge-status')?.textContent).toContain(
      'Modifications non publiées',
    );
    expect(root.querySelector('#line-modification')?.textContent).toContain(
      'Modifié par Aïssata le 9 octobre 2026',
    );
    await verifyAccessibility(root);
  });

  it('sans modification enregistrée, le dit', () => {
    const root = create({ status: 'DRAFT' });

    expect(root.querySelector('#badge-status')?.textContent).toContain('Brouillon');
    expect(root.querySelector('#line-modification')?.textContent).toContain(
      'Aucune modification enregistrée.',
    );
  });
});
