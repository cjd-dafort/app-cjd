import { beforeEach, describe, expect, it } from 'vitest';
import { PublicSettings } from '../../settings/settings.models';
import { verifyAccessibility } from '../../testing/axe';
import { configureTranslation, render } from '../../testing/render';
import { Contact } from './contact';

beforeEach(() => configureTranslation());

const SETTINGS: PublicSettings = {
  settings: {
    main_phone: { value: '22334455', display: '22 33 44 55' },
    secondary_phone: { value: '33445566', display: '33 44 55 66' },
    email_public: { value: 'contact@exemple.test' },
    headquarters: { value: 'Nouakchott' },
  },
};

describe('Contact', () => {
  it('affiche les coordonnées des paramètres', async () => {
    const { page } = await render(Contact, { settings: SETTINGS });
    const details = page.querySelector('[data-testid="contact-details"]')!.textContent!;
    for (const text of ['22 33 44 55', '33 44 55 66', 'contact@exemple.test', 'Nouakchott']) {
      expect(details).toContain(text);
    }
    expect(page.querySelector('a[href="mailto:contact@exemple.test"]')).not.toBeNull();
  });

  it('ouvre WhatsApp vers le téléphone principal avec un message en français', async () => {
    const { page } = await render(Contact, { settings: SETTINGS });
    const link = page.querySelector<HTMLAnchorElement>('#contact-whatsapp')!;
    expect(link.href).toContain('https://wa.me/22222334455?text=');
    expect(decodeURIComponent(link.href)).toContain('Bonjour');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('prérempli le message en arabe sur la page arabe', async () => {
    const { page } = await render(Contact, { settings: SETTINGS }, 'ar');
    const link = page.querySelector<HTMLAnchorElement>('#contact-whatsapp')!;
    expect(decodeURIComponent(link.href)).toMatch(/[؀-ۿ]/);
    expect(decodeURIComponent(link.href)).not.toContain('Bonjour');
  });

  it('masque WhatsApp et le second téléphone quand ils sont vides, et met des repères', async () => {
    const empty: PublicSettings = {
      settings: { main_phone: { placeholder: '[TÉLÉPHONE PRINCIPAL]' } },
    };
    const { page } = await render(Contact, { settings: empty });
    expect(page.querySelector('#contact-whatsapp')).toBeNull();
    expect(page.textContent).not.toContain('Second téléphone');
    expect(page.textContent).toContain('[TÉLÉPHONE PRINCIPAL]');
    expect(page.textContent).toContain('[À CONFIRMER]'); // e-mail et siège absents : repère générique
  });

  it('réserve l’emplacement du formulaire sans rien afficher (SPEC 009)', async () => {
    const { page } = await render(Contact, { settings: SETTINGS });
    const slot = page.querySelector('#contact-form')!;
    expect(slot).not.toBeNull();
    expect(slot.children.length).toBe(0);
    expect(page.querySelector('form')).toBeNull();
  });

  it('est accessible en français et en arabe (axe)', async () => {
    await verifyAccessibility((await render(Contact, { settings: SETTINGS })).page);
    await verifyAccessibility((await render(Contact, { settings: SETTINGS }, 'ar')).page);
  });
});
