import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { UiIcon } from 'ui';
import { problemOf } from '../../shared/api-errors';
import { cashError, fieldErrors } from '../cash/cash.service';
import {
  CATEGORY_LABELS,
  MemberCategory,
  MemberDetail,
  MemberInput,
  MemberStatus,
  PreferredLanguage,
  currentFiscalYear,
  fiscalYearOf,
  todayIso,
} from '../dues/dues.models';
import { HasUnsavedChanges, warnBeforeUnload } from '../../shared/unsaved-changes';
import { DuesService } from '../dues/dues.service';
import { MembersView } from './members-view';

/**
 * Ajout d'un membre, ou modification sur place dans sa fiche (`member` donné, SPEC 014.1) : nom, téléphone, e-mail facultatif, date d'adhésion, notes,
 * catégorie, langue des messages et exemption motivée (SPEC 022, US4). Un téléphone ou
 * un e-mail déjà utilisé déclenche un avertissement qui propose d'ouvrir la fiche existante (US1-2).
 */
@Component({
  selector: 'bo-member-form',
  imports: [NgTemplateOutlet, ReactiveFormsModule, RouterLink, UiIcon],
  templateUrl: './member-form.html',
  host: {
    '[class]':
      "member() ? 'block' : 'xl:rounded-card xl:border xl:border-line xl:bg-white ' + (split() ? 'flex h-full flex-col overflow-hidden' : 'block')",
  },
})
export class MemberForm implements HasUnsavedChanges {
  private readonly service = inject(DuesService);
  private readonly injector = inject(Injector);
  private readonly alerts = viewChild<ElementRef<HTMLElement>>('alerts');
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Fiche à modifier ; absente pour un ajout. */
  readonly member = input<MemberDetail | undefined>(undefined);
  /** Fiche enregistrée ; la fonction rétablit les valeurs précédentes, quand c'est possible. */
  readonly saved = output<(() => Promise<unknown>) | null>();
  protected readonly view = inject(MembersView, { optional: true });
  /** Formulaire quitté pendant un enregistrement : sa réponse n'agit plus sur l'écran. */
  private destroyed = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.destroyed = true));
    warnBeforeUnload(() => this.hasUnsavedChanges());
  }

  hasUnsavedChanges(): boolean {
    return this.form.dirty;
  }

  /** Fiche dans le panneau à côté du registre (BO-PC-Registre). */
  protected readonly split = computed(() => !!this.view?.split());

  /** Panneau : champs serrés, comme sur la planche ; sinon ceux du téléphone. */
  protected readonly labelClasses = computed(() =>
    this.split() ? 'text-[13px] text-gray' : 'text-[14px] font-medium text-neutral',
  );
  protected readonly fieldClasses = computed(
    () =>
      'w-full rounded-field border-[1.5px] border-field bg-white ' +
      (this.split() ? 'min-h-11 px-2.5 text-[14px]' : 'min-h-12 px-3.5 text-base'),
  );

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
    preferredLanguage: this.fb.control<PreferredLanguage>('FR'),
    exempt: [false],
    exemptReason: ['', Validators.maxLength(500)],
    removal: this.fb.control<'FROM_NOW' | 'MISTAKE'>('FROM_NOW'),
    status: this.fb.control<MemberStatus>('ACTIVE'),
  });

  private readonly exempt = toSignal(this.form.controls.exempt.valueChanges, {
    initialValue: false,
  });
  protected readonly category = toSignal(this.form.controls.category.valueChanges, {
    initialValue: '' as MemberCategory | '',
  });
  /** Case cochée : le motif est demandé. */
  protected readonly needsReason = computed(() => this.exempt());
  /** Exemption retirée : « par erreur » n'est possible que pendant l'exercice où elle a été posée. */
  protected readonly removing = computed(() => {
    const exemption = this.existing()?.exemption;
    if (!exemption || this.exempt()) {
      return null;
    }
    return fiscalYearOf(exemption.since) === currentFiscalYear() ? 'CHOICE' : 'FROM_NOW';
  });

  ngOnInit(): void {
    this.existing.set(this.member() ?? null);
    this.reset();
  }

  private reset(): void {
    this.errors.set({});
    this.error.set(null);
    this.duplicateOf.set(null);
    const member = this.existing();
    if (!member) {
      return;
    }
    this.form.reset({
      name: member.name,
      phone: member.phone ?? '',
      email: member.email ?? '',
      joinedOn: member.joinedOn,
      notes: member.notes ?? '',
      category: member.category ?? '',
      preferredLanguage: member.preferredLanguage,
      exempt: member.exemption !== null,
      exemptReason: member.exemption?.reason ?? '',
      status: member.status,
    });
  }

  /** Ce que l'écran change à l'exemption ; rien à envoyer si elle reste telle quelle. */
  private exemptionChange(
    existing: MemberDetail | null,
  ): Pick<MemberInput, 'exemption' | 'exemptionMistake'> {
    const value = this.form.getRawValue();
    const reason = value.exemptReason.trim();
    if (value.exempt) {
      return reason === existing?.exemption?.reason ? {} : { exemption: { reason } };
    }
    if (!existing?.exemption) {
      return {};
    }
    return this.removing() === 'CHOICE' && value.removal === 'MISTAKE'
      ? { exemption: null, exemptionMistake: true }
      : { exemption: null };
  }

  private restore(previous: MemberDetail, version: number): Promise<MemberDetail> {
    return this.service.updateMember(previous.id, {
      name: previous.name,
      phone: previous.phone ?? '',
      email: previous.email,
      joinedOn: previous.joinedOn,
      notes: previous.notes,
      category: previous.category,
      preferredLanguage: previous.preferredLanguage,
      status: previous.status,
      confirmedWarnings: ['DUPLICATE_CONTACT'],
      version,
    });
  }

  /** Bouton épinglé : le message, en haut du formulaire, est amené à l'écran. */
  private reveal(): void {
    afterNextRender(
      () => {
        const alerts = this.alerts()?.nativeElement;
        alerts?.scrollIntoView?.({ block: 'nearest' });
        alerts?.focus();
      },
      { injector: this.injector },
    );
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
    // Membre repris sans téléphone (SPEC 038) : la fiche s'enregistre sans en inventer un.
    const current = this.existing();
    if (!value.phone.trim() && (!current || current.phone)) {
      local['phone'] = 'Saisissez le numéro de téléphone';
    }
    if (!value.joinedOn) {
      local['joinedOn'] = "Indiquez la date d'adhésion";
    }
    if (value.exempt && !value.exemptReason.trim()) {
      local['exemptReason'] = 'Indiquez le motif de l’exemption';
    }
    if (Object.keys(local).length > 0) {
      this.errors.set(local);
      document.getElementById(`member-${Object.keys(local)[0]}`)?.focus();
      return;
    }
    this.errors.set({});
    this.busy.set(true);
    const existing = this.existing();
    const input: MemberInput = {
      name: value.name,
      phone: value.phone,
      email: value.email.trim() || null,
      joinedOn: value.joinedOn,
      notes: value.notes.trim() || null,
      category: value.category || null,
      preferredLanguage: value.preferredLanguage,
      ...this.exemptionChange(existing),
      confirmedWarnings: confirmed ? ['DUPLICATE_CONTACT'] : [],
      ...(existing ? { status: value.status, version: existing.version } : {}),
    };
    try {
      if (existing) {
        const exemptionChanged = 'exemption' in input;
        const updated = await this.service.updateMember(existing.id, input);
        this.form.markAsPristine();
        if (this.destroyed) {
          this.view?.changed();
          return;
        }
        this.duplicateOf.set(null);
        // Ne se défont pas d'un geste : l'exemption (historisée), le statut (la carte révoquée le reste) et un
        // téléphone qui manquait (l'API l'exige).
        const reversible =
          !exemptionChanged && input.status === existing.status && !!existing.phone;
        this.saved.emit(reversible ? () => this.restore(existing, updated.version) : null);
      } else {
        const created = await this.service.createMember(input);
        this.form.markAsPristine();
        this.view?.changed();
        if (!this.destroyed) {
          if (this.view) {
            this.view.added = created.name;
          }
          await this.router.navigate(['/members', created.id]);
        }
      }
    } catch (error) {
      if (this.destroyed) {
        return;
      }
      const problem = problemOf(error);
      if (problem?.['code'] === 'DUPLICATE_CONTACT') {
        this.duplicateOf.set(String(problem['existingMemberId']));
        this.error.set(null);
        this.reveal();
      } else {
        const { 'exemption.reason': exemptReason, ...others } = fieldErrors(error);
        const errors = exemptReason ? { ...others, exemptReason } : others;
        this.errors.set(errors);
        this.error.set(cashError(error));
        const first = Object.keys(errors)[0];
        if (!first) {
          this.reveal();
        }
        if (first) {
          document.getElementById(`member-${first}`)?.focus();
        }
      }
    } finally {
      this.busy.set(false);
    }
  }
}
