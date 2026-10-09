import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CHAMPS_MEDIA } from './media.models';

/** Les types TypeScript des médias suivent le contrat `medias-api.yaml` (tant que les types ne sont pas générés). */
describe('contrat des médias', () => {
  const contrat = readFileSync(
    resolve(process.cwd(), '../specs/003-gestion-medias/contracts/medias-api.yaml'),
    'utf-8',
  );

  /** Propriétés de premier niveau d'un schéma de `components.schemas` (lecture simple du YAML). */
  function proprietes(schema: string): string[] {
    const debut = contrat.indexOf(`\n    ${schema}:\n`);
    expect(debut).toBeGreaterThan(-1);
    const suite = contrat.slice(debut + 1);
    const bloc = suite.slice(
      0,
      suite.search(/\n {4}\w+:\n/) > 0 ? suite.search(/\n {4}\w+:\n/) : undefined,
    );
    const apres = bloc.slice(bloc.indexOf('properties:'));
    return Array.from(apres.matchAll(/^ {8}(\w+):/gm)).map((m: RegExpMatchArray) => m[1]);
  }

  it('Media : mêmes champs que l’interface TypeScript', () => {
    expect([...CHAMPS_MEDIA].sort()).toEqual(proprietes('Media').sort());
  });

  it('ModificationMedia : version, recadrage et descriptions', () => {
    expect(proprietes('ModificationMedia').sort()).toEqual([
      'altAr',
      'altFr',
      'recadrage',
      'version',
    ]);
  });

  it('Recadrage et Variante : mêmes champs que les types', () => {
    expect(proprietes('Recadrage').sort()).toEqual(['h', 'l', 'x', 'y']);
    expect(proprietes('Variante').sort()).toEqual(['format', 'hauteur', 'largeur', 'poids', 'url']);
  });
});
