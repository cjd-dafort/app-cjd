import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type PasswordStrengthLevel = 0 | 1 | 2 | 3 | 4;

const LABELS = ['', 'faible', 'moyen', 'bon', 'solide'] as const;

/**
 * Solidité d'un mot de passe, de 0 (rien saisi) à 4, calculée localement : longueur (10 puis 14 caractères) et
 * diversité (2 puis 3 classes parmi minuscules, majuscules, chiffres, autres). Informatif seulement : ne bloque jamais.
 */
export function passwordStrength(password: string): PasswordStrengthLevel {
  if (!password) {
    return 0;
  }
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z\d]/].filter((rule) =>
    rule.test(password),
  ).length;
  const points = [password.length >= 10, password.length >= 14, classes >= 2, classes >= 3].filter(
    Boolean,
  ).length;
  return Math.max(1, points) as PasswordStrengthLevel;
}

/**
 * Indicateur de solidité du mot de passe (BO-Mobile-MotDePasse : « 12 caractères · solide »). Le niveau est dit en
 * toutes lettres dans une région `role="status"` toujours présente ; la barre colorée est décorative.
 */
@Component({
  selector: 'ui-password-strength',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div aria-hidden="true" class="mb-1.5 flex gap-1">
      @for (segment of segments; track segment) {
        <span
          class="h-1.5 flex-1 rounded-full"
          [class]="segment <= level() ? color() : 'bg-line'"
        ></span>
      }
    </div>
    <p id="strength-text" class="text-sm text-gray">{{ text() }}</p>
    <!-- Annonce seulement le changement de niveau (pas chaque frappe) : le contenu ne change qu'avec le niveau. -->
    <span role="status" class="sr-only">{{ levelLabel() }}</span>
  `,
})
export class UiPasswordStrength {
  readonly password = input.required<string>();

  protected readonly segments = [1, 2, 3, 4];
  protected readonly level = computed(() => passwordStrength(this.password()));
  protected readonly color = computed(() => {
    const level = this.level();
    return level <= 1 ? 'bg-error' : level === 2 ? 'bg-warning-dot' : 'bg-success';
  });
  protected readonly levelLabel = computed(() => {
    const level = this.level();
    return level === 0 ? '' : `Solidité : ${LABELS[level]}`;
  });
  protected readonly text = computed(() => {
    const length = this.password().length;
    return length === 0
      ? ''
      : `${length} ${length > 1 ? 'caractères' : 'caractère'} · ${LABELS[this.level()]}`;
  });
}
