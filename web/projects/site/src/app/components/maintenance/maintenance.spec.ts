import { RESPONSE_INIT } from '@angular/core';
import { beforeEach, describe, expect, it } from 'vitest';
import { verifyAccessibility } from '../../testing/axe';
import { configureTranslation, render } from '../../testing/render';
import { Maintenance } from './maintenance';

describe('Maintenance', () => {
  const response: ResponseInit = { status: 200, headers: new Headers() };

  beforeEach(() => configureTranslation([{ provide: RESPONSE_INIT, useValue: response }]));

  it('annonce la maintenance en FR et en AR, répond 503, sans cache, avec Retry-After', async () => {
    const { page } = await render(Maintenance, { whatsapp: null });
    expect(page.querySelector('h1')!.textContent).toContain(
      'Le site revient dans quelques minutes',
    );
    expect(page.querySelector('h2[lang="ar"]')!.textContent).toContain('سيعود الموقع خلال دقائق');
    expect(response.status).toBe(503);
    const headers = new Headers(response.headers);
    expect(headers.get('Retry-After')).toBe('60');
    expect(headers.get('Cache-Control')).toBe('no-store');
    // Numéro inconnu : repère, pas de lien WhatsApp.
    expect(page.querySelector('main a')).toBeNull();
    expect(page.querySelector('main')!.textContent).toContain('[À CONFIRMER]');
    expect(page.querySelector('main')!.textContent).toContain('[بانتظار التأكيد]');
  });

  it('déclare le français sur ses fragments, même sur la page arabe', async () => {
    const { page } = await render(Maintenance, { whatsapp: null }, 'ar');
    expect(page.querySelector('header')!.getAttribute('lang')).toBe('fr');
    expect(page.querySelector('main')!.getAttribute('lang')).toBe('fr');
  });

  it('propose WhatsApp quand le téléphone est connu, sur la page arabe aussi', async () => {
    const { page } = await render(Maintenance, { whatsapp: 'https://wa.me/22200000000' }, 'ar');
    expect(page.querySelector('h1')!.textContent).toContain(
      'Le site revient dans quelques minutes',
    );
    expect(page.querySelector('main a')!.getAttribute('href')).toBe('https://wa.me/22200000000');
    expect(page.querySelector('main')!.textContent).not.toContain('[À CONFIRMER]');
    await verifyAccessibility(page);
  });
});
