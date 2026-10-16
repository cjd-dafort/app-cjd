/** Contrôles de saisie du formulaire de contact : mêmes règles que l'API (SPEC 009, R-03), pour afficher l'erreur sans attendre. */

export const NAME_MIN = 2;
export const NAME_MAX = 80;
export const TEXT_MIN = 10;
export const TEXT_MAX = 2000;

const EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;

/** Longueur telle que l'API la compte : NFC, espaces de bord retirés, points de code. */
export function lengthOf(text: string): number {
  return Array.from(text.normalize('NFC').trim()).length;
}

/** Chiffres arabes (٠-٩, ۰-۹) ramenés à 0-9 : les claviers arabes les produisent. */
function asciiDigits(text: string): string {
  return text.replace(/[٠-٩۰-۹]/g, (c) => String((c.codePointAt(0)! - 0x0660) % 0x10));
}

/** Nature du contact : une adresse e-mail, un numéro de téléphone, ou rien de valide (`null`). */
export function contactKind(value: string): 'email' | 'phone' | null {
  const text = value.trim();
  if (text.includes('@')) {
    return text.length <= 254 && EMAIL.test(text) ? 'email' : null;
  }
  let number = asciiDigits(text).replace(/[ .\-() ]/g, '');
  if (number.startsWith('00')) {
    number = '+' + number.slice(2);
  }
  return /^\d{8}$/.test(number) || /^\+\d{8,15}$/.test(number) ? 'phone' : null;
}

export type FieldName = 'name' | 'contact' | 'text';

/** Clé d'erreur (sous `contactForm.errors`) d'un champ, ou `null` s'il est valide. */
export function errorOf(field: FieldName, value: string): string | null {
  const length = lengthOf(value);
  switch (field) {
    case 'name':
      return length === 0
        ? 'nameRequired'
        : length < NAME_MIN || length > NAME_MAX
          ? 'nameLength'
          : null;
    case 'contact':
      return length === 0 ? 'contactRequired' : contactKind(value) ? null : 'contactInvalid';
    case 'text':
      return length === 0
        ? 'textRequired'
        : length < TEXT_MIN || length > TEXT_MAX
          ? 'textLength'
          : null;
  }
}
