import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { CountedField } from 'ui';
import { messageError } from '../../auth/errors';
import { conflictMessage, conflictOf, errorsFields } from '../../shared/api-errors';
import { Audience } from './board.models';
import { BoardService } from './board.service';

/** Titre et texte, FR et AR, d'un des quatre publics « Devenir partenaire » (administrateurs). */
@Component({
  selector: 'bo-audience-form',
  imports: [ReactiveFormsModule, CountedField],
  template: `
    <form class="flex flex-col gap-4" [formGroup]="form" (ngSubmit)="save()" novalidate>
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
      @if (conflicted()) {
        <button
          id="reload-conflict"
          type="button"
          class="min-h-12 rounded-field border border-navy bg-white px-4 text-base font-semibold text-navy"
          (click)="reload.emit()"
        >
          Recharger
        </button>
      }
      <div class="flex gap-2.5">
        <button
          id="audience-cancel"
          type="button"
          class="min-h-13 flex-1 rounded-xl border-[1.5px] border-line bg-white px-4 text-[15px] font-medium text-navy"
          (click)="cancelled.emit()"
        >
          Annuler
        </button>
        <button
          id="audience-save"
          type="submit"
          class="min-h-13 flex-2 rounded-xl bg-navy px-4 text-[15px] font-semibold text-white"
          [disabled]="busy()"
        >
          Enregistrer
        </button>
      </div>
    </form>
  `,
})
export class AudienceForm implements OnInit {
  private readonly service = inject(BoardService);

  readonly audience = input.required<Audience>();
  readonly saved = output<void>();
  /** Demande de rechargement après un conflit de version. */
  readonly reload = output<void>();
  readonly cancelled = output<void>();
  protected readonly conflicted = signal(false);

  protected readonly form = new FormGroup({
    titleFr: new FormControl('', { nonNullable: true }),
    titleAr: new FormControl('', { nonNullable: true }),
    textFr: new FormControl('', { nonNullable: true }),
    textAr: new FormControl('', { nonNullable: true }),
  });
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly fields = signal<Record<string, string>>({});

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
    this.conflicted.set(false);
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
        this.conflicted.set(true);
        this.error.set(
          `${conflictMessage(conflict, 'Ce texte')} Rechargez pour voir la dernière version.`,
        );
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
