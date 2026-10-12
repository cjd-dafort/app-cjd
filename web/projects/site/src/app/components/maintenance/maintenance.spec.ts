import { RESPONSE_INIT } from '@angular/core';
import { beforeEach, describe, expect, it } from 'vitest';
import { verifyAccessibility } from '../../testing/axe';
import { configureTranslation, render } from '../../testing/render';
import { Maintenance } from './maintenance';

describe('Maintenance', () => {
  const response: ResponseInit = { status: 200, headers: new Headers() };

  beforeEach(() => configureTranslation([{ provide: RESPONSE_INIT, useValue: response }]));

  it('annonce la maintenance et répond 503, sans cache, avec Retry-After', async () => {
    const { page } = await render(Maintenance, { whatsapp: null });
    expect(page.querySelector('h1')!.textContent).toContain('Site en maintenance');
    expect(response.status).toBe(503);
    const headers = new Headers(response.headers);
    expect(headers.get('Retry-After')).toBe('60');
    expect(headers.get('Cache-Control')).toBe('no-store');
    expect(page.querySelector('a')).toBeNull();
  });

  it('propose WhatsApp quand le téléphone est connu, en arabe aussi', async () => {
    const { page } = await render(Maintenance, { whatsapp: 'https://wa.me/22222334455' }, 'ar');
    expect(page.querySelector('h1')!.textContent).toContain('الصيانة');
    expect(page.querySelector('a')!.getAttribute('href')).toBe('https://wa.me/22222334455');
    await verifyAccessibility(page);
  });
});
