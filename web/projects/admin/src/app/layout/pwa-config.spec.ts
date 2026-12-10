import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * SPEC 018, scénario 1 et SC-002 : la configuration livrée rend le backoffice installable et ne met en cache que la
 * coque statique. Lit les fichiers sources (les tests tournent depuis `web/`).
 */
const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf-8');

describe('Configuration PWA du backoffice', () => {
  const manifest = JSON.parse(read('projects/admin/public/manifest.webmanifest'));
  const ngsw = JSON.parse(read('ngsw-config.json'));
  const tokens = read('projects/ui/src/styles/tokens.css');
  const index = read('projects/admin/src/index.html');

  it('le manifeste a un nom, start_url et scope /admin/, un affichage autonome', () => {
    expect(manifest.name).toBeTruthy();
    expect(manifest.short_name).toBeTruthy();
    expect(manifest.start_url).toBe('/admin/');
    expect(manifest.scope).toBe('/admin/');
    expect(manifest.display).toBe('standalone');
  });

  it('le manifeste déclare les icônes 192, 512 et 512 maskable', () => {
    const icons = manifest.icons.map(
      (i: { sizes: string; purpose: string }) => `${i.sizes} ${i.purpose}`,
    );
    expect(icons).toEqual(
      expect.arrayContaining(['192x192 any', '512x512 any', '512x512 maskable']),
    );
    for (const icon of manifest.icons) {
      expect(() =>
        readFileSync(resolve(process.cwd(), 'projects/admin/public', icon.src)),
      ).not.toThrow();
    }
  });

  it('theme_color et la balise theme-color suivent le jeton bleu nuit', () => {
    const navy = /--color-navy:\s*(#[0-9a-f]{6})/i.exec(tokens)![1].toLowerCase();
    expect(manifest.theme_color.toLowerCase()).toBe(navy);
    const meta = /<meta name="theme-color" content="(#[0-9a-fA-F]{6})"/
      .exec(index)![1]
      .toLowerCase();
    expect(meta).toBe(navy);
    expect(index).toContain('rel="manifest"');
  });

  it('aucune réponse HTTP métier n’est mise en cache (dataGroups vide)', () => {
    expect(ngsw.dataGroups ?? []).toEqual([]);
  });

  it('le cache ne couvre que des fichiers statiques, jamais /api ni /media', () => {
    const files: string[] = ngsw.assetGroups.flatMap(
      (g: { resources: { files?: string[]; urls?: string[] } }) => [
        ...(g.resources.files ?? []),
        ...(g.resources.urls ?? []),
      ],
    );
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      expect(file).not.toMatch(/(^|\/)(api|media)(\/|$)/);
      // Chemins relatifs au build : Angular ajoute lui-même le baseHref /admin/ (sinon rien n'est mis en cache).
      expect(file.startsWith('/admin/')).toBe(false);
    }
    for (const group of ngsw.assetGroups) expect(group.resources.urls ?? []).toEqual([]);
  });

  it('un lien vers un fichier n’est pas servi comme la page de l’application', () => {
    expect(ngsw.navigationUrls).toContain('!/**/*.*');
  });
});
