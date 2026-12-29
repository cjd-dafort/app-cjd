import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { verifyAccessibility } from '../../testing/axe';
import { Findings } from './findings';
import { ExamResult, FindingsAdmin, FindingsContent } from './findings.models';

/** Laisse les promesses se résoudre, puis rafraîchit la vue (Angular sans zone.js). */
async function wait(fixture: ComponentFixture<unknown>) {
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

/** jsdom n'a pas de `matchMedia` : on simule la requête « 1024 px et plus ». */
function simulateScreen(wide: boolean) {
  vi.stubGlobal('matchMedia', () => ({
    matches: wide,
    media: '(min-width: 64rem)',
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

function result(
  admitted: number,
  total: number,
  fr: string,
  remains: Partial<ExamResult> = {},
): ExamResult {
  return { admitted, total, label: { fr, ar: `ع ${fr}` }, toConfirm: false, ...remains };
}

function working(remains: Partial<FindingsContent> = {}): FindingsContent {
  return {
    title: { fr: 'Aucun élève n’a obtenu le brevet.', ar: 'لم ينجح أي تلميذ' },
    explanation: { fr: 'Nous avons répondu par des cours.', ar: 'دروس دعم' },
    keyFigures: [
      { value: '0 %', label: { fr: 'de réussite au brevet', ar: 'نسبة النجاح' } },
      { value: '14 %', label: { fr: 'au concours', ar: 'المسابقة' } },
    ],
    examResults: [result(11, 34, 'bac 2026'), result(11, 23, 'bac 2025')],
    ...remains,
  };
}

function findings(remains: Partial<FindingsAdmin> = {}): FindingsAdmin {
  return {
    version: 3,
    status: 'DRAFT',
    working: working(),
    updatedBy: null,
    updatedAt: null,
    publishedBy: null,
    publishedAt: null,
    emptyArFields: [],
    toConfirmCount: 0,
    ...remains,
  };
}

describe('Findings (écran du constat)', () => {
  let http: HttpTestingController;

  async function open(data: FindingsAdmin = findings(), wide = false) {
    simulateScreen(wide);
    await TestBed.configureTestingModule({
      imports: [Findings],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(Findings);
    fixture.detectChanges();
    http.expectOne('/api/admin/findings').flush(data);
    await wait(fixture);
    return fixture;
  }

  const root = (f: ComponentFixture<unknown>) => f.nativeElement as HTMLElement;
  const el = <T extends HTMLElement = HTMLInputElement>(f: ComponentFixture<unknown>, id: string) =>
    root(f).querySelector(`#${id}`) as T;

  async function click(f: ComponentFixture<unknown>, id: string) {
    el<HTMLButtonElement>(f, id).click();
    await wait(f);
  }

  function enter(f: ComponentFixture<unknown>, id: string, value: string) {
    const element = el(f, id);
    element.value = value;
    element.dispatchEvent(new Event('input'));
    f.detectChanges();
  }

  async function submit(f: ComponentFixture<unknown>) {
    (root(f).querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    await wait(f);
  }

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('au téléphone (cartes, onglets de langue)', () => {
    it('remplit le formulaire avec la version de travail, libellés en français', async () => {
      const fixture = await open();

      expect(el(fixture, 'findings-title-fr').value).toBe('Aucun élève n’a obtenu le brevet.');
      expect(el(fixture, 'findings-keyFigures-1-value').value).toBe('14 %');
      expect(el(fixture, 'findings-keyFigures-1-label-fr').value).toBe('au concours');
      expect(el(fixture, 'findings-examResults-0-admitted').value).toBe('11');
      expect(el(fixture, 'findings-examResults-0-total').value).toBe('34');
      expect(root(fixture).querySelector('table')).toBeNull();
    });

    it('l’onglet « العربية » affiche les libellés arabes, de droite à gauche', async () => {
      const fixture = await open();

      await click(fixture, 'findings-tab-ar');

      const label = el(fixture, 'findings-keyFigures-0-label-ar');
      expect(label.value).toBe('نسبة النجاح');
      expect(label.getAttribute('lang')).toBe('ar');
      expect(label.closest('[dir]')?.getAttribute('dir')).toBe('rtl');
      expect(el(fixture, 'findings-keyFigures-0-label-fr')).toBeNull();
    });

    it('enregistre la saisie complète, dans l’ordre, nombres convertis (US1-1)', async () => {
      const fixture = await open();
      enter(fixture, 'findings-keyFigures-1-value', '15 %');

      await submit(fixture);
      const request = http.expectOne('/api/admin/findings');
      expect(request.request.method).toBe('PUT');
      expect(request.request.body.version).toBe(3);
      expect(request.request.body.keyFigures[1]).toEqual({
        value: '15 %',
        label: { fr: 'au concours', ar: 'المسابقة' },
      });
      expect(request.request.body.examResults[0]).toEqual({
        admitted: 11,
        total: 34,
        label: { fr: 'bac 2026', ar: 'ع bac 2026' },
        toConfirm: false,
      });
      request.flush(findings({ version: 4 }));
      await wait(fixture);

      expect(root(fixture).textContent).toContain('Brouillon enregistré');
    });

    it('avec 2 chiffres de départ, l’ajout est désactivé et signale « 2 maximum » (US1-3)', async () => {
      const fixture = await open();

      const add = el<HTMLButtonElement>(fixture, 'findings-add-keyFigure');
      expect(add.getAttribute('aria-disabled')).toBe('true');
      expect(el(fixture, 'findings-hint-keyFigures').textContent).toContain('2 maximum');
      add.click();
      await wait(fixture);
      expect(el(fixture, 'findings-keyFigures-2-value')).toBeNull();
    });

    it('ajoute un résultat vide et y place le focus ; à 4, l’ajout est désactivé (US2-4)', async () => {
      const fixture = await open();

      await click(fixture, 'findings-add-examResult');
      expect(document.activeElement?.id).toBe('findings-examResults-2-admitted');

      for (let i = 0; i < 1; i++) {
        await click(fixture, 'findings-add-examResult');
      }
      expect(el(fixture, 'findings-add-examResult').getAttribute('aria-disabled')).toBe('true');
      expect(root(fixture).textContent).toContain('4 maximum');
    });

    it('« Descendre » réordonne, l’annonce et le corps enregistré suit l’ordre (US2-2)', async () => {
      const fixture = await open();

      await click(fixture, 'findings-examResults-0-down');

      expect(el(fixture, 'findings-examResults-0-total').value).toBe('23');
      expect(el(fixture, 'findings-announcement').textContent).toContain('position 2 sur 2');
      expect(document.activeElement?.id).toBe('findings-examResults-1-down');
      await submit(fixture);
      const request = http.expectOne('/api/admin/findings');
      expect(request.request.body.examResults.map((r: ExamResult) => r.total)).toEqual([23, 34]);
      request.flush(findings());
      await wait(fixture);
    });

    it('« Monter » est sans effet sur la première ligne, mais reste focalisable', async () => {
      const fixture = await open();

      const up = el<HTMLButtonElement>(fixture, 'findings-examResults-0-up');
      expect(up.getAttribute('aria-disabled')).toBe('true');
      expect(up.disabled).toBe(false);
      await click(fixture, 'findings-examResults-0-up');
      expect(el(fixture, 'findings-examResults-0-total').value).toBe('34');
    });

    it('supprime un résultat (US2-5)', async () => {
      const fixture = await open();

      await click(fixture, 'findings-examResults-0-remove');

      expect(el(fixture, 'findings-examResults-0-total').value).toBe('23');
      expect(el(fixture, 'findings-examResults-1-total')).toBeNull();
    });

    it('affiche l’erreur « admis > total » sous le champ et y place le focus (US2-3)', async () => {
      const fixture = await open();
      enter(fixture, 'findings-examResults-1-admitted', '40');

      await submit(fixture);
      http.expectOne('/api/admin/findings').flush(
        {
          title: 'Saisie invalide',
          detail: 'Certains champs sont invalides ; rien n’a été enregistré.',
          errors: [
            {
              field: 'examResults[1].admitted',
              message: 'Le nombre d’admis ne peut pas dépasser le total',
            },
          ],
        },
        { status: 422, statusText: 'Unprocessable Content' },
      );
      await wait(fixture);

      const input = el(fixture, 'findings-examResults-1-admitted');
      expect(el(fixture, 'findings-examResults-1-admitted-error').textContent).toContain(
        'ne peut pas dépasser le total',
      );
      expect(input.getAttribute('aria-invalid')).toBe('true');
      expect(input.getAttribute('aria-describedby')).toBe('findings-examResults-1-admitted-error');
      expect(input.value).toBe('40'); // la saisie est conservée
      expect(document.activeElement?.id).toBe('findings-examResults-1-admitted');
    });

    it('« À confirmer » surligne la carte, affiche le message et la pastille d’en-tête (US3-2)', async () => {
      const fixture = await open();

      el(fixture, 'findings-examResults-0-toConfirm').click();
      await wait(fixture);

      expect(el(fixture, 'badge-to-confirm').textContent).toContain('1 chiffre à confirmer');
      const card = root(fixture).querySelector('[data-testid="examResult-card-0"]')!;
      expect(card.className).toContain('border-warning');
      expect(card.textContent).toContain('Nombre d’admis à confirmer avant publication.');
    });

    it('un chiffre à confirmer : pas de confirmation, l’API refuse et le champ est signalé (US2)', async () => {
      const fixture = await open(
        findings({
          working: working({ examResults: [result(57, 73, 'brevet 2026', { toConfirm: true })] }),
          toConfirmCount: 1,
        }),
      );

      await click(fixture, 'button-publish');
      http.expectOne('/api/admin/findings/publish').flush(
        {
          errors: [{ field: 'examResults[0].admitted', message: 'Un chiffre reste à confirmer' }],
        },
        { status: 422, statusText: 'Unprocessable Content' },
      );
      await wait(fixture);

      expect(el(fixture, 'findings-examResults-0-admitted-error').textContent).toContain(
        'Un chiffre reste à confirmer',
      );
      expect(document.activeElement?.id).toBe('findings-examResults-0-admitted');
    });

    it('publie sans confirmation quand rien n’est à signaler', async () => {
      const fixture = await open();

      await click(fixture, 'button-publish');

      http.expectOne('/api/admin/findings/publish').flush({ findings: findings(), warnings: [] });
      await wait(fixture);
    });

    it('enregistre d’abord une saisie modifiée avant d’ouvrir l’aperçu, sur la langue choisie (US1-4)', async () => {
      const fixture = await open();
      const popup = { location: { href: '' }, close: vi.fn(), opener: {} };
      vi.spyOn(window, 'open').mockReturnValue(popup as unknown as Window);
      enter(fixture, 'findings-title-fr', 'Nouveau titre');
      await click(fixture, 'findings-tab-ar');

      await click(fixture, 'button-preview');
      http.expectOne((r) => r.method === 'PUT').flush(findings({ version: 4 }));
      await wait(fixture);
      const link = http.expectOne((r) => r.url === '/api/admin/findings/preview');
      expect(link.request.params.get('lang')).toBe('ar');
      link.flush({
        url: 'http://localhost:4200/ar?preview=x#findings',
        expiresAt: '2026-10-11T10:10:00Z',
      });
      await wait(fixture);

      expect(popup.location.href).toBe('http://localhost:4200/ar?preview=x#findings');
      expect(popup.opener).toBeNull();
    });

    it('jamais publié : signale que le site affiche des repères (US4-1)', async () => {
      const fixture = await open();

      expect(el(fixture, 'badge-status').textContent).toContain('Brouillon');
      expect(el(fixture, 'framed-placeholders').textContent).toContain('repères');
    });

    it('conflit de version : message et bouton « Recharger la page » (FR-018)', async () => {
      const fixture = await open();
      enter(fixture, 'findings-title-fr', 'Autre');

      await submit(fixture);
      http.expectOne('/api/admin/findings').flush(
        {
          detail: 'Une autre personne a modifié le constat. Rechargez la page.',
          updatedBy: 'Aïssata',
          updatedAt: '2026-10-11T10:00:00Z',
        },
        { status: 409, statusText: 'Conflict' },
      );
      await wait(fixture);

      expect(root(fixture).textContent).toContain('Dernière modification par Aïssata.');
      expect(el(fixture, 'button-reload')).not.toBeNull();
    });

    it('passe axe (WCAG 2.2 AA), en français puis en arabe', async () => {
      const fixture = await open(
        findings({
          working: working({ examResults: [result(57, 73, 'brevet', { toConfirm: true })] }),
          toConfirmCount: 1,
        }),
      );

      await verifyAccessibility(root(fixture));
      await click(fixture, 'findings-tab-ar');
      await verifyAccessibility(root(fixture));
    });
  });

  describe('avertissements et limites', () => {
    it('arabe incomplet : la confirmation liste les champs arabes vides, puis ramène sur le premier (US4-5)', async () => {
      const fixture = await open(
        findings({
          working: working({ title: { fr: 'Titre', ar: null } }),
          emptyArFields: ['title', 'examResults[1].label'],
        }),
      );

      await click(fixture, 'button-publish');
      http.expectNone('/api/admin/findings/publish');
      const dialog = el<HTMLDialogElement>(fixture, 'confirmation-findings');
      expect(dialog.textContent).toContain('vides en arabe');
      expect(dialog.textContent).toContain('Titre de la section');
      expect(dialog.textContent).toContain('Résultat 2');

      await click(fixture, 'button-back-to-input');
      expect(document.activeElement?.id).toBe('findings-title-ar');
    });

    it('le compteur d’un libellé passe au rouge au-delà de la limite (FR-016)', async () => {
      const fixture = await open();

      enter(fixture, 'findings-keyFigures-0-label-fr', 'l'.repeat(81));
      await wait(fixture);

      const counter = el(fixture, 'findings-keyFigures-0-label-fr-counter');
      expect(counter.textContent).toContain('81 / 80');
      expect(counter.className).toContain('text-error');
      expect(
        el(fixture, 'findings-keyFigures-0-label-fr').getAttribute('aria-describedby'),
      ).toContain('findings-keyFigures-0-label-fr-counter');
    });
  });

  describe('sur ordinateur (saisie et aperçu en direct)', () => {
    const unconfirmed = () =>
      findings({
        working: working({ examResults: [result(57, 73, 'BEPC 2026', { toConfirm: true })] }),
        toConfirmCount: 1,
      });

    it('une langue à la fois, l’aperçu suit la saisie', async () => {
      const fixture = await open(findings(), true);
      const preview = () => root(fixture).querySelector('[data-testid="live-preview"]')!;

      enter(fixture, 'findings-title-fr', 'Nouveau constat');
      await wait(fixture);
      expect(preview().textContent).toContain('Nouveau constat');
      expect(root(fixture).textContent).toContain('Non enregistré');

      await click(fixture, 'findings-tab-ar');
      expect(el(fixture, 'findings-title-ar').value).toBe('لم ينجح أي تلميذ');
      expect(el(fixture, 'findings-title-fr')).toBeNull();
      expect(preview().textContent).toContain('لم ينجح أي تلميذ');
    });

    it('« Annuler » revient à la version enregistrée', async () => {
      const fixture = await open(findings(), true);
      expect(el(fixture, 'button-cancel').getAttribute('aria-disabled')).toBe('true');

      enter(fixture, 'findings-title-fr', 'Autre');
      await wait(fixture);
      await click(fixture, 'button-cancel');

      expect(el(fixture, 'findings-title-fr').value).toBe('Aucun élève n’a obtenu le brevet.');
    });

    it('un chiffre à confirmer grise « Publier » et s’affiche entre crochets (US2)', async () => {
      const fixture = await open(unconfirmed(), true);

      expect(el(fixture, 'findings-examResults-0-admitted').value).toBe('[57]');
      expect(el(fixture, 'findings-blocked').textContent).toContain('Un chiffre reste à confirmer');
      expect(el(fixture, 'button-publish').getAttribute('aria-disabled')).toBe('true');
      await click(fixture, 'button-publish');
      http.expectNone('/api/admin/findings/publish');

      enter(fixture, 'findings-examResults-0-admitted', '57');
      await wait(fixture);
      expect(el(fixture, 'button-publish').getAttribute('aria-disabled')).toBeNull();
    });

    it('un nombre d’admis vidé est enregistré comme à confirmer', async () => {
      const fixture = await open(findings(), true);
      enter(fixture, 'findings-examResults-0-admitted', '');

      await click(fixture, 'button-save');
      const request = http.expectOne('/api/admin/findings');
      expect(request.request.body.examResults[0]).toMatchObject({
        admitted: null,
        toConfirm: true,
      });
      request.flush(findings());
      await wait(fixture);
    });

    it('4 résultats au plus : le bouton d’ajout disparaît', async () => {
      const fixture = await open(findings(), true);

      await click(fixture, 'findings-add-examResult');
      await click(fixture, 'findings-add-examResult');

      expect(el(fixture, 'findings-add-examResult')).toBeNull();
    });

    it('les flèches sur la poignée réordonnent les résultats', async () => {
      const fixture = await open(findings(), true);

      el(fixture, 'findings-examResults-1-grip').dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowUp' }),
      );
      await wait(fixture);

      expect(el(fixture, 'findings-examResults-0-total').value).toBe('23');
      expect(el(fixture, 'findings-announcement').textContent).toContain('position 1 sur 2');
    });

    it('passe axe (WCAG 2.2 AA)', async () => {
      const fixture = await open(unconfirmed(), true);

      await verifyAccessibility(root(fixture));
    });
  });

  it('erreur réseau au chargement : message, pas de formulaire', async () => {
    simulateScreen(false);
    await TestBed.configureTestingModule({
      imports: [Findings],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(Findings);
    fixture.detectChanges();
    http.expectOne('/api/admin/findings').error(new ProgressEvent('error'));
    await wait(fixture);

    expect(root(fixture).querySelector('form')).toBeNull();
    expect(root(fixture).querySelector('[role="alert"]')?.textContent?.trim()).not.toBe('');
    expect(HttpErrorResponse).toBeDefined();
  });
});
