/** « il y a 2 h », « aujourd'hui »… : la dernière activité d'un compte, en français (maquette Paramètres). */
export function depuis(date: string | null, maintenant: Date = new Date()): string {
  if (!date) {
    return 'jamais connecté';
  }
  const minutes = Math.floor((maintenant.getTime() - new Date(date).getTime()) / 60_000);
  if (minutes < 1) {
    return 'à l’instant';
  }
  if (minutes < 60) {
    return `il y a ${minutes} min`;
  }
  const heures = Math.floor(minutes / 60);
  if (heures < 24) {
    return heures === 1 ? 'il y a 1 h' : `il y a ${heures} h`;
  }
  const jours = Math.floor(heures / 24);
  return jours === 1 ? 'hier' : `il y a ${jours} j`;
}
