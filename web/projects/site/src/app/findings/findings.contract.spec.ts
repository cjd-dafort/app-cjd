import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { FIELDS_DISPLAY_FINDINGS } from './findings.models';

/** Le type du constat affiché par le site suit le contrat `findings-api.yaml`. */
describe('contrat du constat (site public)', () => {
  const contract = readFileSync(
    resolve(process.cwd(), '../specs/005-constat-resultats/contracts/findings-api.yaml'),
    'utf-8',
  );

  it('FindingsDisplay : mêmes champs que l’interface TypeScript', () => {
    const start = contract.indexOf('\n    FindingsDisplay:\n');
    expect(start).toBeGreaterThan(-1);
    const rest = contract.slice(start + 1);
    const block = rest.slice(0, rest.search(/\n {4}\w+:\n/));
    const after = block.slice(block.indexOf('properties:'));
    const fields = Array.from(after.matchAll(/^ {8}(\w+):/gm)).map((m) => m[1]);

    expect([...FIELDS_DISPLAY_FINDINGS].sort()).toEqual(fields.sort());
  });
});
