import { Injectable, Optional, signal } from '@angular/core';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { filter } from 'rxjs';

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

@Injectable({ providedIn: 'root' })
export class PwaService {
  readonly online = signal(typeof navigator === 'undefined' ? true : navigator.onLine);
  readonly installAvailable = signal(false);
  readonly updateAvailable = signal(false);
  readonly iosInstallHint = signal(false);
  private installPrompt: InstallPromptEvent | null = null;

  constructor(@Optional() private readonly updates: SwUpdate | null) {
    if (typeof window === 'undefined') return;

    window.addEventListener('online', () => this.online.set(true));
    window.addEventListener('offline', () => this.online.set(false));

    const userAgent = window.navigator.userAgent;
    const ios = /iPad|iPhone|iPod/.test(userAgent);
    const matchMedia = (window as Window & { matchMedia?: (query: string) => MediaQueryList }).matchMedia;
    const standalone = (typeof matchMedia === 'function'
      && matchMedia.call(window, '(display-mode: standalone)').matches)
      || ('standalone' in window.navigator
        && Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone));
    this.iosInstallHint.set(ios && !standalone);

    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      this.installPrompt = event as InstallPromptEvent;
      this.installAvailable.set(true);
    });

    if (this.updates?.isEnabled) {
      this.updates.versionUpdates
        .pipe(filter((event): event is VersionReadyEvent => event.type === 'VERSION_READY'))
        .subscribe(() => this.updateAvailable.set(true));
    }
  }

  async install(): Promise<void> {
    if (!this.installPrompt) return;
    await this.installPrompt.prompt();
    const choice = await this.installPrompt.userChoice;
    if (choice.outcome === 'accepted') this.installAvailable.set(false);
  }

  async reloadForUpdate(): Promise<void> {
    if (!this.updates?.isEnabled) return;
    await this.updates.activateUpdate();
    window.location.reload();
  }
}