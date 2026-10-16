import { describe, expect, it } from 'vitest';
import { PublicSettings } from '../settings/settings.models';
import { absolute, organizationJsonLd, serializeJsonLd } from './json-ld';

const SETTINGS: PublicSettings = {
  settings: {
    name: { value: 'Club des Jeunes de Dafort' },
    logo: { value: '/media/logo.png' },
    facebook: { value: 'https://facebook.com/club' },
    linkedin: { value: 'http://linkedin.com/club' },
    headquarters: { value: 'Nouakchott' },
  },
};

describe('JSON-LD NGO', () => {
  it('ne contient que ce qui est renseigné, avec des URL absolues et des réseaux en https', () => {
    const data = organizationJsonLd(SETTINGS, 'fr', 'https://exemple.org')!;
    expect(data).toMatchObject({
      '@type': 'NGO',
      name: 'Club des Jeunes de Dafort',
      url: 'https://exemple.org/fr',
      logo: 'https://exemple.org/media/logo.png',
      sameAs: ['https://facebook.com/club'],
      address: { streetAddress: 'Nouakchott' },
    });
  });

  it('est absent sans nom (rien d’inventé) et sans champ facultatif vide', () => {
    expect(organizationJsonLd({ settings: {} }, 'fr', 'https://exemple.org')).toBeNull();
    const minimal = organizationJsonLd(
      { settings: { name: { value: 'X' } } },
      'ar',
      'https://exemple.org',
    )!;
    expect(Object.keys(minimal).sort()).toEqual(['@context', '@type', 'name', 'url']);
  });

  it('échappe « < » pour ne jamais fermer la balise script', () => {
    const json = serializeJsonLd({ name: '</script><script>alert(1)</script>' });
    expect(json).not.toContain('<');
    expect(JSON.parse(json).name).toBe('</script><script>alert(1)</script>');
  });

  it('construit des URL absolues', () => {
    expect(absolute('/media/a.jpg', 'https://x.org')).toBe('https://x.org/media/a.jpg');
    expect(absolute('https://cdn.org/a.jpg', 'https://x.org')).toBe('https://cdn.org/a.jpg');
  });
});
