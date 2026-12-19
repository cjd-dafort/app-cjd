import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { Language, otherLanguage } from '../../language';

/**
 * Sélecteur de langue (FR-001, FR-008). Un simple lien vers l'autre langue : il fonctionne sans JavaScript (il mène alors
 * au haut de l'autre page, le serveur ne connaissant pas l'ancre). Avec JavaScript, l'ancre courante est ajoutée au lien
 * (`/ar#actions`), y compris à chaque changement d'ancre. La langue courante est indiquée, l'autre est un lien.
 */
@Component({
  selector: 'cjd-language-switch',
  imports: [TranslocoDirective],
  template: `
    <div
      *transloco="let t"
      class="flex items-center gap-2 text-sm"
      role="group"
      [attr.aria-label]="t('nav.languageLabel')"
    >
      <span
        aria-current="true"
        class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg bg-white/15 px-3 font-bold text-white"
        >{{ t('nav.languageCurrent') }}</span
      >
      <a
        [href]="href()"
        [attr.hreflang]="other()"
        [attr.lang]="other()"
        class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-white/60 px-3 font-bold text-white"
        >{{ t('nav.languageOther') }}</a
      >
    </div>
  `,
})
export class LanguageSwitch {
  readonly lang = input.required<Language>();
  /** Chemin de la page courante sous la langue (`/actualites/<slug>`) ; vide pour l'accueil. */
  readonly path = input('');
  protected readonly other = computed(() => otherLanguage(this.lang()));
  private readonly hash = signal('');
  /** `?preview=<jeton>` conservé : changer de langue ne quitte pas l'aperçu (SPEC 004.1). */
  private readonly search = signal('');
  protected readonly href = computed(
    () => `/${this.other()}${this.path()}${this.search()}${this.hash()}`,
  );

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const read = () => {
        this.hash.set(window.location.hash);
        const token = new URLSearchParams(window.location.search).get('preview');
        this.search.set(token ? `?preview=${encodeURIComponent(token)}` : '');
      };
      read();
      window.addEventListener('hashchange', read);
      destroyRef.onDestroy(() => window.removeEventListener('hashchange', read));
    });
  }
}
