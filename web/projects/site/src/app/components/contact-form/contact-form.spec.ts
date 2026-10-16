import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { Observable, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { verifyAccessibility } from '../../testing/axe';
import { configureTranslation, render, settle } from '../../testing/render';
import { ContactForm } from './contact-form';
import { ContactFormService, MessageInput, SendResult } from './contact-form.service';

const WHATSAPP = 'https://wa.me/22222334455?text=Bonjour';

function configure(result: Observable<SendResult>, query: Record<string, string> = {}) {
  const send = vi.fn((_: MessageInput) => result);
  configureTranslation([
    { provide: ContactFormService, useValue: { send } },
    {
      provide: ActivatedRoute,
      useValue: { snapshot: { queryParamMap: convertToParamMap(query) } },
    },
  ]);
  return send;
}

function input(page: HTMLElement, id: string): HTMLInputElement {
  return page.querySelector<HTMLInputElement>('#' + id)!;
}

function type(page: HTMLElement, id: string, value: string): void {
  const field = input(page, id);
  field.value = value;
  field.dispatchEvent(new Event('input', { bubbles: true }));
}

async function fill(page: HTMLElement, fixture: Parameters<typeof settle>[0]): Promise<void> {
  type(page, 'cf-name', 'Mariem S.');
  type(page, 'cf-contact', '22 33 44 55');
  type(page, 'cf-text', 'Bonjour, les cours de vacances sont-ils ouverts ?');
  await settle(fixture);
}

async function submit(page: HTMLElement, fixture: Parameters<typeof settle>[0]): Promise<void> {
  page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
  await settle(fixture);
}

beforeEach(() => TestBed.resetTestingModule());

describe('ContactForm', () => {
  it('affiche les quatre champs, les six profils, la mention d’information et le champ piège caché', async () => {
    configure(of({ kind: 'sent' }));
    const { page } = await render(ContactForm, { lang: 'fr', whatsapp: WHATSAPP });

    expect(page.querySelector('label[for="cf-name"]')!.textContent).toContain('Nom complet');
    expect(page.querySelector('label[for="cf-contact"]')!.textContent).toContain(
      'E-mail ou téléphone',
    );
    expect(page.querySelectorAll('#cf-profile option').length).toBe(6);
    expect(page.querySelector('label[for="cf-text"]')!.textContent).toContain('Message');
    expect(page.querySelector('[data-testid="contact-privacy"]')!.textContent).toContain('12 mois');
    const trap = page.querySelector<HTMLInputElement>('input[name="website"]')!;
    expect(trap.tabIndex).toBe(-1);
    expect(trap.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(page.querySelector<HTMLInputElement>('input[name="language"]')!.value).toBe('fr');
  });

  it('est un formulaire classique utilisable sans JavaScript (envoi vers l’API)', async () => {
    configure(of({ kind: 'sent' }));
    const { page } = await render(ContactForm, { lang: 'ar' });
    const form = page.querySelector('form')!;

    expect(form.getAttribute('method')).toBe('post');
    expect(form.getAttribute('action')).toBe('/api/public/messages');
    expect(
      ['name', 'contact', 'profile', 'text', 'website', 'language'].every((n) =>
        form.querySelector(`[name="${n}"]`),
      ),
    ).toBe(true);
    expect(page.querySelector<HTMLInputElement>('input[name="language"]')!.value).toBe('ar');
  });

  it('affiche l’erreur sous chaque champ vide, met le focus sur le premier et n’envoie rien', async () => {
    const send = configure(of({ kind: 'sent' }));
    const { fixture, page } = await render(ContactForm, { lang: 'fr' });
    document.body.append(page);

    await submit(page, fixture);

    expect(send).not.toHaveBeenCalled();
    expect(page.querySelector('#cf-name-error')!.textContent).toContain('Indiquez votre nom');
    expect(page.querySelector('#cf-contact-error')!.textContent).toContain('e-mail ou un numéro');
    expect(page.querySelector('#cf-text-error')!.textContent).toContain('Écrivez votre message');
    expect(input(page, 'cf-name').getAttribute('aria-invalid')).toBe('true');
    expect(input(page, 'cf-name').getAttribute('aria-describedby')).toBe('cf-name-error');
    expect(document.activeElement).toBe(input(page, 'cf-name'));
    page.remove();
  });

  it('refuse un contact qui n’est ni un e-mail ni un téléphone et un message trop court', async () => {
    const send = configure(of({ kind: 'sent' }));
    const { fixture, page } = await render(ContactForm, { lang: 'fr' });
    type(page, 'cf-name', 'Mariem');
    type(page, 'cf-contact', 'abc');
    type(page, 'cf-text', 'court');
    await settle(fixture);

    await submit(page, fixture);

    expect(send).not.toHaveBeenCalled();
    expect(page.querySelector('#cf-contact-error')!.textContent).toContain('pas valide');
    expect(page.querySelector('#cf-text-error')!.textContent).toContain('entre 10 et 2 000');
    expect(page.querySelector('#cf-name-error')).toBeNull();
  });

  it('compte les caractères du message', async () => {
    configure(of({ kind: 'sent' }));
    const { fixture, page } = await render(ContactForm, { lang: 'fr' });

    type(page, 'cf-text', 'Bonjour');
    await settle(fixture);

    expect(page.querySelector('[data-testid="contact-counter"]')!.textContent).toContain(
      '7 / 2000 caractères',
    );
  });

  it('envoie le message avec la langue de la page puis montre « Merci »', async () => {
    const send = configure(of({ kind: 'sent' }));
    const { fixture, page } = await render(ContactForm, { lang: 'ar' }, 'ar');
    await fill(page, fixture);

    await submit(page, fixture);

    expect(send).toHaveBeenCalledWith({
      name: 'Mariem S.',
      contact: '22 33 44 55',
      profile: 'PARENT_OR_STUDENT',
      text: 'Bonjour, les cours de vacances sont-ils ouverts ?',
      language: 'ar',
    });
    const thanks = page.querySelector('[data-testid="contact-thanks"]')!;
    expect(thanks.textContent).toContain('شكرًا، تم إرسال رسالتك.');
    expect(thanks.textContent).toContain('[المدة للتأكيد]');
    expect(page.querySelector('form')).toBeNull();
  });

  it('le délai de réponse reste un repère à confirmer en français', async () => {
    configure(of({ kind: 'sent' }));
    const { fixture, page } = await render(ContactForm, { lang: 'fr' });
    await fill(page, fixture);

    await submit(page, fixture);

    expect(page.querySelector('[data-testid="contact-thanks"]')!.textContent).toContain(
      '[DÉLAI À CONFIRMER]',
    );
  });

  it('permet d’écrire un autre message', async () => {
    configure(of({ kind: 'sent' }));
    const { fixture, page } = await render(ContactForm, { lang: 'fr' });
    await fill(page, fixture);
    await submit(page, fixture);

    page.querySelector<HTMLButtonElement>('[data-testid="contact-thanks"] button')!.click();
    await settle(fixture);

    expect(page.querySelector('form')).not.toBeNull();
    expect(input(page, 'cf-name').value).toBe('');
  });

  it('en cas d’échec garde le texte et propose WhatsApp', async () => {
    configure(of({ kind: 'failed' }));
    const { fixture, page } = await render(ContactForm, { lang: 'fr', whatsapp: WHATSAPP });
    await fill(page, fixture);

    await submit(page, fixture);

    const failure = page.querySelector('[data-testid="contact-failed"]')!;
    expect(failure.textContent).toContain(
      "L'envoi a échoué. Réessayez ou écrivez-nous sur WhatsApp.",
    );
    expect(failure.getAttribute('role')).toBe('alert');
    expect(failure.querySelector<HTMLAnchorElement>('a')!.href).toBe(WHATSAPP);
    expect(input(page, 'cf-text').value).toContain('cours de vacances');
    expect(input(page, 'cf-name').value).toBe('Mariem S.');
  });

  it('masque le lien WhatsApp de l’échec sans téléphone principal', async () => {
    configure(of({ kind: 'failed' }));
    const { fixture, page } = await render(ContactForm, { lang: 'fr', whatsapp: null });
    await fill(page, fixture);

    await submit(page, fixture);

    expect(page.querySelector('[data-testid="contact-failed"]')).not.toBeNull();
    expect(page.querySelector('[data-testid="contact-failed"] a')).toBeNull();
  });

  it('montre « Envoi… » et désactive le bouton pendant l’envoi, sans doubler l’envoi', async () => {
    const never = new Observable<SendResult>(() => undefined);
    const send = configure(never);
    const { fixture, page } = await render(ContactForm, { lang: 'fr' });
    await fill(page, fixture);

    await submit(page, fixture);
    await submit(page, fixture);

    const button = page.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    expect(button.textContent!.trim()).toBe('Envoi…');
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(page.querySelector('form')!.getAttribute('aria-busy')).toBe('true');
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('affiche les champs refusés par l’API sous le champ et y met le focus', async () => {
    configure(of({ kind: 'invalid', fields: ['contact'] }));
    const { fixture, page } = await render(ContactForm, { lang: 'fr' });
    document.body.append(page);
    await fill(page, fixture);

    await submit(page, fixture);

    expect(page.querySelector('#cf-contact-error')!.textContent).toContain('valeur non acceptée');
    expect(document.activeElement).toBe(input(page, 'cf-contact'));
    page.remove();
  });

  it('montre « Merci » après un envoi classique réussi (?contact=sent)', async () => {
    configure(of({ kind: 'sent' }), { contact: 'sent' });
    const { page } = await render(ContactForm, { lang: 'fr' });

    expect(page.querySelector('[data-testid="contact-thanks"]')).not.toBeNull();
  });

  it('montre l’échec après un envoi classique refusé (?contact=error)', async () => {
    configure(of({ kind: 'sent' }), { contact: 'error' });
    const { page } = await render(ContactForm, { lang: 'fr', whatsapp: WHATSAPP });

    expect(page.querySelector('[data-testid="contact-failed"]')).not.toBeNull();
    expect(page.querySelector('form')).not.toBeNull();
  });

  it('passe axe en français et en arabe, avec erreurs, merci et échec', async () => {
    for (const lang of ['fr', 'ar'] as const) {
      TestBed.resetTestingModule();
      configure(of({ kind: 'failed' }));
      const { fixture, page } = await render(ContactForm, { lang, whatsapp: WHATSAPP }, lang);
      await verifyAccessibility(page);
      await submit(page, fixture); // erreurs de champ
      await verifyAccessibility(page);
      await fill(page, fixture);
      await submit(page, fixture); // échec
      await verifyAccessibility(page);
    }
    TestBed.resetTestingModule();
    configure(of({ kind: 'sent' }), { contact: 'sent' });
    const { page } = await render(ContactForm, { lang: 'ar' }, 'ar');
    await verifyAccessibility(page);
  });
});
