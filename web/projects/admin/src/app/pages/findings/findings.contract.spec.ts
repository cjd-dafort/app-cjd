import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  FIELDS_EXAM_RESULT,
  FIELDS_FINDINGS_ADMIN,
  FIELDS_INPUT,
  FIELDS_KEY_FIGURE,
} from './findings.models';

/** Les types TypeScript de l'écran suivent le contrat `findings-api.yaml`. */
describe('contrat du constat (administration)', () => {
  const contract = readFileSync(
    resolve(process.cwd(), '../specs/005-constat-resultats/contracts/findings-api.yaml'),
    'utf-8',
  );

  /** Propriétés de premier niveau d'un schéma de `components.schemas` (lecture simple du YAML). */
  function properties(schema: string): string[] {
    const start = contract.indexOf(`\n    ${schema}:\n`);
    expect(start, `schéma ${schema} absent du contrat`).toBeGreaterThan(-1);
    const rest = contract.slice(start + 1);
    const end = rest.search(/\n {4}\w+:\n/);
    const block = end > 0 ? rest.slice(0, end) : rest;
    const after = block.slice(block.indexOf('properties:'));
    return Array.from(after.matchAll(/^ {8}(\w+):/gm)).map((m: RegExpMatchArray) => m[1]);
  }

  it('FindingsInput', () => {
    expect([...FIELDS_INPUT].sort()).toEqual(properties('FindingsInput').sort());
  });

  it('FindingsAdmin', () => {
    expect([...FIELDS_FINDINGS_ADMIN].sort()).toEqual(properties('FindingsAdmin').sort());
  });

  it('KeyFigure et ExamResult', () => {
    expect([...FIELDS_KEY_FIGURE].sort()).toEqual(properties('KeyFigure').sort());
    expect([...FIELDS_EXAM_RESULT].sort()).toEqual(properties('ExamResult').sort());
  });
});
