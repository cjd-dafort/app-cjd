import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { CountedField } from 'ui';
import { messageError } from '../../auth/errors';
import { conflictOf, errorsFields } from '../../shared/api-errors';
import { AUDIENCE_LABELS, Audience } from './board.models';
import { BoardService } from './board.service';

/** Titre et texte, FR et AR, d'un des quatre publics « Devenir partenaire » (administrateurs). */
@Component({
  selector: 'bo-audience-form',
  imports: [ReactiveFormsModule, CountedField],
  template: `
    <form class="flex flex-col gap-4" [formGroup]="form" (ngSubmit)="save()" novalidate>
      <p class="text-gray">{{ label() }}</p>
      <ui-counted-field
        identifier="audience-title-fr"
        label="Titre (français)"
        [check]="form.controls.titleFr"
        [limit]="80"
        [error]="errorOf('title.fr')"
      />
      <ui-counted-field
        identifier="audience-title-ar"
        label="العنوان (arabe)"
        [check]="form.controls.titleAr"
        [limit]="80"
        [arabic]="true"
        [error]="errorOf('title.ar')"
      />
      <ui-counted-field
        identifier="audience-text-fr"
        label="Texte (français)"
        [check]="form.controls.textFr"
        [limit]="300"
        [multiline]="true"
        [rows]="4"
        [error]="errorOf('text.fr')"
      />
      <ui-counted-field
        identifier="audience-text-ar"
        label="النص (arabe)"
        [check]="form.controls.textAr"
        [limit]="300"
        [multiline]="true"
        [rows]="4"
        [arabic]="true"
        [error]="errorOf('text.ar')"
      />
      <div role="alert" class="empty:hidden">
        @if (error(); as text) {
          <p class="rounded-field bg-warning-bg p-3 text-sm text-error">{{ text }}</p>
        }
      </div>
      <button
        id="audience-save"
        type="submit"
        class="min-h-12 rounded-field bg-navy px-4 text-base font-bold text-white"
        [disabled]="busy()"
      >
        Enregistrer
      </button>
    </form>
  `,
})
export class AudienceForm implements OnInit {
  private readonly service = inject(BoardService);

  readonly audience = input.required<Audience>();
  readonly saved = output<void>();

  protected readonly form = new FormGroup({
    titleFr: new FormControl('', { nonNullable: true }),
    titleAr: new FormControl('', { nonNullable: true }),
    textFr: new FormControl('', { nonNullable: true }),
    textAr: new FormControl('', { nonNullable: true }),
  });
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly fields = signal<Record<string, string>>({});

  protected label(): string {
    return AUDIENCE_LABELS[this.audience().key];
  }

  ngOnInit(): void {
    const a = this.audience();
    this.form.setValue({
      titleFr: a.title.fr ?? '',
      titleAr: a.title.ar ?? '',
      textFr: a.text.fr ?? '',
      textAr: a.text.ar ?? '',
    });
  }

  protected errorOf(field: string): string | null {
    return this.fields()[field] ?? null;
  }

  protected async save(): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    this.fields.set({});
    const v = this.form.getRawValue();
    const a = this.audience();
    try {
      await this.service.saveAudience(a.key, {
        version: a.version,
        title: { fr: v.titleFr, ar: v.titleAr },
        text: { fr: v.textFr, ar: v.textAr },
      });
      this.service.changes.update((n) => n + 1);
      this.saved.emit();
    } catch (e) {
      const conflict = conflictOf(e, 'Un autre utilisateur a modifié ce texte.');
      const fields = errorsFields(e);
      if (conflict) {
        const who = conflict.updatedBy ? ` par ${conflict.updatedBy}` : '';
        this.error.set(`Ce texte a été modifié${who}. Fermez cette fenêtre et rechargez.`);
      } else if (Object.keys(fields).length > 0) {
        this.fields.set(fields);
        this.error.set('Certains champs sont invalides ; rien n’a été enregistré.');
      } else {
        this.error.set(messageError(e));
      }
    } finally {
      this.busy.set(false);
    }
  }
}
