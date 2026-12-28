import { ListQuery } from '../../../shared/list/list-state';
import { ROLES, STATUS_LABELS } from './users.labels';
import { User } from './users.models';

/** Recherche, filtres, tri et pagination des comptes : faits dans le navigateur, la liste est courte (R2). */
const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('fr');

const SORTS: Record<string, (a: User, b: User) => number> = {
  name: (a, b) => a.name.localeCompare(b.name, 'fr'),
  role: (a, b) => ROLES[a.role].label.localeCompare(ROLES[b.role].label, 'fr'),
  status: (a, b) => STATUS_LABELS[a.status].localeCompare(STATUS_LABELS[b.status], 'fr'),
  activity: (a, b) => (a.lastActivity ?? '').localeCompare(b.lastActivity ?? ''),
};

/** Sans l'onglet : sert aux nombres affichés sur chaque onglet. */
export function searched(users: readonly User[], query: ListQuery): User[] {
  const text = fold(query.q);
  const status = query.filters['status'];
  return users.filter(
    (u) => (!text || fold(u.name).includes(text)) && (!status || u.status === status),
  );
}

export function matching(users: readonly User[], query: ListQuery): User[] {
  const sign = query.direction === 'asc' ? 1 : -1;
  return searched(users, query)
    .filter((u) => query.tab === 'ALL' || u.role === query.tab)
    .sort((a, b) => sign * (SORTS[query.sort] ?? SORTS['name'])(a, b) || SORTS['name'](a, b));
}
