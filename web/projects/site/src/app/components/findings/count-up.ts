import {
  Directive,
  ElementRef,
  PLATFORM_ID,
  afterNextRender,
  inject,
  input,
  DestroyRef,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

/** Durée du comptage (maquettes : animation de comptage des chiffres du constat). */
export const COUNT_DURATION_MS = 900;

/** Découpe une valeur saisie : entier de tête (≠ 0) et reste (« 14 % » → 14 et « % ») ; `null` si rien à compter. */
export function countable(value: string): { number: number; rest: string } | null {
  const match = /^(\d{1,7})(.*)$/s.exec(value.trim());
  if (!match) {
    return null;
  }
  const number = Number(match[1]);
  return number > 0 ? { number, rest: match[2] } : null;
}

/**
 * Compte de 0 jusqu'à `cjdCountUp` quand l'élément entre à l'écran (R-07). Le HTML rendu par le serveur porte déjà la
 * valeur finale : sans JavaScript, ou si le visiteur a demandé moins d'animations (`prefers-reduced-motion`), rien ne
 * bouge (FR-015). Le nombre affiché pendant l'animation est caché aux lecteurs d'écran (`aria-hidden` sur son
 * conteneur), qui lisent la valeur finale dans un texte voisin réservé (`sr-only`).
 */
@Directive({ selector: '[cjdCountUp]' })
export class CountUp {
  readonly cjdCountUp = input.required<number>();

  constructor() {
    const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const browser = isPlatformBrowser(inject(PLATFORM_ID));
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      if (!browser || typeof IntersectionObserver === 'undefined' || reducedMotion()) {
        return;
      }
      const target = this.cjdCountUp();
      let frame = 0;
      const observer = new IntersectionObserver((entries) => {
        if (!entries.some((e) => e.isIntersecting)) {
          return;
        }
        observer.disconnect();
        const start = performance.now();
        const step = (now: number) => {
          const progress = Math.min(1, (now - start) / COUNT_DURATION_MS);
          const eased = 1 - Math.pow(1 - progress, 3);
          element.textContent = String(Math.round(target * eased));
          if (progress < 1) {
            frame = requestAnimationFrame(step);
          }
        };
        element.textContent = '0';
        frame = requestAnimationFrame(step);
      });
      observer.observe(element);
      destroy.onDestroy(() => {
        observer.disconnect();
        cancelAnimationFrame(frame);
        element.textContent = String(target);
      });
    });
  }
}

function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Effet d'impact (« slam ») d'un chiffre de départ nul ou non numérique (« 0 % ») à son entrée à l'écran : ajoute la
 * classe `cjd-slam`, dont l'animation n'existe que sous `prefers-reduced-motion: no-preference`. Sans JavaScript, rien.
 */
@Directive({ selector: '[cjdSlam]' })
export class Slam {
  constructor() {
    const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const browser = isPlatformBrowser(inject(PLATFORM_ID));
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      if (!browser || typeof IntersectionObserver === 'undefined' || reducedMotion()) {
        return;
      }
      const observer = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          element.classList.add('cjd-slam');
        }
      });
      observer.observe(element);
      destroy.onDestroy(() => observer.disconnect());
    });
  }
}
