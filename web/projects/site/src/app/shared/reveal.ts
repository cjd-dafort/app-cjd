import { afterNextRender, Directive, ElementRef, inject, OnDestroy } from '@angular/core';

/**
 * Apparition au défilement (SPEC 008, FR-004, R-10). Le HTML du serveur contient déjà l'état final : sans JavaScript,
 * sans `IntersectionObserver` ou avec `prefers-reduced-motion: reduce`, rien n'est caché ni animé. Dans le navigateur,
 * seul un élément situé sous la ligne de flottaison est masqué (`cjd-pending`) puis révélé quand il entre dans la fenêtre.
 * Les styles sont dans `styles.css` (CSS seul, pas de bibliothèque d'animation).
 */
@Directive({ selector: '[cjdReveal]' })
export class Reveal implements OnDestroy {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private observer: IntersectionObserver | undefined;

  constructor() {
    afterNextRender(() => {
      if (
        typeof IntersectionObserver === 'undefined' ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        return;
      }
      if (this.element.getBoundingClientRect().top <= window.innerHeight) {
        return; // déjà visible : pas de scintillement
      }
      this.element.classList.add('cjd-pending');
      this.observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            this.element.classList.remove('cjd-pending');
            this.element.classList.add('cjd-in');
            this.observer?.disconnect();
          }
        },
        { threshold: 0.1 },
      );
      this.observer.observe(this.element);
    });
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }
}
