import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Role } from '../auth/auth.models';
import { SessionService } from '../auth/session.service';
import { verifyAccessibility } from '../testing/axe';
import { BoShell } from './bo-shell';
import { PwaService } from './pwa.service';
import { member, shellProviders } from './testing';

describe('BoShell', () => {
  async function create(role: Role = 'ADMIN') {
    TestBed.configureTestingModule({ imports: [BoShell], providers: shellProviders() });
    TestBed.inject(SessionService).user.set(member(role));
    await TestBed.inject(Router).navigateByUrl('/');
    const fixture = TestBed.createComponent(BoShell);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return {
      fixture,
      page: fixture.nativeElement as HTMLElement,
      http: TestBed.inject(HttpTestingController),
    };
  }

  afterEach(() => (document.body.innerHTML = ''));

  it('« Aller au contenu » est le premier élément focalisable', async () => {
    const { page } = await create();
    const focusable = page.querySelector('a, button, [tabindex="0"]')!;
    expect(focusable.textContent).toContain('Aller au contenu');
  });

  it('activer « Aller au contenu » place le focus sur le contenu sans changer l’adresse', async () => {
    const { page } = await create();
    const link = page.querySelector('a[href="#content"]') as HTMLAnchorElement;
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    link.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement?.id).toBe('content');
  });

  it('porte le menu latéral, la barre d’onglets et la page courante, sans second repère principal', async () => {
    const { page } = await create();
    expect(page.querySelector('bo-sidebar')).not.toBeNull();
    expect(page.querySelector('bo-tab-bar')).not.toBeNull();
    expect(page.querySelector('#content router-outlet, #content p')).not.toBeNull();
    expect(page.querySelectorAll('main').length).toBe(0);
  });

  it('un éditeur qui ouvre /settings est refusé comme avant : la visibilité n’est pas le contrôle d’accès', async () => {
    const { roleGuard } = await import('../auth/role.guard');
    TestBed.configureTestingModule({ providers: shellProviders() });
    const session = TestBed.inject(SessionService);
    session.user.set(member('EDITOR'));
    session.loaded.set(true);
    const result = await TestBed.runInInjectionContext(() =>
      roleGuard('ADMIN')({} as never, {} as never),
    );
    expect(result).not.toBe(true);
  });

  it('est accessible (axe) pour un administrateur', async () => {
    const { page, http } = await create();
    http.expectOne('/api/admin/settings/summary').flush({ fieldsToComplete: 2 });
    await verifyAccessibility(page);
  });

  describe('PWA (SPEC 018)', () => {
    it('« Installer » et l’aide iOS n’apparaissent que lorsqu’ils sont utiles', async () => {
      const { fixture, page, http } = await create();
      http.expectOne('/api/admin/settings/summary').flush({ fieldsToComplete: 0 });
      expect(page.textContent).not.toContain('Installer le backoffice');
      expect(page.textContent).not.toContain('Ajouter à l’écran d’accueil');
      const pwa = TestBed.inject(PwaService);
      pwa.installAvailable.set(true);
      pwa.iosInstallHint.set(true);
      fixture.detectChanges();
      expect(page.textContent).toContain('Installer le backoffice');
      expect(page.textContent).toContain('Ajouter à l’écran d’accueil');
      await verifyAccessibility(page);
    });

    async function withBanners() {
      const ctx = await create();
      ctx.http.expectOne('/api/admin/settings/summary').flush({ fieldsToComplete: 0 });
      const pwa = TestBed.inject(PwaService);
      pwa.installAvailable.set(true);
      pwa.iosInstallHint.set(true);
      ctx.fixture.detectChanges();
      return { ...ctx, pwa };
    }

    it('« Aller au contenu » reste le premier arrêt clavier, bannières affichées', async () => {
      const { page } = await withBanners();
      const focusable = page.querySelector('a, button, [tabindex="0"]')!;
      expect(focusable.textContent).toContain('Aller au contenu');
    });

    it('les bannières sont dans la colonne de contenu, en repères nommés et sans région live', async () => {
      const { page } = await withBanners();
      const content = page.querySelector('#content')!;
      const asides = content.querySelectorAll('aside[aria-label]');
      expect(asides.length).toBe(2);
      expect(page.querySelector('[role="status"]')).toBeNull();
    });

    it('après une installation acceptée, le focus va au contenu', async () => {
      const { fixture, page, pwa } = await withBanners();
      vi.spyOn(pwa, 'install').mockImplementation(async () => {
        pwa.installAvailable.set(false);
        return true;
      });
      const button = [...page.querySelectorAll('button')].find((b) =>
        b.textContent?.includes('Installer'),
      )!;
      button.click();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(document.activeElement?.id).toBe('content');
    });

    it('l’aide iOS se ferme avec un bouton nommé de 44 px', async () => {
      const { fixture, page, pwa } = await withBanners();
      const close = page.querySelector(
        'button[aria-label="Fermer l’aide d’installation"]',
      ) as HTMLButtonElement;
      expect(close.className).toContain('min-h-11');
      expect(close.className).toContain('min-w-11');
      const dismiss = vi.spyOn(pwa, 'dismissIosHint');
      close.click();
      fixture.detectChanges();
      expect(dismiss).toHaveBeenCalledOnce();
      expect(document.activeElement?.id).toBe('content');
      expect(page.textContent).not.toContain('Ajouter à l’écran d’accueil');
    });
  });
});
