import { Language } from '../language';
import { linkOn } from '../settings/formats';
import { PublicSettings, valueOf } from '../settings/settings.models';

/**
 * Données structurées `NGO` (schema.org, FR-005) : seulement ce qui est renseigné dans les paramètres (rien d'inventé).
 * `sameAs` ne liste que les réseaux en `https://` ; l'adresse n'apparaît que si le siège est renseigné.
 */
export function organizationJsonLd(
  settings: PublicSettings,
  language: Language,
  siteUrl: string,
): Record<string, unknown> | null {
  const name = valueOf(settings, 'name');
  if (!name) {
    return null;
  }
  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'NGO',
    name,
    url: `${siteUrl}/${language}`,
  };
  const logo = valueOf(settings, 'logo');
  if (logo) {
    data['logo'] = absolute(logo, siteUrl);
  }
  const sameAs = ['facebook', 'linkedin', 'youtube']
    .map((key) => linkOn(valueOf(settings, key)))
    .filter((link): link is string => !!link);
  if (sameAs.length > 0) {
    data['sameAs'] = sameAs;
  }
  const headquarters = valueOf(settings, 'headquarters');
  if (headquarters) {
    data['address'] = { '@type': 'PostalAddress', streetAddress: headquarters };
  }
  return data;
}

/** Sérialisation sûre pour une balise `<script>` : `<` est échappé, le texte n'est jamais interprété comme du HTML. */
export function serializeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(new RegExp('[\\u2028\\u2029]', 'g'), (c) => '\\u' + c.charCodeAt(0).toString(16));
}

/** URL absolue d'une ressource du site (les médias sont servis en chemin relatif). */
export function absolute(url: string, siteUrl: string): string {
  return /^https?:\/\//i.test(url) ? url : `${siteUrl}${url.startsWith('/') ? '' : '/'}${url}`;
}
