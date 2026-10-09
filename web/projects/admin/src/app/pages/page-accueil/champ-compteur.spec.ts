import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { verifierAccessibilite } from '../../testing/axe';
import { ChampCompteur, longueurSaisie } from './champ-compteur';

@Component({
  imports: [ChampCompteur],
  template: `<bo-champ-compteur
    identifiant="champ"
    libelle="Titre"
    [controle]="controle"
    [limite]="limite"
    [multiligne]="multiligne"
    [arabe]="arabe"
    [erreur]="erreur"
    [aide]="aide"
  />`,
})
class Hote {
  controle = new FormControl('', { nonNullable: true });
  limite = 10;
  multiligne = false;
  arabe = false;
  erreur: string | null = null;
  aide: string | null = null;
}

async function rendre(reglages: Partial<Hote> = {}) {
  const fixture = TestBed.createComponent(Hote);
  Object.assign(fixture.componentInstance, reglages);
  fixture.detectChanges();
  await fixture.whenStable();
  return fixture;
}

function compteur(fixture: { nativeElement: HTMLElement }): HTMLElement {
  return fixture.nativeElement.querySelector('#champ-compteur') as HTMLElement;
}

describe('longueurSaisie', () => {
  it('compte en points de code, comme l’API', () => {
    expect(longueurSaisie('réussir')).toBe(7);
    expect(longueurSaisie('réussir')).toBe(7); // é décomposé = é composé
    expect(longueurSaisie('😀')).toBe(1); // un émoji hors plan de base compte pour un
    expect(longueurSaisie('بَ')).toBe(2); // lettre arabe + voyelle brève : deux points de code
  });

  it('ignore les blancs de bord et réduit les blancs multiples', () => {
    expect(longueurSaisie('  a \n  b  ')).toBe(3);
    expect(longueurSaisie('   ')).toBe(0);
    expect(longueurSaisie(null)).toBe(0);
  });
});

describe('ChampCompteur', () => {
  it('affiche le compteur « n / limite » et le met à jour à la saisie', async () => {
    const fixture = await rendre();
    expect(compteur(fixture).textContent).toContain('0 / 10');

    fixture.componentInstance.controle.setValue('Bonjour');
    fixture.detectChanges();
    expect(compteur(fixture).textContent).toContain('7 / 10');
  });

  it('passe le compteur au rouge au-delà de la limite et marque le champ invalide', async () => {
    const fixture = await rendre();
    fixture.componentInstance.controle.setValue('douze lettres');
    fixture.detectChanges();

    const champ = fixture.nativeElement.querySelector('#champ') as HTMLInputElement;
    expect(compteur(fixture).className).toContain('text-erreur');
    expect(compteur(fixture).textContent).toContain('13 / 10');
    expect(compteur(fixture).textContent).toContain('3 en trop');
    expect(champ.getAttribute('aria-invalid')).toBe('true');
    expect(champ.className).toContain('border-erreur');
  });

  it('compte un texte arabe avec voyelles et un émoji en points de code', async () => {
    const fixture = await rendre({ arabe: true });
    fixture.componentInstance.controle.setValue('بَ😀');

    fixture.detectChanges();

    expect(compteur(fixture).textContent).toContain('3 / 10');
    const champ = fixture.nativeElement.querySelector('#champ') as HTMLInputElement;
    expect(champ.getAttribute('dir')).toBe('rtl');
    expect(champ.getAttribute('lang')).toBe('ar');
  });

  it('lie le compteur, l’aide et l’erreur au champ et annonce l’erreur', async () => {
    const fixture = await rendre({
      erreur: 'Doit apparaître tel quel dans le titre',
      aide: 'Une aide',
    });

    const champ = fixture.nativeElement.querySelector('#champ') as HTMLInputElement;
    expect(champ.getAttribute('aria-describedby')).toBe('champ-erreur champ-aide champ-compteur');
    // Pas de role="alert" par champ : l'erreur est liée par aria-describedby et le focus va sur le premier champ.
    expect(fixture.nativeElement.querySelector('#champ-erreur')?.getAttribute('role')).toBeNull();
    expect(champ.getAttribute('aria-invalid')).toBe('true');
  });

  it('utilise une zone de texte quand on le demande', async () => {
    const fixture = await rendre({ multiligne: true });

    expect(fixture.nativeElement.querySelector('textarea#champ')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('input#champ')).toBeNull();
  });

  it('est accessible', async () => {
    const fixture = await rendre({ aide: 'Une aide' });
    await verifierAccessibilite(fixture.nativeElement);
  });
});
