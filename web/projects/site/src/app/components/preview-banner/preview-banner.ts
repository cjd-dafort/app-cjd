import { HttpClient } from '@angular/common/http';
import { Component, inject, input, signal } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';

/**
 * Bandeau « Aperçu — non publié » (SPEC 004.1). Fixe en haut pendant le défilement. « Retour » ferme l'onglet d'aperçu
 * (ouvert par le backoffice) ou revient en arrière. « Publier » n'est proposé que sur ordinateur (≥ 1024 px) : il
 * appelle la publication existante de l'accroche (SPEC 004) avec la session du backoffice ; sans session, il invite à
 * se reconnecter.
 */
@Component({
  selector: 'cjd-preview-banner',
  imports: [TranslocoDirective],
  template: `
    <div
      *transloco="let t"
      role="status"
      id="banner-preview"
      class="bg-gold text-navy sticky top-0 z-50 flex h-14 items-center justify-center gap-3 overflow-hidden px-3 text-xs font-bold sm:text-sm"
    >
      @if (message(); as text) {
        <span role="alert" class="truncate font-normal">{{ t(text) }}</span>
      } @else {
        <span class="truncate">{{ t('hero.preview') }}</span>
        @if (unchanged()) {
          <span class="hidden font-normal sm:inline">{{ t('preview.noChanges') }}</span>
        }
      }
      <button
        type="button"
        id="button-preview-back"
        class="border-navy inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border px-3 font-bold"
        (click)="back()"
      >
        {{ t('preview.back') }}
      </button>
      <button
        type="button"
        id="button-preview-publish"
        class="bg-navy hidden min-h-11 min-w-11 items-center justify-center rounded-lg px-3 font-bold text-white lg:inline-flex"
        [disabled]="busy()"
        (click)="publish()"
      >
        {{ t('preview.publish') }}
      </button>
    </div>
  `,
})
export class PreviewBanner {
  readonly unchanged = input(false);
  private readonly http = inject(HttpClient);
  protected readonly busy = signal(false);
  protected readonly message = signal<string | null>(null);

  protected back(): void {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      window.close();
    }
  }

  protected async publish(): Promise<void> {
    this.busy.set(true);
    this.message.set(null);
    try {
      const current = await firstValueFrom(
        this.http.get<{ version: number }>('/api/admin/hero', { withCredentials: true }),
      );
      await firstValueFrom(
        this.http.post(
          '/api/admin/hero/publish',
          { version: current.version },
          { withCredentials: true },
        ),
      );
      this.message.set('preview.published');
    } catch {
      this.message.set('preview.reconnect');
    } finally {
      this.busy.set(false);
    }
  }
}
