import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { FIELDS_DISPLAY_HERO } from './hero.models';

/** Le type de l'accroche affichée par le site suit le contrat `accroche-api.yaml`. */
describe('contrat de l’accroche (site public)', () => {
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

  it('HeroDisplay : mêmes champs que l’interface TypeScript', () => {
    expect([...FIELDS_DISPLAY_HERO].sort()).toEqual(properties('HeroDisplay').sort());
  });

  it('PublicImage : mêmes champs que le type partagé de la bibliothèque `ui`', () => {
    expect(properties('PublicImage').sort()).toEqual(
      ['alt', 'missingAlt', 'height', 'width', 'src', 'srcsetJpeg', 'srcsetWebp'].sort(),
    );
  });
});
