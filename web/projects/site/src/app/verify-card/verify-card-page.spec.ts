import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { vi } from 'vitest';
import { verifyAccessibility } from '../testing/axe';
import { configureTranslation, render, settle } from '../testing/render';
import { VerifyCardPage } from './verify-card-page';
import { VerifyOutcome, displayCode, normalizeCode } from './verify-card.models';
import { VerifyCardService } from './verify-card.service';

const valid: VerifyOutcome = {
  kind: 'result',
  code: 'K7QF-3M9P-X2TA',
  checkedAt: '2026-10-14T10:24:00Z',
  verification: {
    status: 'VALID',
    card: {
      printedName: 'Awa Ba',
      memberNumber: 'CJD-0003',
      category: 'BOARD',
      categoryLabel: { fr: 'Bureau', ar: 'المكتب' },
      validUntil: '2027-08-31',
      hasPhoto: true,
    },
  },
};

const revoked: VerifyOutcome = {
  kind: 'result',
  code: 'H3PX-7KC2-M9VE',
  checkedAt: '2026-10-14T10:24:00Z',
  verification: { status: 'REVOKED', card: null },
};

describe('VerifyCardPage (/:lang/verifier/:code, SPEC 021 US3)', () => {
  beforeEach(() =>
    configureTranslation([provideRouter([]), provideHttpClient(), provideHttpClientTesting()]),
  );

  it('carte valide : statut, photo, nom, numéro, catégorie et fin de validité ; page noindex', async () => {
    const { page } = await render(VerifyCardPage, {
      lang: 'fr',
      code: 'K7QF3M9PX2TA',
      verification: valid,
    });
    expect(page.querySelector('#verify-status')!.textContent).toContain('Carte valide');
    expect(page.querySelector('#verify-status')!.textContent).toContain('2026-2027');
    const card = page.querySelector('#verify-card')!;
    expect(card.textContent).toContain('Awa Ba');
    expect(card.textContent).toContain('CJD-0003');
    expect(card.textContent).toContain('Bureau');
    expect(card.textContent).toContain('31 août 2027');
    expect(page.textContent).toContain('14 octobre 2026');
    expect(page.querySelector('[role="status"] #verify-status')).not.toBeNull();
    expect(card.querySelector('img')!.getAttribute('src')).toBe(
      '/api/public/cards/K7QF3M9PX2TA/photo',
    );
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
      'noindex',
    );
    await verifyAccessibility(page);
  });

  it('carte révoquée : statut seul, aucun détail du membre', async () => {
    const { page } = await render(VerifyCardPage, {
      lang: 'fr',
      code: 'H3PX7KC2M9VE',
      verification: revoked,
    });
    expect(page.querySelector('#verify-status')!.getAttribute('data-status')).toBe('REVOKED');
    expect(page.querySelector('#verify-status')!.textContent).toContain('Carte révoquée');
    expect(page.querySelector('#verify-card')).toBeNull();
  });

  it('en arabe : libellés arabes, catégorie traduite, code en LTR', async () => {
    const { page } = await render(
      VerifyCardPage,
      { lang: 'ar', code: 'K7QF3M9PX2TA', verification: valid },
      'ar',
    );
    expect(page.querySelector('#verify-status')!.textContent).toContain('بطاقة صالحة');
    expect(page.querySelector('#verify-card')!.textContent).toContain('المكتب');
    expect(page.querySelector('#verified-code strong')!.getAttribute('dir')).toBe('ltr');
    await verifyAccessibility(page);
  });

  it('formulaire : un code vide affiche une erreur, un code saisi mène à sa page normalisée', async () => {
    const { fixture, page } = await render(VerifyCardPage, { lang: 'fr' });
    expect(page.querySelector('#verify-status')).toBeNull();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    page.querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle(fixture);
    expect(page.querySelector('#verify-error')!.textContent).toContain('Saisissez le code');
    expect(page.querySelector('#verify-code')!.getAttribute('aria-invalid')).toBe('true');

    const input = page.querySelector<HTMLInputElement>('#verify-code')!;
    input.value = 'k7qf-3m9p-x2ta';
    input.dispatchEvent(new Event('input'));
    page.querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle(fixture);
    expect(navigate).toHaveBeenCalledWith(['/', 'fr', 'verifier', 'K7QF3M9PX2TA']);
    expect(page.querySelector('#verify-error')).toBeNull();
  });

  it('trop de vérifications (429) : message « Réessayez dans une minute »', async () => {
    const { page } = await render(VerifyCardPage, {
      lang: 'fr',
      code: 'K7QF3M9PX2TA',
      verification: { kind: 'limited', code: 'K7QF-3M9P-X2TA', checkedAt: '2026-10-14T10:24:00Z' },
    });
    expect(page.querySelector('#verify-status')!.textContent).toContain(
      'Réessayez dans une minute.',
    );
  });
});

describe('VerifyCardService et normalisation', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }),
  );

  it('normalise le code comme l’API (O → 0, I et L → 1, sans séparateurs)', () => {
    expect(normalizeCode(' k7qf-3m9p-x2ta ')).toBe('K7QF3M9PX2TA');
    expect(normalizeCode('oil')).toBe('011');
    expect(displayCode('k7qf3m9px2ta')).toBe('K7QF-3M9P-X2TA');
  });

  it('appelle l’API avec le code normalisé et traduit un 429 en « limité »', async () => {
    const service = TestBed.inject(VerifyCardService);
    const http = TestBed.inject(HttpTestingController);
    const result = firstValueFrom(service.verify('k7qf-3m9p-x2ta'));
    http
      .expectOne('/api/public/cards/K7QF3M9PX2TA')
      .flush({ title: 'Trop de vérifications' }, { status: 429, statusText: 'Too Many Requests' });
    expect(await result).toEqual(
      expect.objectContaining({ kind: 'limited', code: 'K7QF-3M9P-X2TA' }),
    );
    http.verify();
  });
});
