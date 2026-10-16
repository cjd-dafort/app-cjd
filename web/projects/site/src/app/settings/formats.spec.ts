import { digitsOnly, groupNumber, linkOn, linkWhatsApp } from './formats';

describe('formats des paramètres', () => {
  it('groupe un numéro de 8 chiffres par paires', () => {
    expect(groupNumber('22334455')).toBe('22 33 44 55');
  });

  it('laisse intact ce qui n’est pas un numéro de 8 chiffres', () => {
    expect(groupNumber('2233')).toBe('2233');
    expect(groupNumber('[NUMÉRO BANKILY]')).toBe('[NUMÉRO BANKILY]');
    expect(groupNumber('')).toBe('');
  });

  it('ne garde que les chiffres', () => {
    expect(digitsOnly('22 33 44 55')).toBe('22334455');
    expect(digitsOnly('+222 22-33-44-55')).toBe('222223344' + '55');
  });

  it('construit le lien WhatsApp à partir du téléphone principal', () => {
    expect(linkWhatsApp('22334455')).toBe('https://wa.me/22222334455');
    expect(linkWhatsApp('22 33 44 55')).toBe('https://wa.me/22222334455');
  });

  it('préremplit le message WhatsApp, encodé, dans la langue de la page', () => {
    expect(linkWhatsApp('22334455', 'Bonjour & merci')).toBe(
      'https://wa.me/22222334455?text=Bonjour%20%26%20merci',
    );
    expect(linkWhatsApp('22334455', 'السلام عليكم')).toContain('?text=%D8%A7');
    expect(linkWhatsApp('', 'Bonjour')).toBeNull();
  });

  it('masque le lien WhatsApp quand le téléphone est vide ou incomplet', () => {
    expect(linkWhatsApp(null)).toBeNull();
    expect(linkWhatsApp(undefined)).toBeNull();
    expect(linkWhatsApp('')).toBeNull();
    expect(linkWhatsApp('2233')).toBeNull();
  });

  it('ne rend lien que les adresses https', () => {
    expect(linkOn('https://facebook.com/club')).toBe('https://facebook.com/club');
    expect(linkOn('http://facebook.com/club')).toBeNull();
    expect(linkOn('javascript:alert(1)')).toBeNull();
    expect(linkOn(undefined)).toBeNull();
  });
});
