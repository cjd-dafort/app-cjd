/** Outils de la barre de mise en forme (FR-004) : ils n'écrivent que la syntaxe acceptée par le site. */
export type MarkdownTool = 'bold' | 'italic' | 'list' | 'link';

export interface Edit {
  text: string;
  /** Sélection à rétablir après la modification. */
  start: number;
  end: number;
}

const PLACEHOLDERS: Record<MarkdownTool, string> = {
  bold: 'texte en gras',
  italic: 'texte en italique',
  list: 'élément',
  link: 'texte du lien',
};

/**
 * Applique un outil à la sélection `[start, end)` de `text` : `**…**`, `_…_`, `- ` en début de chaque ligne, ou
 * `[…](https://)`. Sans sélection, un modèle est inséré et sélectionné, pour être remplacé à la frappe.
 */
export function wrapSelection(text: string, start: number, end: number, tool: MarkdownTool): Edit {
  const selected = text.slice(start, end) || PLACEHOLDERS[tool];
  const before = text.slice(0, start);
  const after = text.slice(end);
  switch (tool) {
    case 'bold':
    case 'italic': {
      const mark = tool === 'bold' ? '**' : '_';
      return {
        text: `${before}${mark}${selected}${mark}${after}`,
        start: start + mark.length,
        end: start + mark.length + selected.length,
      };
    }
    case 'list': {
      const lineStart = before.length === 0 || before.endsWith('\n') ? '' : '\n';
      const items = selected
        .split('\n')
        .map((line) => (line.startsWith('- ') ? line : `- ${line}`))
        .join('\n');
      const prefix = `${lineStart}`;
      return {
        text: `${before}${prefix}${items}${after}`,
        start: start + prefix.length,
        end: start + prefix.length + items.length,
      };
    }
    case 'link': {
      const url = 'https://';
      const inserted = `[${selected}](${url})`;
      const urlStart = start + selected.length + 3;
      return { text: `${before}${inserted}${after}`, start: urlStart, end: urlStart + url.length };
    }
  }
}
