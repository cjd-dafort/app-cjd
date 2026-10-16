import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { CountedField, Media, MediaPicker, MediaService } from 'ui';
import { messageError } from '../../auth/errors';
import { conflictMessage, conflictOf, errorsFields } from '../../shared/api-errors';
import { Partner } from './board.models';
import { BoardService } from './board.service';

const LIMITS = { name: 80, link: 300 };

/** Formulaire d'un partenaire : nom, logo, lien facultatif, visible. Publié immédiatement (FR-002). */
@Component({
  selector: 'bo-partner-form',
  imports: [ReactiveFormsModule, CountedField, MediaPicker],
  template: `
    <form class="flex flex-col gap-4" [formGroup]="form" (ngSubmit)="save()" novalidate>
      <ui-counted-field
        identifier="partner-name"
        label="Nom du partenaire"
        [check]="form.controls.name"
        [limit]="limits.name"
        [error]="errorOf('name')"
      />
      <ui-media-picker
        slot="PARTNER_LOGO"
        label="Logo"
        idBase="partner-logo"
        [media]="media()"
        (mediaChange)="media.set($event)"
      />
      <p class="text-sm text-gray">Logo PNG ou SVG sur fond transparent, carré de préférence.</p>
      @if (errorOf('logoId'); as e) {
        <p role="alert" class="text-sm text-error">{{ e }}</p>
      }
      <ui-counted-field
        identifier="partner-link"
        label="Lien du site du partenaire (facultatif)"
        [check]="form.controls.link"
        [limit]="limits.link"
        [error]="errorOf('link')"
        help="Adresse complète commençant par https:// ; sans lien, le logo n’est pas cliquable."
      />
      <label class="flex min-h-11 items-center gap-3 text-base text-ink">
        <input id="partner-visible" type="checkbox" class="size-5" formControlName="visible" />
        Afficher sur le site
      </label>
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
      <div class="flex flex-col gap-2">
        <button
          id="partner-save"
          type="submit"
          class="min-h-12 rounded-field bg-navy px-4 text-base font-bold text-white"
          [disabled]="busy()"
        >
          {{ partner() ? 'Enregistrer' : 'Ajouter le partenaire' }}
        </button>
        @if (partner(); as p) {
          @if (canDelete()) {
            <button
              id="partner-delete"
              type="button"
              class="min-h-12 rounded-field border border-error bg-white px-4 text-base font-semibold text-error"
              [disabled]="busy()"
              (click)="deletionAsked.emit(p)"
            >
              Supprimer définitivement
            </button>
          }
        }
      </div>
    </form>
  `,
})
export class PartnerForm implements OnInit {
  private readonly service = inject(BoardService);
  private readonly mediaService = inject(MediaService);

  readonly partner = input<Partner | null>(null);
  readonly canDelete = input(false);
  readonly saved = output<void>();
  /** Demande de rechargement après un conflit de version. */
  readonly reload = output<void>();
  protected readonly conflicted = signal(false);
  readonly deletionAsked = output<Partner>();

  protected readonly limits = LIMITS;
  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true }),
    link: new FormControl('', { nonNullable: true }),
    visible: new FormControl(true, { nonNullable: true }),
  });
  protected readonly media = signal<Media | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly fields = signal<Record<string, string>>({});

  ngOnInit(): void {
    const p = this.partner();
    if (p) {
      this.form.setValue({ name: p.name, link: p.link ?? '', visible: p.visible });
      void this.mediaService
        .read(p.logoId)
        .then((media) => this.media.set(media))
        .catch(() => this.media.set(null));
    }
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
    const input = {
      name: v.name,
      logoId: this.media()?.id ?? null,
      link: v.link,
      visible: v.visible,
    };
    try {
      const p = this.partner();
      if (p) {
        await this.service.savePartner(p.id, { ...input, version: p.version });
      } else {
        await this.service.createPartner(input);
      }
      this.service.changes.update((n) => n + 1);
      this.saved.emit();
    } catch (e) {
      const conflict = conflictOf(e, 'Un autre utilisateur a modifié ce partenaire.');
      const fields = errorsFields(e);
      if (conflict) {
        this.conflicted.set(true);
        this.error.set(
          `${conflictMessage(conflict, 'Ce partenaire')} Rechargez pour voir la dernière version.`,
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
