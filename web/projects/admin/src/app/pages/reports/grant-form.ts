import { Component, computed, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { formatMru } from 'ui';
import { cashError, fieldErrors } from '../cash/cash.service';
import { AllocationOptions, Grant, GrantInput } from './reports.models';
import { ReportsService } from './reports.service';

const MAX_AGREEMENT = 15 * 1024 * 1024;

/**
 * Ajout ou modification d'une subvention (US2, FR-004 ; écran sans planche, research R-13) : une colonne au téléphone,
 * page entière avec la convention dans une colonne de droite sur ordinateur. Clôturer, rouvrir et supprimer (seulement
 * sans opération rattachée, FR-015) se font ici.
 */
@Component({
  selector: 'bo-grant-form',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './grant-form.html',
})
export class GrantForm {
  private readonly service = inject(ReportsService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Paramètre de route `:id` (modification) ; absent pour un ajout. */
  readonly id = input<string | undefined>(undefined);

  readonly existing = signal<Grant | null>(null);
  readonly options = signal<AllocationOptions>({ grants: [], actions: [], partners: [] });
  readonly error = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly errors = signal<Record<string, string>>({});
  readonly busy = signal(false);
  readonly file = signal<File | null>(null);
  readonly fileError = signal<string | null>(null);
  readonly dragging = signal(false);
  readonly confirmDelete = signal(false);

  protected readonly formatMru = formatMru;
  /** Partenaire rattaché mais masqué depuis : il reste choisi et la subvention reste enregistrable (SPEC 007.2). */
  protected readonly hiddenPartner = computed(() => {
    const id = this.existing()?.partnerId;
    return id && !this.options().partners.some((p) => p.id === id) ? id : null;
  });
  protected readonly agreementUrl = computed(() => {
    const g = this.existing();
    return g?.hasAgreement ? this.service.agreementUrl(g.id) : null;
  });

  readonly form = this.fb.group({
    funder: [''],
    title: [''],
    grantedAmount: [''],
    startDate: [''],
    endDate: [''],
    agreementReference: [''],
    actionId: [''],
    partnerId: [''],
  });

  async ngOnInit(): Promise<void> {
    try {
      this.options.set(await this.service.allocationOptions());
      const id = this.id();
      if (id) {
        this.fill(await this.service.grant(id));
      }
    } catch (e) {
      this.error.set(cashError(e));
    }
  }

  private fill(grant: Grant): void {
    this.existing.set(grant);
    this.form.reset({
      funder: grant.funder,
      title: grant.title,
      grantedAmount: String(grant.grantedAmount),
      startDate: grant.startDate,
      endDate: grant.endDate,
      agreementReference: grant.agreementReference ?? '',
      actionId: grant.actionId ?? '',
      partnerId: grant.partnerId ?? '',
    });
  }

  protected fieldError(name: string): string | null {
    return this.errors()[name] ?? null;
  }

  protected pick(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.choose(input.files?.[0] ?? null);
  }

  protected drop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    this.choose(event.dataTransfer?.files?.[0] ?? null);
  }

  private choose(file: File | null): void {
    this.fileError.set(null);
    if (!file) {
      this.file.set(null);
      return;
    }
    if (file.type && file.type !== 'application/pdf') {
      this.fileError.set('La convention doit être un PDF.');
      return;
    }
    if (file.size > MAX_AGREEMENT) {
      this.fileError.set('Fichier trop lourd (15 Mo au plus).');
      return;
    }
    this.file.set(file);
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    const v = this.form.getRawValue();
    const local: Record<string, string> = {};
    if (!v.funder.trim()) {
      local['funder'] = 'Indiquez le bailleur';
    }
    if (!v.title.trim()) {
      local['title'] = 'Indiquez l’intitulé';
    }
    const amount = Number(v.grantedAmount.replace(/\s/g, ''));
    if (!Number.isInteger(amount) || amount <= 0) {
      local['grantedAmount'] = 'Le montant doit être un nombre entier de MRU supérieur à 0';
    }
    if (!v.startDate) {
      local['startDate'] = 'Indiquez la date de début';
    }
    if (!v.endDate) {
      local['endDate'] = 'Indiquez la date de fin';
    } else if (v.startDate && v.endDate < v.startDate) {
      local['endDate'] = 'La fin doit être le même jour ou après le début';
    }
    if (Object.keys(local).length > 0) {
      this.errors.set(local);
      document.getElementById(`grant-${Object.keys(local)[0]}`)?.focus();
      return;
    }
    this.errors.set({});
    this.busy.set(true);
    const existing = this.existing();
    const input: GrantInput = {
      funder: v.funder,
      title: v.title,
      grantedAmount: amount,
      startDate: v.startDate,
      endDate: v.endDate,
      agreementReference: v.agreementReference.trim() || null,
      actionId: v.actionId || null,
      partnerId: v.partnerId || null,
      ...(existing ? { version: existing.version } : {}),
    };
    try {
      let saved = existing
        ? await this.service.updateGrant(existing.id, input)
        : await this.service.createGrant(input);
      const file = this.file();
      if (file) {
        saved = await this.service.attachAgreement(saved.id, file);
      }
      await this.router.navigate(['/reports']);
    } catch (e) {
      const errors = fieldErrors(e);
      this.errors.set(errors);
      this.error.set(cashError(e));
      const first = Object.keys(errors)[0];
      if (first) {
        document.getElementById(`grant-${first}`)?.focus();
      }
    } finally {
      this.busy.set(false);
    }
  }

  protected async toggleStatus(): Promise<void> {
    const grant = this.existing();
    if (!grant) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    try {
      const updated =
        grant.status === 'ONGOING'
          ? await this.service.closeGrant(grant)
          : await this.service.reopenGrant(grant);
      this.fill(updated);
      this.message.set(
        updated.status === 'CLOSED' ? 'Subvention clôturée.' : 'Subvention rouverte.',
      );
    } catch (e) {
      this.error.set(cashError(e));
    } finally {
      this.busy.set(false);
    }
  }

  protected async remove(): Promise<void> {
    const grant = this.existing();
    if (!grant) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.service.deleteGrant(grant);
      await this.router.navigate(['/reports']);
    } catch (e) {
      this.confirmDelete.set(false);
      this.error.set(cashError(e));
    } finally {
      this.busy.set(false);
    }
  }
}
