import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiAvatar, UiChoiceChips, UiDueStatusPill, UiIcon } from 'ui';
import { cashError } from '../cash/cash.service';
import { MemberSummary, formatPhone, initials, matches } from '../dues/dues.models';
import { DuesService } from '../dues/dues.service';

/** Registre des membres (US1) : liste complète chargée une fois, filtrée sur place sans recharger (US1-3, SC-004). */
@Component({
  selector: 'bo-members-page',
  imports: [RouterLink, UiAvatar, UiChoiceChips, UiDueStatusPill, UiIcon],
  templateUrl: './members-page.html',
})
export class MembersPage {
  private readonly service = inject(DuesService);

  readonly members = signal<MemberSummary[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly query = signal('');
  readonly status = signal<'ACTIVE' | 'FORMER' | 'ALL'>('ACTIVE');

  protected readonly initials = initials;
  protected readonly formatPhone = formatPhone;
  protected readonly statuses = [
    { value: 'ACTIVE', label: 'Actifs' },
    { value: 'FORMER', label: 'Anciens' },
    { value: 'ALL', label: 'Tous' },
  ];

  readonly visible = computed(() =>
    this.members().filter(
      (m) => (this.status() === 'ALL' || m.status === this.status()) && matches(m, this.query()),
    ),
  );

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      this.members.set(await this.service.members());
      this.error.set(null);
    } catch (error) {
      this.error.set(cashError(error));
    } finally {
      this.loading.set(false);
    }
  }

  protected setStatus(value: string | null): void {
    this.status.set((value as 'ACTIVE' | 'FORMER' | 'ALL' | null) ?? 'ACTIVE');
  }
}
