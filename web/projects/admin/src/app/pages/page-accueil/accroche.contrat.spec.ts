import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  CHAMPS_ACCROCHE_ADMIN,
  CHAMPS_LIEN_APERCU,
  CHAMPS_RESULTAT_PUBLICATION,
  CHAMPS_SAISIE,
} from './accroche.models';

/** Les types TypeScript de l'écran suivent le contrat `accroche-api.yaml` (tant que les types ne sont pas générés). */
describe('contrat de l’accroche (administration)', () => {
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

  it('SaisieAccroche : mêmes champs que l’interface TypeScript', () => {
    expect([...CHAMPS_SAISIE].sort()).toEqual(proprietes('SaisieAccroche').sort());
  });

  it('AccrocheAdmin : mêmes champs que l’interface TypeScript', () => {
    expect([...CHAMPS_ACCROCHE_ADMIN].sort()).toEqual(proprietes('AccrocheAdmin').sort());
  });

  it('ResultatPublication : mêmes champs que l’interface TypeScript', () => {
    expect([...CHAMPS_RESULTAT_PUBLICATION].sort()).toEqual(
      proprietes('ResultatPublication').sort(),
    );
  });

  it('LienApercu : mêmes champs que l’interface TypeScript', () => {
    expect([...CHAMPS_LIEN_APERCU].sort()).toEqual(proprietes('LienApercu').sort());
  });

  it('TexteBilingue : français et arabe', () => {
    expect(proprietes('TexteBilingue').sort()).toEqual(['ar', 'fr']);
  });
});
