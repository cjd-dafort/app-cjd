import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FormGroup, FormControl, ReactiveFormsModule } from '@angular/forms';
import { FieldHero, LIMITS, LanguageHero } from './hero.models';

export type HeroForm = FormGroup<
  Record<FieldHero, FormGroup<Record<LanguageHero, FormControl<string>>>>
>;

const LABELS: Record<LanguageHero, Record<FieldHero | 'alt', string>> = {
  fr: {
    title: 'Titre',
    highlightedWord: 'Mot mis en valeur, en or',
    alt: 'Description de l’image',
    intro: 'Texte d’introduction',
    button1: 'Bouton principal',
    button2: 'Bouton secondaire',
  },
  ar: {
    title: 'العنوان',
    highlightedWord: 'الكلمة المميّزة',
    alt: 'وصف الصورة',
    intro: 'النص التمهيدي',
    button1: 'الزر الرئيسي',
    button2: 'الزر الثانوي',
  },
};

/** Ordre de la planche ; `wide` : le champ prend les deux colonnes. */
const FIELDS: readonly { field: FieldHero | 'alt'; rows: number; wide: boolean }[] = [
  { field: 'title', rows: 2, wide: true },
  { field: 'highlightedWord', rows: 1, wide: false },
  { field: 'alt', rows: 1, wide: false },
  { field: 'intro', rows: 4, wide: true },
  { field: 'button1', rows: 1, wide: false },
  { field: 'button2', rows: 1, wide: false },
];

/**
 * « Page d'accueil » sur ordinateur (SPEC 032, planche `BO-PC-Page`) : en-tête d'actions, saisie dans une langue à la
 * fois à gauche, aperçu en direct à droite (projeté par l'écran parent, avec le sélecteur de photo).
 */
@Component({
  selector: 'bo-home-page-desktop',
  imports: [ReactiveFormsModule],
  templateUrl: './home-page-desktop.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-h-0 flex-col gap-3' },
})
export class HomePageDesktop {
  readonly form = input.required<HeroForm>();
  readonly language = input.required<LanguageHero>();
  readonly errors = input.required<Record<string, string>>();
  /** « Publié » ou « Brouillon ». */
  readonly status = input<string | null>(null);
  readonly updatedAt = input<string | null>(null);
  readonly dirty = input(false);
  readonly blocked = input<string | null>(null);
  readonly busy = input(false);
  readonly missingWord = input(false);
  readonly introTooLong = input(false);
  /** Longueur de l'introduction dans la langue affichée. */
  readonly introLength = input(0);
  /** Description de la photo dans la langue affichée ; `null` tant qu'aucune photo n'est choisie. */
  readonly alt = input<string | null>(null);
  readonly complete = input<Record<LanguageHero, boolean>>({ fr: false, ar: false });

  readonly languageChange = output<LanguageHero>();
  readonly altChange = output<string>();
  readonly previewed = output<void>();
  readonly cancelled = output<void>();
  readonly saved = output<void>();
  readonly published = output<void>();

  protected readonly fields = FIELDS;
  protected readonly limit = LIMITS.intro;
  protected readonly labels = computed(() => LABELS[this.language()]);
  protected readonly languages = [
    { value: 'fr' as const, label: 'Français', complete: 'FR complet' },
    { value: 'ar' as const, label: 'العربية', complete: 'AR complet' },
  ];

  private readonly dates = new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    timeZone: 'Africa/Nouakchott',
  });
  protected readonly modified = computed(() => {
    const at = this.updatedAt();
    return at ? ` · modifiée le ${this.dates.format(new Date(at))}` : '';
  });

  protected control(field: FieldHero): FormControl<string> {
    return this.form().controls[field].controls[this.language()];
  }

  protected errorOf(field: FieldHero): string | null {
    return this.errors()[`${field}.${this.language()}`] ?? null;
  }
}
