import { Revision, RevisionChange } from './actions.models';

const FIELDS: Record<string, string> = {
  title: 'du titre',
  place: 'du lieu',
  description: 'de la description',
  shortNote: 'de la note',
};
const LANGUAGES: Record<string, string> = { fr: 'français', ar: 'arabe' };
const ZONE = 'Africa/Nouakchott';
const DAY = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE }); // AAAA-MM-JJ, pour comparer des jours
const TIME = new Intl.DateTimeFormat('fr-FR', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: ZONE,
});
const FULL = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: ZONE,
});
/** Au-delà, le résumé se termine par « et N autres modifications » (cas limite « résumé long »). */
const NAMED_CHANGES = 3;

/** « Aujourd’hui à 09:40 », « Hier à 18:02 », sinon « 12 oct. 2026 à 18:02 » (heure de Nouakchott). */
export function revisionDate(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  const time = TIME.format(date);
  const day = DAY.format(date);
  if (day === DAY.format(now)) {
    return `Aujourd’hui à ${time}`;
  }
  if (day === DAY.format(new Date(now.getTime() - 86_400_000))) {
    return `Hier à ${time}`;
  }
  return `${FULL.format(date)} à ${time}`;
}

/** Version désignée dans une phrase (SPEC 027) : « version d’aujourd’hui à 09:40 », « version du 12 oct. 2026 à 18:02 ». */
export function datedVersion(iso: string, now: Date = new Date()): string {
  const when = revisionDate(iso, now);
  return /^(Aujourd’hui|Hier)/.test(when)
    ? `version d’${when.charAt(0).toLowerCase()}${when.slice(1)}`
    : `version du ${when}`;
}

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
    return revision.restoredFromDate
      ? `V${datedVersion(revision.restoredFromDate).slice(1)} restaurée`
      : 'Ancienne version restaurée';
  }
  if (revision.firstPublication) {
    return 'Première publication';
  }
  if (revision.changes.length === 0) {
    return revision.kind === 'PUBLISHED' ? 'Publication sans modification' : 'Enregistrement';
  }
  const named = revision.changes.slice(0, NAMED_CHANGES).map(changeLabel);
  const others = revision.changes.length - named.length;
  if (others > 0) {
    named.push(`et ${others} ${others > 1 ? 'autres modifications' : 'autre modification'}`);
  }
  return named.join(' · ');
}

/** Titre de la ligne : « Version de travail », « Publiée », « Brouillon ». */
export function revisionTitle(revision: Revision): string {
  if (revision.role === 'WORKING') {
    return 'Version de travail';
  }
  return revision.kind === 'PUBLISHED' ? 'Publiée' : 'Brouillon';
}
