import { Injectable, Optional, signal } from '@angular/core';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { filter } from 'rxjs';

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

/** Clé locale : l'aide iOS fermée ne revient pas sur cet appareil (simple confort, pas une donnée métier). */
const IOS_HINT_DISMISSED = 'cjd.iosInstallHintDismissed';

/** Backoffice installable (SPEC 018) : réseau, invitation d'installation, aide iOS et mises à jour du worker. */
@Injectable({ providedIn: 'root' })
export class PwaService {
  readonly online = signal(typeof navigator === 'undefined' ? true : navigator.onLine);
  readonly installAvailable = signal(false);
  readonly updateAvailable = signal(false);
  readonly iosInstallHint = signal(false);
  private installPrompt: InstallPromptEvent | null = null;

  constructor(@Optional() private readonly updates: SwUpdate | null) {
    if (typeof window === 'undefined') return;

    window.addEventListener('online', () => {
      this.online.set(true);
      // De retour en ligne : une version publiée pendant la coupure est détectée sans attendre.
      if (this.updates?.isEnabled) void this.updates.checkForUpdate().catch(() => undefined);
    });
    window.addEventListener('offline', () => this.online.set(false));

    this.iosInstallHint.set(isIos(window.navigator) && !isStandalone(window) && !hintDismissed());

    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      this.installPrompt = event as InstallPromptEvent;
      this.installAvailable.set(true);
    });

    if (this.updates?.isEnabled) {
      this.updates.versionUpdates
        .pipe(filter((event): event is VersionReadyEvent => event.type === 'VERSION_READY'))
        .subscribe(() => this.updateAvailable.set(true));
      // Worker dans un état incohérent : on recharge plutôt que de laisser une coque cassée.
      this.updates.unrecoverable.subscribe(() => window.location.reload());
    }
  }

  /** Ouvre l'invitation du navigateur ; renvoie vrai si l'installation est acceptée. */
  async install(): Promise<boolean> {
    if (!this.installPrompt) return false;
    await this.installPrompt.prompt();
    const choice = await this.installPrompt.userChoice;
    if (choice.outcome !== 'accepted') return false;
    this.installPrompt = null;
    this.installAvailable.set(false);
    return true;
  }

  /** Ferme l'aide iOS et s'en souvient sur cet appareil. */
  dismissIosHint(): void {
    this.iosInstallHint.set(false);
    try {
      localStorage.setItem(IOS_HINT_DISMISSED, '1');
    } catch {
      // Stockage indisponible (navigation privée) : l'aide est fermée pour cette visite seulement.
    }
  }

  async reloadForUpdate(): Promise<void> {
    if (!this.updates?.isEnabled) return;
    await this.updates.activateUpdate();
    window.location.reload();
  }
}

/** iPhone, iPod et iPad, y compris l'iPad récent qui se présente comme un Mac tactile. */
function isIos(nav: Navigator): boolean {
  return (
    /iPad|iPhone|iPod/.test(nav.userAgent) ||
    (/Macintosh/.test(nav.userAgent) && (nav.maxTouchPoints ?? 0) > 1)
  );
}

function isStandalone(win: Window): boolean {
  const matchMedia = (win as Window & { matchMedia?: (query: string) => MediaQueryList })
    .matchMedia;
  return (
    (typeof matchMedia === 'function' &&
      matchMedia.call(win, '(display-mode: standalone)').matches) ||
    Boolean((win.navigator as Navigator & { standalone?: boolean }).standalone)
  );
}

function hintDismissed(): boolean {
  try {
    return localStorage.getItem(IOS_HINT_DISMISSED) === '1';
  } catch {
    return false;
  }
}
