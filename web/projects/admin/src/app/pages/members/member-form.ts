import { Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { problemOf } from '../../shared/api-errors';
import { cashError, fieldErrors } from '../cash/cash.service';
import { CATEGORY_LABELS, MemberCategory, MemberDetail, todayIso } from '../dues/dues.models';
import { DuesService } from '../dues/dues.service';

/**
 * Ajout ou modification d'un membre (US1) : nom, téléphone, e-mail facultatif, date d'adhésion, notes. Un téléphone ou
 * un e-mail déjà utilisé déclenche un avertissement qui propose d'ouvrir la fiche existante (US1-2).
 */
@Component({
  selector: 'bo-member-form',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './member-form.html',
})
export class MemberForm {
  private readonly service = inject(DuesService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Paramètre de route `:id` (modification) ; absent pour un ajout. */
  readonly id = input<string | undefined>(undefined);

  readonly error = signal<string | null>(null);
  readonly errors = signal<Record<string, string>>({});
  readonly busy = signal(false);
  readonly duplicateOf = signal<string | null>(null);
  readonly existing = signal<MemberDetail | null>(null);

  protected readonly categories = (Object.keys(CATEGORY_LABELS) as MemberCategory[]).map(
    (value) => ({ value, label: CATEGORY_LABELS[value] }),
  );

  readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(120)]],
    phone: ['', Validators.required],
    email: [''],
    joinedOn: [todayIso(), Validators.required],
    notes: ['', Validators.maxLength(1000)],
    category: this.fb.control<MemberCategory | ''>(''),
  });

  async ngOnInit(): Promise<void> {
    const id = this.id();
    if (!id) {
      return;
    }
    try {
      const member = await this.service.member(id);
      this.existing.set(member);
      this.form.reset({
        name: member.name,
        phone: member.phone ?? '',
        email: member.email ?? '',
        joinedOn: member.joinedOn,
        notes: member.notes ?? '',
        category: member.category ?? '',
      });
    } catch (error) {
      this.error.set(cashError(error));
    }
  }

  protected fieldError(name: string): string | null {
    return this.errors()[name] ?? null;
  }

  protected async save(event: Event, confirmed = false): Promise<void> {
    event.preventDefault();
    const value = this.form.getRawValue();
    const local: Record<string, string> = {};
    if (!value.name.trim()) {
      local['name'] = 'Saisissez le nom du membre';
    }
    if (!value.phone.trim()) {
      local['phone'] = 'Saisissez le numéro de téléphone';
    }
    if (!value.joinedOn) {
      local['joinedOn'] = "Indiquez la date d'adhésion";
    }
    if (Object.keys(local).length > 0) {
      this.errors.set(local);
      document.getElementById(`member-${Object.keys(local)[0]}`)?.focus();
      return;
    }
    this.busy.set(true);
    const existing = this.existing();
    const input = {
      name: value.name,
      phone: value.phone,
      email: value.email.trim() || null,
      joinedOn: value.joinedOn,
      notes: value.notes.trim() || null,
      category: value.category || null,
      confirmedWarnings: confirmed ? ['DUPLICATE_CONTACT'] : [],
      ...(existing ? { status: existing.status, version: existing.version } : {}),
    };
    try {
      const saved = existing
        ? await this.service.updateMember(existing.id, input)
        : await this.service.createMember(input);
      await this.router.navigate(['/members', saved.id]);
    } catch (error) {
      const problem = problemOf(error);
      if (problem?.['code'] === 'DUPLICATE_CONTACT') {
        this.duplicateOf.set(String(problem['existingMemberId']));
        this.error.set(null);
      } else {
        const errors = fieldErrors(error);
        this.errors.set(errors);
        this.error.set(cashError(error));
        const first = Object.keys(errors)[0];
        if (first) {
          document.getElementById(`member-${first}`)?.focus();
        }
      }
    } finally {
      this.busy.set(false);
    }
  }
}
