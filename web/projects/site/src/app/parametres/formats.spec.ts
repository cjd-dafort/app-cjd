import { chiffresSeuls, grouperNumero, lienSur, lienWhatsApp } from './formats';

describe('formats des paramètres', () => {
  it('groupe un numéro de 8 chiffres par paires', () => {
    expect(grouperNumero('22334455')).toBe('22 33 44 55');
  });

  it('laisse intact ce qui n’est pas un numéro de 8 chiffres', () => {
    expect(grouperNumero('2233')).toBe('2233');
    expect(grouperNumero('[NUMÉRO BANKILY]')).toBe('[NUMÉRO BANKILY]');
    expect(grouperNumero('')).toBe('');
  });

  it('ne garde que les chiffres', () => {
    expect(chiffresSeuls('22 33 44 55')).toBe('22334455');
    expect(chiffresSeuls('+222 22-33-44-55')).toBe('222223344' + '55');
  });

  it('construit le lien WhatsApp à partir du téléphone principal', () => {
    expect(lienWhatsApp('22334455')).toBe('https://wa.me/22222334455');
    expect(lienWhatsApp('22 33 44 55')).toBe('https://wa.me/22222334455');
  });

  it('masque le lien WhatsApp quand le téléphone est vide ou incomplet', () => {
    expect(lienWhatsApp(null)).toBeNull();
    expect(lienWhatsApp(undefined)).toBeNull();
    expect(lienWhatsApp('')).toBeNull();
    expect(lienWhatsApp('2233')).toBeNull();
  });

  it('ne rend lien que les adresses https', () => {
    expect(lienSur('https://facebook.com/club')).toBe('https://facebook.com/club');
    expect(lienSur('http://facebook.com/club')).toBeNull();
    expect(lienSur('javascript:alert(1)')).toBeNull();
    expect(lienSur(undefined)).toBeNull();
  });
});
