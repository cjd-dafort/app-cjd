/** « il y a 2 h », « aujourd'hui »… : la dernière activité d'un compte, en français (maquette Paramètres). */
export function since(date: string | null, now: Date = new Date()): string {
  if (!date) {
    return 'jamais connecté';
  }
  const minutes = Math.floor((now.getTime() - new Date(date).getTime()) / 60_000);
  if (minutes < 1) {
    return 'à l’instant';
  }
  if (minutes < 60) {
    return `il y a ${minutes} min`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return hours === 1 ? 'il y a 1 h' : `il y a ${hours} h`;
  }
  const days = Math.floor(hours / 24);
  return days === 1 ? 'hier' : `il y a ${days} j`;
}
