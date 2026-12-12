// Portée commune des règles front : code des projets site, admin, ui (hors tests).
export const isFrontCode = (path) =>
  /^web\/projects\/(site|admin|ui)\/.+\.(html|ts|css|scss)$/.test(path) && !/\.spec\.ts$/.test(path);

/** Numéro de ligne (1-based) d'un index dans un texte, et la ligne elle-même. */
export function lineOf(text, index) {
  const before = text.slice(0, index);
  const line = before.split('\n').length;
  const start = before.lastIndexOf('\n') + 1;
  const end = text.indexOf('\n', index);
  return { line, text: text.slice(start, end === -1 ? undefined : end).trim().slice(0, 160) };
}
