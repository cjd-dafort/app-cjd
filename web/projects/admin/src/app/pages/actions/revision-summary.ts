import { Revision, RevisionChange } from './actions.models';

const FIELDS: Record<string, string> = {
  title: 'du titre',
  place: 'du lieu',
  description: 'de la description',
  shortNote: 'de la note',
};
const LANGUAGES: Record<string, string> = { fr: 'français', ar: 'arabe' };

/** Une modification en une phrase : « Texte arabe du titre ajouté », « 2 résultats ajoutés »… (R-04). */
export function changeLabel(change: RevisionChange): string {
  const { field, language, kind, count } = change;
  const verb = { ADDED: 'ajouté', MODIFIED: 'modifié', REMOVED: 'supprimé' }[kind];
  if (field === 'results') {
    const n = count ?? 1;
    return `${n} ${n > 1 ? 'résultats' : 'résultat'} ${verb}${n > 1 ? 's' : ''}`;
  }
  if (field === 'photo') {
    return `Photo ${{ ADDED: 'ajoutée', MODIFIED: 'remplacée', REMOVED: 'retirée' }[kind]}`;
  }
  if (field === 'date') {
    return `Date ${{ ADDED: 'ajoutée', MODIFIED: 'modifiée', REMOVED: 'retirée' }[kind]}`;
  }
  if (field === 'schoolYear') {
    return `Année scolaire ${{ ADDED: 'ajoutée', MODIFIED: 'modifiée', REMOVED: 'retirée' }[kind]}`;
  }
  if (field === 'featured') {
    return kind === 'ADDED' ? 'Action mise en avant' : 'Mise en avant retirée';
  }
  return `Texte ${LANGUAGES[language ?? 'fr']} ${FIELDS[field] ?? field} ${verb}`;
}

/** Ce qui s'est passé lors de cette version, en une ligne. */
export function revisionSummary(revision: Revision): string {
  if (revision.initial) {
    return 'Version initiale (avant l’historique)';
  }
  if (revision.kind === 'CREATED') {
    return 'Création de l’action';
  }
  if (revision.kind === 'RESTORED') {
    const when = revision.restoredFromDate
      ? new Intl.DateTimeFormat('fr-FR', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          timeZone: 'Africa/Nouakchott',
        }).format(new Date(revision.restoredFromDate))
      : '';
    return `Restauration de la version du ${when}`.trim();
  }
  if (revision.firstPublication) {
    return 'Première publication';
  }
  if (revision.changes.length === 0) {
    return revision.kind === 'PUBLISHED' ? 'Publication sans modification' : 'Enregistrement';
  }
  return revision.changes.map(changeLabel).join(' · ');
}

/** Titre de la ligne : « Version de travail », « Publiée », « Brouillon ». */
export function revisionTitle(revision: Revision): string {
  if (revision.role === 'WORKING') {
    return 'Version de travail';
  }
  return revision.kind === 'PUBLISHED' ? 'Publiée' : 'Brouillon';
}
