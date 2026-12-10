import { TestBed } from '@angular/core/testing';
import { SwUpdate, UnrecoverableStateEvent, VersionEvent } from '@angular/service-worker';
import { Subject } from 'rxjs';
import { PwaService } from './pwa.service';

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1';
const IPAD =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
const ANDROID =
  'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36';

/** SPEC 018 : état d'installation, hors connexion et mise à jour du backoffice. */
describe('PwaService', () => {
  function create(updates: Partial<SwUpdate> | null = null): PwaService {
    TestBed.configureTestingModule({
      providers: updates ? [{ provide: SwUpdate, useValue: updates }] : [],
    });
    return TestBed.inject(PwaService);
  }

  function worker() {
    const versionUpdates = new Subject<VersionEvent>();
    const unrecoverable = new Subject<UnrecoverableStateEvent>();
    const updates = {
      isEnabled: true,
      versionUpdates,
      unrecoverable,
      activateUpdate: vi.fn().mockResolvedValue(true),
      checkForUpdate: vi.fn().mockResolvedValue(false),
    };
    return { versionUpdates, unrecoverable, updates };
  }

  /** jsdom ne définit pas maxTouchPoints : on le pose le temps du test. */
  function touchPoints(value: number) {
    Object.defineProperty(navigator, 'maxTouchPoints', { value, configurable: true });
  }

  function stubReload() {
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });
    return reload;
  }

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
    delete (navigator as { maxTouchPoints?: number }).maxTouchPoints;
  });

  it('passe « hors connexion » quand le réseau tombe, puis revient', () => {
    const pwa = create();
    window.dispatchEvent(new Event('offline'));
    expect(pwa.online()).toBe(false);
    window.dispatchEvent(new Event('online'));
    expect(pwa.online()).toBe(true);
  });

  it('de retour en ligne, cherche une nouvelle version', () => {
    const { updates } = worker();
    create(updates);
    window.dispatchEvent(new Event('online'));
    expect(updates.checkForUpdate).toHaveBeenCalledOnce();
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

    expect(await pwa.install()).toBe(true);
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
    expect(await pwa.install()).toBe(false);
    expect(pwa.installAvailable()).toBe(true);
  });

  it('signale une nouvelle version prête (VERSION_READY) et l’active sur « Recharger »', async () => {
    const { versionUpdates, updates } = worker();
    const pwa = create(updates);

    versionUpdates.next({ type: 'VERSION_DETECTED', version: { hash: 'b' } });
    expect(pwa.updateAvailable()).toBe(false);
    versionUpdates.next({
      type: 'VERSION_READY',
      currentVersion: { hash: 'a' },
      latestVersion: { hash: 'b' },
    });
    expect(pwa.updateAvailable()).toBe(true);

    const reload = stubReload();
    await pwa.reloadForUpdate();
    expect(updates.activateUpdate).toHaveBeenCalledOnce();
    expect(reload).toHaveBeenCalledOnce();
  });

  it('recharge si le worker est dans un état irrécupérable', () => {
    const { unrecoverable, updates } = worker();
    create(updates);
    const reload = stubReload();
    unrecoverable.next({ type: 'UNRECOVERABLE_STATE', reason: 'cache incohérent' });
    expect(reload).toHaveBeenCalledOnce();
  });

  it('ne fait rien sans service worker (mode développement)', async () => {
    const pwa = create();
    await pwa.reloadForUpdate();
    expect(pwa.updateAvailable()).toBe(false);
  });

  it('affiche l’aide iOS sur iPhone hors application installée', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE);
    expect(create().iosInstallHint()).toBe(true);
  });

  it('affiche l’aide iOS sur iPad récent, qui se présente comme un Mac tactile', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPAD);
    touchPoints(5);
    expect(create().iosInstallHint()).toBe(true);
  });

  it('n’affiche pas l’aide iOS sur Android ni sur un Mac sans écran tactile', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(ANDROID);
    expect(create().iosInstallHint()).toBe(false);
    TestBed.resetTestingModule();
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPAD);
    touchPoints(0);
    expect(create().iosInstallHint()).toBe(false);
  });

  it('l’aide iOS fermée ne revient pas sur cet appareil', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE);
    const pwa = create();
    pwa.dismissIosHint();
    expect(pwa.iosInstallHint()).toBe(false);
    TestBed.resetTestingModule();
    expect(create().iosInstallHint()).toBe(false);
  });
});
