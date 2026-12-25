import { Location } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  Injector,
  OnInit,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { UiIcon, formatMru } from 'ui';
import { problemOf } from '../../shared/api-errors';
import { BoConfirmDialog } from '../../shared/bo-confirm-dialog';
import { BoFormPage } from '../../shared/bo-form-page';
import { cashError, fieldErrors } from '../cash/cash.service';
import { AllocationOptions, GRANT_STATUS, Grant, GrantInput, GrantStatus } from './reports.models';
import { ReportsService } from './reports.service';

const MAX_AGREEMENT = 15 * 1024 * 1024;

/** Valeur de la liste des bailleurs pour « Autre bailleur… ». */
const OTHER = 'OTHER';

/** Champs de l'API et contrôle à focaliser, dans l'ordre de l'écran. */
const FIELD_IDS: [string, string][] = [
  ['partnerId', 'grant-funder'],
  ['funder', 'grant-funder-name'],
  ['title', 'grant-title'],
  ['titleAr', 'grant-title-ar'],
  ['grantedAmount', 'grant-amount'],
  ['startDate', 'grant-start'],
  ['endDate', 'grant-end'],
  ['status', 'grant-status'],
  ['agreementReference', 'grant-reference'],
  ['actionId', 'grant-action'],
];

/**
 * Nouvelle subvention et modification (SPEC 015.1, US1 ; planches `BO-Mobile-Subvention-Form` et
 * `BO-PC-Subvention-Form`). Le bailleur est un partenaire ou un nom libre ; la clôture et la réouverture passent par
 * le champ « Statut ». Après l'enregistrement, la fiche s'ouvre. Référence, action et suppression viennent de la
 * SPEC 015 et suivent les champs dessinés.
 */
@Component({
  selector: 'bo-grant-form',
  imports: [ReactiveFormsModule, UiIcon, BoConfirmDialog, BoFormPage],
  templateUrl: './grant-form.html',
})
export class GrantForm implements OnInit {
  private readonly service = inject(ReportsService);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly injector = inject(Injector);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly confirmDeletion = viewChild.required<BoConfirmDialog>('confirmDeletion');

  /** Paramètre de route `:id` (modification) ; absent pour un ajout. */
  readonly id = input<string | undefined>(undefined);

  readonly existing = signal<Grant | null>(null);
  readonly options = signal<AllocationOptions>({ grants: [], actions: [], partners: [] });
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly errors = signal<Record<string, string>>({});
  readonly conflicted = signal(false);
  readonly busy = signal(false);
  readonly file = signal<File | null>(null);
  readonly fileError = signal<string | null>(null);

  protected readonly other = OTHER;
  protected readonly statuses = (Object.keys(GRANT_STATUS) as GrantStatus[]).map((value) => ({
    value,
    label: GRANT_STATUS[value].label,
  }));

  /** Partenaire lié mais masqué depuis : il reste choisi et la subvention reste enregistrable (SPEC 007.2). */
  protected readonly hiddenPartner = computed(() => {
    const g = this.existing();
    return g?.partnerId && !this.options().partners.some((p) => p.id === g.partnerId)
      ? { id: g.partnerId, label: g.partnerName ?? g.funder }
      : null;
  });
  protected readonly agreementUrl = computed(() => {
    const g = this.existing();
    return g?.hasAgreement ? this.service.agreementUrl(g.id) : null;
  });
  protected readonly heading = computed(() =>
    this.id() || this.existing() ? 'Modifier la subvention' : 'Nouvelle subvention',
  );
  /** Retour et « Annuler » : la fiche pour une subvention existante, sinon les rapports. */
  protected readonly parentLink = computed(() => {
    const id = this.existing()?.id ?? this.id();
    return id ? `/reports/grants/${id}` : '/reports';
  });

  readonly form = this.fb.group({
    funderChoice: [''],
    funderName: [''],
    title: [''],
    titleAr: [''],
    grantedAmount: [''],
    startDate: [''],
    endDate: [''],
    status: this.fb.control<GrantStatus>('GRANTED'),
    agreementReference: [''],
    actionId: [''],
  });

  ngOnInit(): void {
    void this.load();
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    this.errors.set({});
    this.conflicted.set(false);
    try {
      this.options.set(await this.service.allocationOptions());
      const id = this.existing()?.id ?? this.id();
      if (id) {
        this.fill(await this.service.grant(id));
      }
    } catch (e) {
      this.error.set(cashError(e));
    } finally {
      this.loading.set(false);
    }
  }

  /** « Recharger » disparaît avec le conflit : le focus revient sur le premier champ relu. */
  protected async reload(): Promise<void> {
    await this.load();
    this.focus('grant-funder');
  }

  private fill(grant: Grant): void {
    this.existing.set(grant);
    this.form.reset({
      funderChoice: grant.partnerId ?? OTHER,
      funderName: grant.partnerId ? '' : grant.funder,
      title: grant.title,
      titleAr: grant.titleAr ?? '',
      grantedAmount: formatMru(grant.grantedAmount),
      startDate: grant.startDate,
      endDate: grant.endDate,
      status: grant.status,
      agreementReference: grant.agreementReference ?? '',
      actionId: grant.actionId ?? '',
    });
  }

  protected fieldError(name: string): string | null {
    return this.errors()[name] ?? null;
  }

  /** Erreur du bailleur portée par la liste : partenaire refusé, ou nom manquant sans champ libre affiché. */
  protected choiceError(): string | null {
    return (
      this.fieldError('partnerId') ??
      (this.form.controls.funderChoice.value === OTHER ? null : this.fieldError('funder'))
    );
  }

  protected pick(event: Event): void {
    const picker = event.target as HTMLInputElement;
    const file = picker.files?.[0] ?? null;
    if (!file) {
      return;
    }
    this.fileError.set(null);
    this.file.set(null);
    if (file.type ? file.type !== 'application/pdf' : !/\.pdf$/i.test(file.name)) {
      this.fileError.set('La convention doit être un PDF.');
    } else if (file.size > MAX_AGREEMENT) {
      this.fileError.set('Fichier trop lourd (15 Mo au plus).');
    } else {
      this.file.set(file);
    }
    picker.value = ''; // le même fichier peut être choisi à nouveau
  }

  private check(amount: number): Record<string, string> {
    const v = this.form.getRawValue();
    const errors: Record<string, string> = {};
    if (!v.funderChoice) {
      errors['partnerId'] = 'Choisissez le bailleur';
    } else if (v.funderChoice === OTHER && !v.funderName.trim()) {
      errors['funder'] = 'Indiquez le nom du bailleur';
    }
    if (!v.title.trim()) {
      errors['title'] = 'Indiquez l’objet';
    }
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      errors['grantedAmount'] = 'Le montant doit être un nombre entier de MRU supérieur à 0';
    }
    if (!v.startDate) {
      errors['startDate'] = 'Indiquez la date de début';
    }
    if (!v.endDate) {
      errors['endDate'] = 'Indiquez la date de fin';
    } else if (v.startDate && v.endDate < v.startDate) {
      errors['endDate'] = 'La fin doit être le même jour ou après le début';
    }
    return errors;
  }

  private body(amount: number): GrantInput {
    const v = this.form.getRawValue();
    const existing = this.existing();
    const partnerId = v.funderChoice === OTHER ? null : v.funderChoice;
    const partner = this.options().partners.find((p) => p.id === partnerId);
    return {
      // Partenaire masqué déjà lié : le nom enregistré ne change pas (research R-02).
      funder: partnerId ? (partner?.label ?? existing?.funder ?? '') : v.funderName.trim(),
      title: v.title.trim(),
      titleAr: v.titleAr.trim() || null,
      grantedAmount: amount,
      startDate: v.startDate,
      endDate: v.endDate,
      status: v.status,
      agreementReference: v.agreementReference.trim() || null,
      actionId: v.actionId || null,
      partnerId,
      ...(existing ? { version: existing.version } : {}),
    };
  }

  protected async save(): Promise<void> {
    if (this.busy()) {
      return;
    }
    this.error.set(null);
    this.conflicted.set(false);
    const raw = this.form.getRawValue().grantedAmount.replace(/\s/g, '');
    const amount = /^\d+$/.test(raw) ? Number(raw) : NaN;
    const local = this.check(amount);
    this.errors.set(local);
    if (Object.keys(local).length > 0) {
      this.focusFirst(local);
      return;
    }
    this.busy.set(true);
    try {
      const existing = this.existing();
      const saved = existing
        ? await this.service.updateGrant(existing.id, this.body(amount))
        : await this.service.createGrant(this.body(amount));
      const file = this.file();
      if (file && !(await this.attach(saved, file))) {
        return;
      }
      await this.router.navigate(['/reports/grants', saved.id]);
    } catch (e) {
      this.fail(e);
    } finally {
      this.busy.set(false);
    }
  }

  /**
   * Envoie la convention. En cas d'échec, l'écran passe en modification de la subvention enregistrée : réessayer ne
   * crée pas de doublon (research R-08), même après un rechargement de la page.
   */
  private async attach(saved: Grant, file: File): Promise<boolean> {
    try {
      await this.service.attachAgreement(saved.id, file);
      return true;
    } catch (e) {
      this.existing.set(saved);
      this.location.replaceState(`/reports/grants/${saved.id}/edit`);
      this.fileError.set(cashError(e));
      this.error.set(
        'La subvention est enregistrée, mais la convention n’a pas été jointe. Enregistrez à nouveau pour réessayer.',
      );
      this.focus('grant-agreement');
      return false;
    }
  }

  private fail(e: unknown): void {
    const errors = fieldErrors(e);
    this.errors.set(errors);
    this.error.set(cashError(e));
    // Version dépassée : 409 sans code métier (SPEC 015).
    this.conflicted.set(
      e instanceof HttpErrorResponse && e.status === 409 && !problemOf(e)?.['code'],
    );
    this.focusFirst(errors);
  }

  private focusFirst(errors: Record<string, string>): void {
    const first = FIELD_IDS.find(([field]) => errors[field]);
    if (first) {
      const onChoice = first[0] === 'funder' && this.form.controls.funderChoice.value !== OTHER;
      this.focus(onChoice ? 'grant-funder' : first[1]);
    }
  }

  private focus(id: string): void {
    afterNextRender(() => document.getElementById(id)?.focus(), { injector: this.injector });
  }

  protected askDeletion(): void {
    this.confirmDeletion().open();
  }

  protected cancelDeletion(): void {
    this.confirmDeletion().close();
    this.focus('grant-delete');
  }

  protected async remove(): Promise<void> {
    const grant = this.existing();
    if (!grant || this.busy()) {
      return;
    }
    this.confirmDeletion().close();
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.service.deleteGrant(grant);
      await this.router.navigate(['/reports']);
    } catch (e) {
      this.fail(e);
      this.focus('grant-delete');
    } finally {
      this.busy.set(false);
    }
  }
}
