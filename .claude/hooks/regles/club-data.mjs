// Données réelles du club (SPEC 038) : le dépôt est public, aucun classeur ni fichier de data/ n'y entre.
import { spawnSync } from 'node:child_process';

export default {
  id: 'club-data',
  ruleFile: 'infra-securite.md',
  protective: true,
  // Hors du dépôt (chemin relatif en « ../ ») : rien à protéger.
  applies: (path) => !path.startsWith('../') && (/^data\//i.test(path) || /\.(xlsx|xlsm|xlsb|xls|ods|csv|numbers)$/i.test(path)),
  check: ({ path, root }) =>
    // data/ est ignoré par git : on peut y écrire tant qu'aucun fichier n'y est suivi.
    /^data\//i.test(path) && !path.includes('..') && ignored(root, path)
      ? {}
      : {
          block: [
            {
              excerpt: `${path} peut contenir des noms, des téléphones ou des montants réels`,
              fix: 'laisser les classeurs dans data/, ignoré par git ; les tests fabriquent des classeurs fictifs en mémoire',
            },
          ],
        },
};

function ignored(root, path) {
  return spawnSync('git', ['check-ignore', '-q', path], { cwd: root }).status === 0;
}
