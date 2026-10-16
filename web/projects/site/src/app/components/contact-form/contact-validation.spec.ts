import { describe, expect, it } from 'vitest';
import { contactKind, errorOf, lengthOf } from './contact-validation';

describe('contactKind', () => {
  it('reconnaît les e-mails et les téléphones', () => {
    expect(contactKind('mariem@exemple.test')).toBe('email');
    expect(contactKind('22 33 44 55')).toBe('phone');
    expect(contactKind('+222 22-33-44-55')).toBe('phone');
    expect(contactKind('00222 22334455')).toBe('phone');
    expect(contactKind('٢٢ ٣٣ ٤٤ ٥٥')).toBe('phone');
  });

  it('refuse tout le reste', () => {
    for (const value of [
      'pas un contact',
      '123',
      'a@b',
      'a@@b.test',
      'x,boss@cjd.mr',
      'a?cc=x@b.mr',
      '+1234567890123456',
      '',
    ]) {
      expect(contactKind(value)).toBeNull();
    }
  });
});

describe('errorOf', () => {
  it('exige un nom de 2 à 80 caractères', () => {
    expect(errorOf('name', '  ')).toBe('nameRequired');
    expect(errorOf('name', 'M')).toBe('nameLength');
    expect(errorOf('name', 'x'.repeat(81))).toBe('nameLength');
    expect(errorOf('name', 'Mariem S.')).toBeNull();
  });

  it('exige un contact valide', () => {
    expect(errorOf('contact', '')).toBe('contactRequired');
    expect(errorOf('contact', 'abc')).toBe('contactInvalid');
    expect(errorOf('contact', '22334455')).toBeNull();
  });

  it('exige un message de 10 à 2 000 caractères', () => {
    expect(errorOf('text', '')).toBe('textRequired');
    expect(errorOf('text', 'court')).toBe('textLength');
    expect(errorOf('text', 'x'.repeat(2001))).toBe('textLength');
    expect(errorOf('text', 'x'.repeat(2000))).toBeNull();
  });

  it('compte les points de code comme l’API', () => {
    expect(lengthOf('  été ')).toBe(3);
    expect(lengthOf('😀😀')).toBe(2);
  });
});
