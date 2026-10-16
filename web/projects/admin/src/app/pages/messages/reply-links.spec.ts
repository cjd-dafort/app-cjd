import { describe, expect, it } from 'vitest';
import { Replyable, callLink, greeting, mailtoLink, whatsappLink } from './reply-links';

const PHONE_FR: Replyable = {
  name: 'Mariem S.',
  contact: '+22222334455',
  contactType: 'PHONE',
  language: 'FR',
};
const EMAIL_AR: Replyable = {
  name: 'Oumar D.',
  contact: 'oumar@exemple.test',
  contactType: 'EMAIL',
  language: 'AR',
};

describe('reply-links', () => {
  it('la formule d’accueil suit la langue du message', () => {
    expect(greeting(PHONE_FR, 'Club des Jeunes de Dafort')).toBe(
      'Bonjour Mariem S., merci pour votre message envoyé à Club des Jeunes de Dafort.',
    );
    expect(greeting(EMAIL_AR, 'النادي')).toMatch(/^مرحبا Oumar D\./);
  });

  it('WhatsApp : numéro international sans « + » et texte encodé, pour un téléphone seulement', () => {
    const link = whatsappLink(PHONE_FR, 'le club')!;
    expect(link.startsWith('https://wa.me/22222334455?text=')).toBe(true);
    expect(decodeURIComponent(link.split('?text=')[1])).toContain('Bonjour Mariem S.');
    expect(whatsappLink(EMAIL_AR, 'النادي')).toBeNull();
  });

  it('e-mail : mailto avec objet et corps, pour une adresse seulement', () => {
    const link = mailtoLink(EMAIL_AR, 'النادي')!;
    expect(link.startsWith('mailto:oumar@exemple.test?subject=')).toBe(true);
    expect(decodeURIComponent(link)).toContain('مرحبا Oumar D.');
    expect(mailtoLink(PHONE_FR, 'le club')).toBeNull();
  });

  it('appel : tel: pour un téléphone seulement', () => {
    expect(callLink(PHONE_FR)).toBe('tel:+22222334455');
    expect(callLink(EMAIL_AR)).toBeNull();
  });
});
