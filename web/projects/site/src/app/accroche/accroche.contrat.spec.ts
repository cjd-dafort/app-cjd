import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CHAMPS_AFFICHAGE_ACCROCHE } from './accroche.models';

/** Le type de l'accroche affichée par le site suit le contrat `accroche-api.yaml`. */
describe('contrat de l’accroche (site public)', () => {
  const contrat = readFileSync(
    resolve(process.cwd(), '../specs/004-page-accueil/contracts/accroche-api.yaml'),
    'utf-8',
  );

  /** Propriétés de premier niveau d'un schéma de `components.schemas` (lecture simple du YAML). */
  function proprietes(schema: string): string[] {
    const debut = contrat.indexOf(`\n    ${schema}:\n`);
    expect(debut, `schéma ${schema} absent du contrat`).toBeGreaterThan(-1);
    const suite = contrat.slice(debut + 1);
    const fin = suite.search(/\n {4}\w+:\n/);
    const bloc = fin > 0 ? suite.slice(0, fin) : suite;
    const apres = bloc.slice(bloc.indexOf('properties:'));
    return Array.from(apres.matchAll(/^ {8}(\w+):/gm)).map((m: RegExpMatchArray) => m[1]);
  }

  it('AffichageAccroche : mêmes champs que l’interface TypeScript', () => {
    expect([...CHAMPS_AFFICHAGE_ACCROCHE].sort()).toEqual(proprietes('AffichageAccroche').sort());
  });

  it('ImagePublique : mêmes champs que le type partagé de la bibliothèque `ui`', () => {
    expect(proprietes('ImagePublique').sort()).toEqual(
      ['alt', 'altAbsente', 'hauteur', 'largeur', 'src', 'srcsetJpeg', 'srcsetWebp'].sort(),
    );
  });
});
