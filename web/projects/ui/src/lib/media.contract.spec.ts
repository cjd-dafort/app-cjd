import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { FIELDS_MEDIA } from './media.models';

/** Les types TypeScript des médias suivent le contrat `medias-api.yaml` (tant que les types ne sont pas générés). */
describe('contrat des médias', () => {
  const contract = readFileSync(
    resolve(process.cwd(), '../specs/003-gestion-medias/contracts/medias-api.yaml'),
    'utf-8',
  );

  /** Propriétés de premier niveau d'un schéma de `components.schemas` (lecture simple du YAML). */
  function properties(schema: string): string[] {
    const start = contract.indexOf(`\n    ${schema}:\n`);
    expect(start).toBeGreaterThan(-1);
    const suite = contract.slice(start + 1);
    const block = suite.slice(
      0,
      suite.search(/\n {4}\w+:\n/) > 0 ? suite.search(/\n {4}\w+:\n/) : undefined,
    );
    const after = block.slice(block.indexOf('properties:'));
    return Array.from(after.matchAll(/^ {8}(\w+):/gm)).map((m: RegExpMatchArray) => m[1]);
  }

  it('Media : mêmes champs que l’interface TypeScript', () => {
    expect([...FIELDS_MEDIA].sort()).toEqual(properties('Media').sort());
  });

  it('ModificationMedia : version, recadrages et descriptions', () => {
    expect(properties('ModificationMedia').sort()).toEqual([
      'altAr',
      'altFr',
      'crop',
      'featuredCrop',
      'version',
    ]);
  });

  it('Recadrage et Variante : mêmes champs que les types', () => {
    expect(properties('Crop').sort()).toEqual(['h', 'w', 'x', 'y']);
    expect(properties('Variant').sort()).toEqual(['format', 'height', 'url', 'weight', 'width']);
  });
});
