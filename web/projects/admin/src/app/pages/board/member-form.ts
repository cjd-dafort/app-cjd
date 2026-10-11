import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { CountedField, Media, MediaPicker, MediaService } from 'ui';
import { messageError } from '../../auth/errors';
import { conflictMessage, conflictOf, errorsFields } from '../../shared/api-errors';
import { BoardMember } from './board.models';
import { BoardService } from './board.service';

const LIMITS = { name: 80, role: 80 };

/**
 * Formulaire d'un membre du bureau (ajout ou modification) : nom unique non traduit, fonction FR et AR, portrait 1:1.
 * Publié immédiatement (FR-002) : pas de brouillon. Archiver et supprimer (administrateurs) sont proposés ici.
 */
@Component({
  selector: 'bo-member-form',
  imports: [ReactiveFormsModule, CountedField, MediaPicker],
  template: `
    <form class="flex flex-col gap-4" [formGroup]="form" (ngSubmit)="save()" novalidate>
      <ui-counted-field
        identifier="member-name"
        label="Nom"
        [check]="form.controls.name"
        [limit]="limits.name"
        [error]="errorOf('name')"
        help="Un seul nom, identique en français et en arabe."
      />
      <ui-counted-field
        identifier="member-role-fr"
        label="Fonction (français)"
        [check]="form.controls.roleFr"
        [limit]="limits.role"
        [error]="errorOf('role.fr')"
      />
      <ui-counted-field
        identifier="member-role-ar"
        label="الوظيفة (arabe, facultatif)"
        [check]="form.controls.roleAr"
        [limit]="limits.role"
        [arabic]="true"
        [attention]="arMissing()"
        [error]="errorOf('role.ar')"
        [help]="
          arMissing() ? 'À renseigner : sur le site arabe, la fonction ne sera pas affichée.' : null
        "
      />
      <ui-media-picker
        slot="PORTRAIT"
        label="Portrait (facultatif)"
        idBase="member-portrait"
        [media]="media()"
        (mediaChange)="media.set($event)"
      />
      @if (errorOf('portraitId'); as e) {
        <p role="alert" class="text-sm text-error">{{ e }}</p>
      }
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
          id="member-save"
          type="submit"
          class="min-h-12 rounded-field bg-navy px-4 text-base font-bold text-white"
          [disabled]="busy()"
        >
          {{ member() ? 'Enregistrer' : 'Ajouter le membre' }}
        </button>
        @if (member(); as m) {
          <button
            id="member-status"
            type="button"
            class="min-h-12 rounded-field border border-navy bg-white px-4 text-base font-semibold text-navy"
            [disabled]="busy()"
            (click)="changeStatus()"
          >
            {{ m.status === 'ACTIVE' ? 'Passer en « Ancien »' : 'Remettre « Actif »' }}
          </button>
          @if (canDelete()) {
            <button
              id="member-delete"
              type="button"
              class="min-h-12 rounded-field border border-error bg-white px-4 text-base font-semibold text-error"
              [disabled]="busy()"
              (click)="deletionAsked.emit(m)"
            >
              Supprimer définitivement
            </button>
          }
        }
      </div>
    </form>
  `,
})
export class MemberForm implements OnInit {
  private readonly service = inject(BoardService);
  private readonly mediaService = inject(MediaService);

  readonly member = input<BoardMember | null>(null);
  readonly canDelete = input(false);
  readonly saved = output<void>();
  /** Demande de rechargement après un conflit de version. */
  readonly reload = output<void>();
  protected readonly conflicted = signal(false);
  readonly deletionAsked = output<BoardMember>();

  protected readonly limits = LIMITS;
  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true }),
    roleFr: new FormControl('', { nonNullable: true }),
    roleAr: new FormControl('', { nonNullable: true }),
  });
  protected readonly media = signal<Media | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly fields = signal<Record<string, string>>({});
  private readonly roleFrValue = signal('');
  private readonly roleArValue = signal('');
  protected readonly arMissing = computed(
    () => this.roleFrValue().trim() !== '' && this.roleArValue().trim() === '',
  );

  constructor() {
    this.form.controls.roleFr.valueChanges.subscribe((v) => this.roleFrValue.set(v));
    this.form.controls.roleAr.valueChanges.subscribe((v) => this.roleArValue.set(v));
  }

  /** Remplit le formulaire à l'ouverture (le composant est recréé à chaque ouverture). */
  ngOnInit(): void {
    const m = this.member();
    if (m) {
      this.form.setValue({ name: m.name, roleFr: m.role.fr ?? '', roleAr: m.role.ar ?? '' });
      if (m.portraitId) {
        void this.mediaService
          .read(m.portraitId)
          .then((media) => this.media.set(media))
          .catch(() => this.media.set(null));
      }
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
      role: { fr: v.roleFr, ar: v.roleAr },
      portraitId: this.media()?.id ?? null,
    };
    try {
      const m = this.member();
      if (m) {
        await this.service.saveMember(m.id, { ...input, version: m.version });
      } else {
        await this.service.createMember(input);
      }
      this.service.changes.update((n) => n + 1);
      this.saved.emit();
    } catch (e) {
      this.fail(e);
    } finally {
      this.busy.set(false);
    }
  }

  protected async changeStatus(): Promise<void> {
    const m = this.member();
    if (!m) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.service.changeStatus(m.id, m.status === 'ACTIVE' ? 'FORMER' : 'ACTIVE', m.version);
      this.service.changes.update((n) => n + 1);
      this.saved.emit();
    } catch (e) {
      this.fail(e);
    } finally {
      this.busy.set(false);
    }
  }

  private fail(e: unknown): void {
    const conflict = conflictOf(e, 'Un autre utilisateur a modifié ce membre.');
    if (conflict) {
      this.conflicted.set(true);
      this.error.set(
        `${conflictMessage(conflict, 'Ce membre')} Rechargez pour voir la dernière version.`,
      );
      return;
    }
    const fields = errorsFields(e);
    if (Object.keys(fields).length > 0) {
      this.fields.set(fields);
      this.error.set('Certains champs sont invalides ; rien n’a été enregistré.');
      return;
    }
    this.error.set(messageError(e));
  }
}
