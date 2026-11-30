import { describe, expect, it } from 'vitest';
import { wrapSelection } from './markdown-tools';

describe('wrapSelection (barre de mise en forme, FR-004)', () => {
  it('met la sélection en gras ou en italique', () => {
    expect(wrapSelection('un mot ici', 3, 6, 'bold')).toEqual({
      text: 'un **mot** ici',
      start: 5,
      end: 8,
    });
    expect(wrapSelection('un mot', 3, 6, 'italic').text).toBe('un _mot_');
  });

  it('sans sélection, insère un modèle sélectionné', () => {
    const edit = wrapSelection('', 0, 0, 'bold');
    expect(edit.text).toBe('**texte en gras**');
    expect(edit.text.slice(edit.start, edit.end)).toBe('texte en gras');
  });

  it('transforme chaque ligne sélectionnée en élément de liste, sur une nouvelle ligne', () => {
    expect(wrapSelection('Objectifs :un\ndeux', 11, 18, 'list').text).toBe(
      'Objectifs :\n- un\n- deux',
    );
  });

  it('crée un lien https et sélectionne l’adresse à compléter', () => {
    const edit = wrapSelection('le club', 3, 7, 'link');
    expect(edit.text).toBe('le [club](https://)');
    expect(edit.text.slice(edit.start, edit.end)).toBe('https://');
  });
});
