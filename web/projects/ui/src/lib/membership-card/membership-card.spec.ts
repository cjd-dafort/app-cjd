import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { UiCardClub, UiCardHolder, UiMembershipCard } from './membership-card';

const HOLDER: UiCardHolder = {
  name: 'Aminata Sow',
  initials: 'AS',
  categoryLabel: 'Étudiant',
  memberNumber: 'CJD-0042',
  validUntil: '31/08/2027',
  fiscalYearLabel: '2026-2027',
  code: 'K7QF-3M9P-X2TA',
  qr: { size: 29, path: 'M4 4h7v1h-7z' },
  photoUrl: null,
};
const CLUB: UiCardClub = {
  nameFr: 'Club des Jeunes de Dafort',
  nameAr: 'نادي شباب دافورت',
  receipt: '[À CONFIRMER]',
  phone: '[À CONFIRMER]',
  domain: 'cjd.example.test',
  logoUrl: null,
};

@Component({
  imports: [UiMembershipCard],
  template: `<ui-membership-card [face]="face()" [holder]="holder()" [club]="club" />`,
})
class Host {
  readonly face = signal<'recto' | 'verso'>('recto');
  readonly holder = signal(HOLDER);
  readonly club = CLUB;
}

describe('UiMembershipCard', () => {
  function create() {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    return fixture;
  }

  it('affiche le recto : nom, numéro, validité, initiales sans photo, QR', () => {
    const root = create().nativeElement as HTMLElement;
    const card = root.querySelector('[role="img"]')!;
    expect(card.getAttribute('aria-label')).toContain(
      'Aminata Sow, CJD-0042, valable jusqu’au 31/08/2027',
    );
    expect(root.querySelector('.initials')!.textContent).toBe('AS');
    expect(root.querySelector('.qr path')!.getAttribute('d')).toBe('M4 4h7v1h-7z');
    expect(root.querySelector('.code')!.textContent).toBe('K7QF-3M9P-X2TA');
  });

  it('montre un QR en attente tant que la carte n’est pas générée', () => {
    const fixture = create();
    fixture.componentInstance.holder.set({ ...HOLDER, code: null, qr: null });
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('.qr.pending')!.textContent).toContain('QR à venir');
    expect(root.querySelector('.code')!.textContent).toBe('····-····-····');
  });

  it('affiche le verso avec l’exercice, le domaine et les repères à confirmer', () => {
    const fixture = create();
    fixture.componentInstance.face.set('verso');
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent!;
    expect(text).toContain('pour l’exercice 2026-2027');
    expect(text).toContain('cjd.example.test/verifier');
    expect(text).toContain('Récépissé [À CONFIRMER]');
  });

  it('est accessible', async () => {
    const fixture = create();
    await verifyAccessibility(fixture.nativeElement);
  });
});
