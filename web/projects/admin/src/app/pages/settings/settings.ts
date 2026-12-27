import { BoMobileBar } from '../../layout/bo-mobile-bar';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  Injector,
  OnInit,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Problem } from '../../auth/auth.models';
import { messageError } from '../../auth/errors';
import { HasUnsavedChanges, warnBeforeUnload } from '../../shared/unsaved-changes';
import { UndoToast } from '../../shared/undo-toast';
import { wideScreen } from '../../shared/wide-screen';
import {
  DESKTOP_ORDER_GROUPS,
  LABELS,
  LabelField,
  ORDER_GROUPS,
  TITLES_GROUPS,
  MOBILE_PLACEMENT,
  MOBILE_TITLES,
} from './fields';
import { Warning, AdminGroup, SettingGroup, AdminSetting } from './settings.models';
import { SettingsService } from './settings.service';

const EMAIL = /^\S+@\S+\.\S+$/;

/** Paramètres du site (maquette « BO mobile · Paramètres »), réservé aux administrateurs. */
@Component({
  selector: 'bo-settings',
  imports: [BoMobileBar, ReactiveFormsModule, RouterLink],
  templateUrl: './settings.html',
})
export class Settings implements OnInit, HasUnsavedChanges {
  private readonly service = inject(SettingsService);
  private readonly toast = inject(UndoToast);
  private readonly injector = inject(Injector);

  readonly groups = signal<AdminGroup[]>([]);
  readonly loading = signal(true);
  readonly enCours = signal(false);
  readonly error = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly warnings = signal<Warning[]>([]);
  /** Erreur de validation par clé de paramètre (réponse 422 de l'API). */
  readonly errors = signal<Record<string, string>>({});
  /** Sections repliées (toutes ouvertes au départ). */
  readonly collapsed = signal<ReadonlySet<SettingGroup>>(new Set());
  /**
   * Écran de 1024 px ou plus (`BO-PC-Parametres`) : sections toujours ouvertes en deux colonnes, « Enregistrer »
   * dans l'en-tête. Les classes `lg:` font la mise en page ; ce signal ne sert qu'à ce qui n'est pas du CSS (l'attribut
   * `aria-expanded`, la place du bouton), pour ne jamais annoncer « replié » une section visible.
   */
  protected readonly wide = wideScreen();
  /** Les sections dans l'ordre de la planche du format affiché. */
  protected readonly ordered = computed(() => {
    const wide = this.wide();
    const order = wide ? DESKTOP_ORDER_GROUPS : ORDER_GROUPS;
    const groups = [...this.groups()].sort(
      (a, b) => order.indexOf(a.group) - order.indexOf(b.group),
    );
    if (wide) {
      return groups;
    }
    const all = groups.flatMap((g) => g.settings.map((p) => ({ p, from: g.group })));
    return groups.map((g) => ({
      ...g,
      settings: all
        .filter(({ p, from }) => (MOBILE_PLACEMENT[p.key] ?? from) === g.group)
        .map(({ p }) => p)
        // La planche du téléphone ouvre « Association » par le récépissé, avant le siège.
        .sort(
          (a, b) =>
            Number(b.key === 'registration_receipt') - Number(a.key === 'registration_receipt'),
        ),
    }));
  });

  /** Change à chaque saisie et après chaque enregistrement : relit la comparaison avec le serveur. */
  private readonly revision = signal(0);
  /** Vrai après un enregistrement, jusqu'à la saisie suivante. */
  private readonly saved = signal(false);
  protected readonly dirty = computed(() => {
    this.revision();
    return Object.keys(this.valuesModified()).length > 0;
  });
  /** Pourquoi « Enregistrer » est grisé : une seule raison, écrite à côté (SPEC 011.3, FR-006). */
  protected readonly reason = computed(() => {
    this.revision();
    const modified = this.valuesModified();
    if (Object.keys(modified).length === 0) {
      return this.saved() ? 'Tout est enregistré' : 'Aucune modification';
    }
    return this.groups().some((g) => this.invalidEmail(g)) ? 'E-mail à corriger' : '';
  });

  /** Une adresse saisie dans ce groupe n'en est pas une (SPEC 002.1, US4.3). */
  protected invalidEmail(group: AdminGroup): boolean {
    this.revision();
    const modified = this.valuesModified();
    return group.settings.some(
      (p) => p.type === 'EMAIL' && modified[p.key] && !EMAIL.test(modified[p.key]),
    );
  }

  /** Champ fichier du logo au téléphone ; sur ordinateur, un bouton habillé le remplace. */
  protected inputLogoClass(p: AdminSetting): string {
    const border = this.errorLogo()
      ? 'border-error'
      : p.toComplete
        ? 'border-gold bg-warning-bg'
        : 'border-field bg-white';
    return `w-full min-w-0 min-h-12 rounded-field border px-3 py-2 text-base text-ink ${border}`;
  }

  constructor() {
    warnBeforeUnload(() => this.hasUnsavedChanges());
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.saved.set(false);
      this.revision.update((n) => n + 1);
    });
  }

  /** Téléversement du logo en cours, et son erreur propre (le logo a sa route, hors du bouton « Enregistrer »). */
  readonly uploadLogo = signal(false);
  readonly errorLogo = signal<string | null>(null);

  readonly form = new FormGroup<Record<string, FormControl<string>>>({});
  /** Dernières valeurs connues du serveur : sert à n'envoyer que ce qui a changé. */
  private originals: Record<string, string> = {};

  readonly fieldsToComplete = this.service.fieldsToComplete;
  readonly textBadge = computed(() => {
    const n = this.fieldsToComplete();
    return n === null || n === 0
      ? null
      : n === 1
        ? '1 champ à compléter'
        : `${n} champs à compléter`;
  });

  async ngOnInit(): Promise<void> {
    try {
      const settings = await this.service.read();
      this.display(settings.groups);
    } catch (error) {
      this.error.set(messageError(error));
    } finally {
      this.loading.set(false);
    }
  }

  title(group: SettingGroup): string {
    return (!this.wide() && MOBILE_TITLES[group]) || TITLES_GROUPS[group];
  }

  text(key: string): LabelField {
    const field = LABELS[key] ?? { label: key };
    return this.wide() && field.desktop
      ? { ...field, optional: false, help: field.help, ...field.desktop }
      : field;
  }

  /** Éléments qui décrivent un champ pour les lecteurs d'écran : erreur, aide, repère. */
  describes(p: AdminSetting): string | null {
    const ids: string[] = [];
    if (this.errors()[p.key]) {
      ids.push('error-' + p.key);
    }
    if (this.text(p.key).help) {
      ids.push('help-' + p.key);
    }
    if (this.showPlaceholder(p)) {
      ids.push('placeholder-' + p.key);
    }
    return ids.length > 0 ? ids.join(' ') : null;
  }

  /** Sur ordinateur, l'aide « Vide : … » de la planche dit déjà ce que le site affiche. */
  protected showPlaceholder(p: AdminSetting): boolean {
    return (
      p.toComplete && !!p.placeholder && !(this.wide() && this.text(p.key).help?.startsWith('Vide'))
    );
  }

  check(key: string): FormControl<string> {
    return this.form.controls[key];
  }

  /** Une section a un champ à compléter : la maquette la souligne et affiche « À compléter ». */
  groupAComplete(group: AdminGroup): boolean {
    return group.settings.some((p) => p.toComplete);
  }

  typeInput(p: AdminSetting): string {
    switch (p.type) {
      case 'PHONE':
        return 'phone';
      case 'EMAIL':
        return 'email';
      case 'URL':
        return 'url';
      case 'DATE':
        return 'date';
      default:
        return 'text';
    }
  }

  toggle(group: SettingGroup): void {
    if (this.wide()) {
      return; // desktop : sections toujours ouvertes, rien à replier (aussi pour un lecteur d'écran)
    }
    this.collapsed.update((current) => {
      const next = new Set(current);
      if (!next.delete(group)) {
        next.add(group);
      }
      return next;
    });
  }

  hasUnsavedChanges(): boolean {
    return Object.keys(this.valuesModified()).length > 0;
  }

  /** « Annuler » : les valeurs enregistrées reviennent. */
  cancel(): void {
    if (!this.dirty() || this.enCours()) {
      return;
    }
    this.form.reset(this.originals);
    this.errors.set({});
    this.error.set(null);
    this.message.set(null);
    this.toast.show('Modifications annulées');
    if (!this.wide()) {
      this.focus('settings-submit'); // « Annuler » disparaît au repos
    }
  }

  async save(event: Event): Promise<void> {
    event.preventDefault();
    if (this.reason() === 'E-mail à corriger') {
      this.showEmailErrors();
    }
    if (this.enCours() || this.reason()) {
      return;
    }
    this.error.set(null);
    this.message.set(null);
    this.warnings.set([]);
    this.errors.set({});
    const modified = this.valuesModified();
    this.enCours.set(true);
    try {
      const result = await this.service.save(modified);
      this.groups.update((groups) =>
        groups.map((g) => ({
          ...g,
          settings: g.settings.map((p) => result.settings.find((m) => m.key === p.key) ?? p),
        })),
      );
      for (const p of result.settings) {
        this.originals[p.key] = p.value ?? '';
        this.check(p.key)?.setValue(this.valueDisplayed(p), { emitEvent: false });
      }
      this.saved.set(true);
      this.revision.update((n) => n + 1);
      this.warnings.set(result.warnings);
      this.message.set(
        this.wide() ? 'Paramètres enregistrés et visibles sur le site' : 'Paramètres enregistrés.',
      );
    } catch (error) {
      this.processError(error);
    } finally {
      this.enCours.set(false);
    }
  }

  /** Désigne le champ fautif et y porte le focus (WCAG 3.3.1). */
  private showEmailErrors(): void {
    const modified = this.valuesModified();
    const invalid = this.groups()
      .flatMap((g) => g.settings)
      .filter((p) => p.type === 'EMAIL' && modified[p.key] && !EMAIL.test(modified[p.key]));
    this.errors.set(
      Object.fromEntries(invalid.map((p) => [p.key, 'Saisissez une adresse e-mail valide'])),
    );
    this.unfold(invalid.map((p) => p.key));
    if (invalid[0]) {
      this.focus(`field-${invalid[0].key}`);
    }
  }

  /** Envoie le fichier choisi dès la sélection ; en cas de refus, le logo actuel est conservé. */
  async chooseLogo(event: Event): Promise<void> {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    if (!file || this.uploadLogo()) {
      return;
    }
    this.errorLogo.set(null);
    this.message.set(null);
    this.uploadLogo.set(true);
    try {
      await this.service.uploadLogo(file);
      // Relecture : elle donne le logo à jour et le nouveau nombre de champs à compléter.
      const settings = await this.service.read();
      const logo = settings.groups.flatMap((g) => g.settings).find((p) => p.key === 'logo');
      if (logo) {
        this.groups.update((groups) =>
          groups.map((g) => ({
            ...g,
            settings: g.settings.map((p) => (p.key === 'logo' ? logo : p)),
          })),
        );
      }
      this.message.set('Logo remplacé.');
    } catch (error) {
      this.errorLogo.set(this.messageLogo(error));
      this.focus('field-logo');
    } finally {
      field.value = ''; // permet de rechoisir le même fichier après une erreur
      this.uploadLogo.set(false);
    }
  }

  /** Adresse du logo actuel pour l'aperçu (servi sous `/media`, comme sur le site). */
  urlLogo(p: AdminSetting): string | null {
    return p.value ? `/media/${p.value}` : null;
  }

  private messageLogo(error: unknown): string {
    if (error instanceof HttpErrorResponse && (error.status === 413 || error.status === 422)) {
      const problem = error.error as Problem | null;
      return problem?.detail ?? 'Ce fichier n’est pas un logo valide.';
    }
    return messageError(error);
  }

  private display(groups: AdminGroup[]): void {
    const ordered = [...groups].sort(
      (a, b) => ORDER_GROUPS.indexOf(a.group) - ORDER_GROUPS.indexOf(b.group),
    );
    this.groups.set(ordered);
    this.originals = {};
    for (const group of ordered) {
      for (const p of group.settings) {
        if (p.type === 'IMAGE') {
          continue;
        }
        this.originals[p.key] = p.value ?? '';
        const check = new FormControl(this.valueDisplayed(p), { nonNullable: true });
        // L'erreur d'un champ disparaît dès qu'on le corrige (sinon aria-invalid resterait jusqu'au prochain envoi).
        check.valueChanges.subscribe(() => {
          if (this.errors()[p.key]) {
            this.errors.update(({ [p.key]: _removed, ...remains }) => remains);
          }
        });
        this.form.addControl(p.key, check);
      }
    }
    this.revision.update((n) => n + 1);
  }

  /** Un repère `[…]` enregistré est montré tel quel : l'administrateur voit ce qui reste à remplacer. */
  private valueDisplayed(p: AdminSetting): string {
    return p.value ?? '';
  }

  private valuesModified(): Record<string, string> {
    const modified: Record<string, string> = {};
    for (const [key, check] of Object.entries(this.form.controls)) {
      const input = check.value.trim();
      if (input !== this.originals[key].trim()) {
        modified[key] = input;
      }
    }
    return modified;
  }

  private processError(error: unknown): void {
    if (error instanceof HttpErrorResponse && error.status === 422) {
      const problem = error.error as Problem | null;
      const byKey: Record<string, string> = {};
      for (const e of problem?.errors ?? []) {
        byKey[e.field] ??= e.message;
      }
      this.errors.set(byKey);
      this.error.set('Rien n’a été enregistré : corrigez les champs signalés.');
      const first = this.groups()
        .flatMap((g) => g.settings)
        .find((p) => byKey[p.key]);
      this.unfold(Object.keys(byKey));
      if (first) {
        this.focus('field-' + first.key); // le premier champ en erreur, dans l'ordre de l'écran
      }
      return;
    }
    this.error.set(messageError(error));
  }

  /** Une section repliée ne contient pas ses champs dans la page : on la déplie avant de chercher le focus. */
  private unfold(keys: string[]): void {
    const groups = this.ordered()
      .filter((g) => g.settings.some((p) => keys.includes(p.key)))
      .map((g) => g.group);
    this.collapsed.update((current) => new Set([...current].filter((g) => !groups.includes(g))));
  }

  private focus(id: string): void {
    afterNextRender(() => document.getElementById(id)?.focus(), { injector: this.injector });
  }
}
