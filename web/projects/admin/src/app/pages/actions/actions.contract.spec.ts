import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { FIELDS_ACTION_ADMIN, FIELDS_INPUT, FIELDS_LIST } from './actions.models';

/** Les types TypeScript des écrans suivent le contrat `actions-api.yaml`. */
describe('contrat des actions (administration)', () => {
  const contract = readFileSync(
    resolve(process.cwd(), '../specs/006-actions/contracts/actions-api.yaml'),
    'utf-8',
  );

  /** Propriétés de premier niveau d'un schéma de `components.schemas` (lecture simple du YAML). */
  function properties(schema: string): string[] {
    const start = contract.indexOf(`\n    ${schema}:\n`);
    expect(start, `schéma ${schema} absent du contrat`).toBeGreaterThan(-1);
    const rest = contract.slice(start + 1);
    const end = rest.search(/\n {4}\w+:/);
    const block = end > 0 ? rest.slice(0, end) : rest;
    const after = block.slice(block.indexOf('properties:'));
    return Array.from(after.matchAll(/^ {8}(\w+):/gm)).map((m: RegExpMatchArray) => m[1]);
  }

  it('ActionInput', () => {
    expect([...FIELDS_INPUT].sort()).toEqual(properties('ActionInput').sort());
  });

  it('ActionAdmin', () => {
    expect([...FIELDS_ACTION_ADMIN].sort()).toEqual(properties('ActionAdmin').sort());
  });

  it('ActionList', () => {
    expect([...FIELDS_LIST].sort()).toEqual(properties('ActionList').sort());
  });
});
