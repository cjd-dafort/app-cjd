import { matches, reminderMessage, searchKey, whatsappLink } from './dues.models';

describe('dues.models', () => {
  it('cherche sans tenir compte de la casse ni des accents, et par numéro', () => {
    expect(searchKey('Fatimétou')).toBe('fatimetou');
    expect(matches({ name: 'Fatimétou', phone: '22334455' }, 'FATIME')).toBe(true);
    expect(matches({ name: 'Fatimétou', phone: '22334455' }, '22 33')).toBe(true);
    expect(matches({ name: 'Fatimétou', phone: '22334455' }, 'oumar')).toBe(false);
  });

  it('prépare un lien WhatsApp encodé, avec l’indicatif 222, sans envoi', () => {
    const link = whatsappLink('22334455', reminderMessage('Aminetou', '2026-2027', 500));
    expect(link).toMatch(/^https:\/\/wa\.me\/22222334455\?text=/);
    expect(decodeURIComponent(link!.split('text=')[1])).toContain('exercice 2026-2027');
    expect(whatsappLink('+33612345678', 'x')).toBe('https://wa.me/33612345678?text=x');
    expect(whatsappLink(null, 'x')).toBeNull();
  });
});
