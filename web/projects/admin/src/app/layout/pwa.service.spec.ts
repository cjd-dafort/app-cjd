import { TestBed } from '@angular/core/testing';
import { SwUpdate, VersionEvent } from '@angular/service-worker';
import { Subject } from 'rxjs';
import { PwaService } from './pwa.service';

/** SPEC 018 : état d'installation, hors connexion et mise à jour du backoffice. */
describe('PwaService', () => {
  function create(updates: Partial<SwUpdate> | null = null): PwaService {
    TestBed.configureTestingModule({
      providers: updates ? [{ provide: SwUpdate, useValue: updates }] : [],
    });
    return TestBed.inject(PwaService);
  }

  afterEach(() => vi.restoreAllMocks());

  it('passe « hors connexion » quand le réseau tombe, puis revient', () => {
    const pwa = create();
    window.dispatchEvent(new Event('offline'));
    expect(pwa.online()).toBe(false);
    window.dispatchEvent(new Event('online'));
    expect(pwa.online()).toBe(true);
  });

  it('retient l’invitation d’installation et la propose une seule fois', async () => {
    const pwa = create();
    expect(pwa.installAvailable()).toBe(false);

    const prompt = vi.fn().mockResolvedValue(undefined);
    const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt,
      userChoice: Promise.resolve({ outcome: 'accepted', platform: 'web' }),
    });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(pwa.installAvailable()).toBe(true);

    await pwa.install();
    expect(prompt).toHaveBeenCalledOnce();
    expect(pwa.installAvailable()).toBe(false);
  });

  it('garde « Installer » si la personne refuse', async () => {
    const pwa = create();
    window.dispatchEvent(
      Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
        prompt: vi.fn().mockResolvedValue(undefined),
        userChoice: Promise.resolve({ outcome: 'dismissed', platform: 'web' }),
      }),
    );
    await pwa.install();
    expect(pwa.installAvailable()).toBe(true);
  });

  it('signale une nouvelle version prête (VERSION_READY) et l’active sur « Recharger »', async () => {
    const versionUpdates = new Subject<VersionEvent>();
    const activateUpdate = vi.fn().mockResolvedValue(true);
    const pwa = create({ isEnabled: true, versionUpdates, activateUpdate });

    versionUpdates.next({ type: 'VERSION_DETECTED', version: { hash: 'b' } });
    expect(pwa.updateAvailable()).toBe(false);
    versionUpdates.next({
      type: 'VERSION_READY',
      currentVersion: { hash: 'a' },
      latestVersion: { hash: 'b' },
    });
    expect(pwa.updateAvailable()).toBe(true);

    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });
    await pwa.reloadForUpdate();
    vi.unstubAllGlobals();
    expect(activateUpdate).toHaveBeenCalledOnce();
    expect(reload).toHaveBeenCalledOnce();
  });

  it('ne fait rien sans service worker (mode développement)', async () => {
    const pwa = create();
    await pwa.reloadForUpdate();
    expect(pwa.updateAvailable()).toBe(false);
  });

  it('affiche l’aide iOS sur iPhone hors application installée', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
    );
    expect(create().iosInstallHint()).toBe(true);
  });

  it('n’affiche pas l’aide iOS sur Android', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36',
    );
    expect(create().iosInstallHint()).toBe(false);
  });
});
