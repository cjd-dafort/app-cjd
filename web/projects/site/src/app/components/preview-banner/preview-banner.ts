import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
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
      id="banner-preview"
      class="bg-warning fixed inset-x-0 top-0 z-50 flex min-h-[52px] text-white items-center justify-between gap-2.5 px-3 text-sm font-bold lg:px-8 lg:text-[15px]"
    >
      @if (message(); as text) {
        <span role="status" class="font-normal leading-tight">{{ t(text) }}</span>
      } @else {
        <span role="status" class="inline-flex items-center gap-2 font-semibold">
          <svg
            aria-hidden="true"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
          {{ t('hero.preview') }}
        </span>
      }
      <span class="ms-auto flex items-center gap-2">
        <button
          type="button"
          id="button-preview-back"
          class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border-[1.5px] border-white/60 px-3 font-medium focus-visible:outline-white"
          (click)="back()"
        >
          {{ t('preview.back') }}
        </button>
        <button
          type="button"
          id="button-preview-publish"
          class="hidden min-h-11 min-w-11 items-center justify-center rounded-xl bg-gold px-3 font-bold text-navy focus-visible:outline-white lg:inline-flex"
          [disabled]="busy()"
          (click)="publish()"
        >
          {{ t('preview.publish') }}
        </button>
      </span>
    </div>
  `,
})
export class PreviewBanner {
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
    } catch (error) {
      const status = error instanceof HttpErrorResponse ? error.status : 0;
      this.message.set(status === 401 || status === 403 ? 'preview.reconnect' : 'preview.error');
    } finally {
      this.busy.set(false);
    }
  }
}
