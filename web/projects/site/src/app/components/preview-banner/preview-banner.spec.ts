import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { verifyAccessibility } from '../../testing/axe';
import { configureTranslation, render, settle } from '../../testing/render';
import { PreviewBanner } from './preview-banner';

beforeEach(() => configureTranslation([provideHttpClient(), provideHttpClientTesting()]));

describe('PreviewBanner', () => {
  it('affiche le libellé, Retour et Publier (Publier masqué sous 1024 px par CSS)', async () => {
    const { page } = await render(PreviewBanner, {});
    expect(page.querySelector('[role=status]')!.textContent).toContain('Aperçu — non publié');
    expect(page.querySelector('#button-preview-back')!.textContent).toContain('Retour');
    const publish = page.querySelector('#button-preview-publish')!;
    expect(publish.className).toContain('hidden');
    expect(publish.className).toContain('lg:inline-flex');
  });

  it('est fixe au défilement et a des cibles de 44 px', async () => {
    const { page } = await render(PreviewBanner, {});
    expect(page.querySelector('[role=status]')!.className).toContain('sticky');
    for (const button of page.querySelectorAll('button')) {
      expect(button.className).toContain('min-h-11');
    }
  });

  it('affiche la mention « aucune modification » quand la version est identique', async () => {
    const { page } = await render(PreviewBanner, { unchanged: true });
    expect(page.textContent).toContain('Aucune modification non publiée');
  });

  it('est en arabe, accessible (axe)', async () => {
    const { page } = await render(PreviewBanner, {}, 'ar');
    expect(page.textContent).toContain('معاينة — غير منشورة');
    expect(page.querySelector('#button-preview-back')!.textContent).toContain('رجوع');
    await verifyAccessibility(page);
  });

  it('Publier : lit la version puis publie ; sans session, invite à se reconnecter', async () => {
    const { fixture, page } = await render(PreviewBanner, {});
    const http = TestBed.inject(HttpTestingController);
    (page.querySelector('#button-preview-publish') as HTMLButtonElement).click();
    http.expectOne('/api/admin/hero').flush({ version: 3 });
    await settle(fixture);
    const post = http.expectOne('/api/admin/hero/publish');
    expect(post.request.body).toEqual({ version: 3 });
    post.flush({}, { status: 401, statusText: 'Unauthorized' });
    await settle(fixture);
    expect(page.querySelector('[role=alert]')!.textContent).toContain('Reconnectez-vous');
  });
});
