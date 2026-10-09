import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  FIELDS_HERO_ADMIN,
  FIELDS_LINK_PREVIEW,
  FIELDS_RESULT_PUBLICATION,
  FIELDS_INPUT,
} from './hero.models';

/** Les types TypeScript de l'écran suivent le contrat `accroche-api.yaml` (tant que les types ne sont pas générés). */
describe('contrat de l’accroche (administration)', () => {
  const contract = readFileSync(
    resolve(process.cwd(), '../specs/004-page-accueil/contracts/accroche-api.yaml'),
    'utf-8',
  );

  /** Propriétés de premier niveau d'un schéma de `components.schemas` (lecture simple du YAML). */
  function properties(schema: string): string[] {
    const start = contract.indexOf(`\n    ${schema}:\n`);
    expect(start, `schéma ${schema} absent du contrat`).toBeGreaterThan(-1);
    const suite = contract.slice(start + 1);
    const end = suite.search(/\n {4}\w+:\n/);
    const block = end > 0 ? suite.slice(0, end) : suite;
    const after = block.slice(block.indexOf('properties:'));
    return Array.from(after.matchAll(/^ {8}(\w+):/gm)).map((m: RegExpMatchArray) => m[1]);
  }

  it('HeroInput : mêmes champs que l’interface TypeScript', () => {
    expect([...FIELDS_INPUT].sort()).toEqual(properties('HeroInput').sort());
  });

  it('HeroAdmin : mêmes champs que l’interface TypeScript', () => {
    expect([...FIELDS_HERO_ADMIN].sort()).toEqual(properties('HeroAdmin').sort());
  });

  it('PublicationResult : mêmes champs que l’interface TypeScript', () => {
    expect([...FIELDS_RESULT_PUBLICATION].sort()).toEqual(properties('PublicationResult').sort());
  });

  it('PreviewLink : mêmes champs que l’interface TypeScript', () => {
    expect([...FIELDS_LINK_PREVIEW].sort()).toEqual(properties('PreviewLink').sort());
  });

  it('BilingualText : français et arabe', () => {
    expect(properties('BilingualText').sort()).toEqual(['ar', 'fr']);
  });
});
