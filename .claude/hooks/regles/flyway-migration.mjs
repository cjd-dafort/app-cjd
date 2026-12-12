// Une migration Flyway déjà commitée n'est jamais modifiée.
import { execFileSync } from 'node:child_process';

export default {
  id: 'flyway-migration',
  ruleFile: 'base-de-donnees.md',
  protective: true,
  applies: (path) => /^api\/src\/main\/resources\/db\/migration\/V.*\.sql$/.test(path),
  check: ({ path, root }) => {
    try {
      execFileSync('git', ['ls-files', '--error-unmatch', path], { cwd: root, stdio: 'ignore' });
    } catch {
      return {}; // pas encore suivie par git : modification autorisée
    }
    return {
      block: [{ excerpt: `${path} est une migration déjà commitée`, fix: 'créer une nouvelle migration VNNN__… au lieu de la modifier' }],
    };
  },
};
