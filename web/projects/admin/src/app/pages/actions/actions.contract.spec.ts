import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  FIELDS_ACTION_ADMIN,
  FIELDS_INPUT,
  FIELDS_LIST,
  FIELDS_RESTORE_RESULT,
  FIELDS_REVISION,
  FIELDS_REVISION_PAGE,
} from './actions.models';

/** Les types TypeScript des écrans suivent le contrat `actions-api.yaml`. */
describe('contrat des actions (administration)', () => {
  const read = (path: string) => readFileSync(resolve(process.cwd(), '..', path), 'utf-8');
  let contract = read('specs/006-actions/contracts/actions-api.yaml');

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

  describe('historique des versions (SPEC 006.2)', () => {
    beforeAll(() => {
      contract = read(
        'specs/006.2-historique-suppression-action/contracts/action-revisions-api.yaml',
      );
    });

    it('Revision', () => {
      expect([...FIELDS_REVISION].sort()).toEqual(properties('Revision').sort());
    });

    it('RevisionPage', () => {
      expect([...FIELDS_REVISION_PAGE].sort()).toEqual(properties('RevisionPage').sort());
    });

    it('RestoreResult', () => {
      expect([...FIELDS_RESTORE_RESULT].sort()).toEqual(properties('RestoreResult').sort());
    });
  });
});
