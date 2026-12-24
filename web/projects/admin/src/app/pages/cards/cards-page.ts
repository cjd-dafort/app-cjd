import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiAvatar, UiDueStatusPill, UiIcon } from 'ui';
import { cashError } from '../cash/cash.service';
import {
  CATEGORY_LABELS,
  DueStatus,
  MemberCategory,
  currentFiscalYear,
  initials,
} from '../dues/dues.models';
import { DuesService } from '../dues/dues.service';
import { CardPanel } from './card-panel';
import { CardStateBadge } from './card-state';
import { Card, CardState, cardState } from './cards.models';
import { saveBlob } from '../../shared/save-blob';
import { CardsService } from './cards.service';

type Filter = 'ALL' | CardState;

/** Un membre actif et la carte de l'exercice en cours. */
export interface CardRow {
  memberId: string;
  name: string;
  initials: string;
  category: MemberCategory | null;
  dueStatus: DueStatus | null;
  state: CardState;
  card: Card | null;
  memberNumber: string | null;
}

const FILTERS: { value: Filter; label: string; mobileLabel: string; mobile: boolean }[] = [
  { value: 'ALL', label: 'Tous', mobileLabel: 'Toutes', mobile: true },
  { value: 'TO_GENERATE', label: 'À générer', mobileLabel: 'À générer', mobile: true },
  { value: 'ACTIVE', label: 'Actives', mobileLabel: 'Actives', mobile: true },
  { value: 'BLOCKED', label: 'Bloquées', mobileLabel: 'Bloquées', mobile: false },
  { value: 'REVOKED', label: 'Révoquées', mobileLabel: 'Révoquées', mobile: true },
];

/** Nombre de cartes d'une planche A4 au plus par impression (contrat : 1 à 100). */
const SHEET_MAX = 100;

/**
 * Écran Cartes de membre (US1, US2 ; planches BO-Mobile-Cartes et BO-PC-Cartes) : membres actifs et état de leur
 * carte pour l'exercice en cours, compteurs, filtres, génération des cartes à jour, planche A4 ; panneau de la carte
 * à droite sur ordinateur, écran dédié au téléphone.
 */
@Component({
  selector: 'bo-cards-page',
  imports: [RouterLink, UiAvatar, UiDueStatusPill, UiIcon, CardPanel, CardStateBadge],
  templateUrl: './cards-page.html',
})
export class CardsPage {
  private readonly cards = inject(CardsService);
  private readonly dues = inject(DuesService);
  private readonly document = inject(DOCUMENT);

  readonly year = currentFiscalYear();
  readonly rows = signal<CardRow[]>([]);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly filter = signal<Filter>('ALL');
  readonly selected = signal<string | null>(null);
  readonly checked = signal<ReadonlySet<string>>(new Set());
  /** Tableau et panneau (ordinateur) ou liste de liens (téléphone) : le balisage diffère. */
  protected readonly wide = signal(false);

  protected readonly filters = FILTERS;
  protected readonly categoryLabels = CATEGORY_LABELS;

  readonly counts = computed(() => {
    const counts: Record<CardState, number> = { ACTIVE: 0, TO_GENERATE: 0, BLOCKED: 0, REVOKED: 0 };
    for (const row of this.rows()) {
      counts[row.state]++;
    }
    return counts;
  });

  protected readonly visible = computed(() => {
    const filter = this.filter();
    return this.rows().filter((row) => filter === 'ALL' || row.state === filter);
  });

  /** Cartes actives cochées pour la planche (ordinateur). */
  readonly sheetIds = computed(() =>
    this.rows()
      .filter((row) => row.card && row.state === 'ACTIVE' && this.checked().has(row.memberId))
      .map((row) => row.card!.id),
  );

  constructor() {
    if (typeof matchMedia === 'function') {
      const query = matchMedia('(min-width: 64rem)');
      this.wide.set(query.matches);
      const listener = (event: { matches: boolean }) => this.wide.set(event.matches);
      query.addEventListener('change', listener);
      inject(DestroyRef).onDestroy(() => query.removeEventListener('change', listener));
    }
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const [members, list] = await Promise.all([
        this.dues.members('ACTIVE'),
        this.cards.list(this.year),
      ]);
      const byMember = new Map<string, Card[]>();
      for (const card of list.cards) {
        byMember.set(card.memberId, [...(byMember.get(card.memberId) ?? []), card]);
      }
      const rows = members
        .filter((m) => !m.anonymized)
        .map((m): CardRow => {
          const cards = byMember.get(m.id) ?? [];
          const card =
            cards.find((c) => c.status === 'ACTIVE') ??
            cards.find((c) => c.status === 'REVOKED') ??
            null;
          return {
            memberId: m.id,
            name: m.name,
            initials: initials(m.name),
            category: m.category,
            dueStatus: m.dueStatus,
            state: cardState(cards, m.dueStatus),
            card,
            memberNumber: card?.memberNumber ?? null,
          };
        })
        .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
      this.rows.set(rows);
      if (this.wide() && !this.selected() && rows.length) {
        this.selected.set(rows[0].memberId);
      }
    } catch (error) {
      this.error.set(cashError(error));
    } finally {
      this.loading.set(false);
    }
  }

  select(row: CardRow): void {
    this.selected.set(row.memberId);
  }

  toggle(row: CardRow, event: Event): void {
    event.stopPropagation();
    const next = new Set(this.checked());
    if (next.has(row.memberId)) {
      next.delete(row.memberId);
    } else {
      next.add(row.memberId);
    }
    this.checked.set(next);
  }

  /** Génère une à une les cartes des membres à jour qui n'en ont pas encore (FR-002). */
  async generateAll(): Promise<void> {
    const targets = this.rows().filter((row) => row.state === 'TO_GENERATE');
    if (!targets.length) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    this.message.set(null);
    let done = 0;
    const failed: string[] = [];
    for (const row of targets) {
      try {
        await this.cards.generate(row.memberId);
        done++;
      } catch {
        failed.push(row.name);
      }
    }
    this.busy.set(false);
    this.message.set(done ? `${done} carte(s) générée(s).` : null);
    if (failed.length) {
      this.error.set(`Cartes non générées : ${failed.join(', ')}.`);
    }
    await this.load();
  }

  /**
   * Planche A4 (FR-007) : les cartes cochées sur ordinateur, toutes les cartes actives au téléphone (la planche du
   * téléphone n'a pas de cases à cocher).
   */
  async printSheet(): Promise<void> {
    const ids = this.wide()
      ? this.sheetIds()
      : this.rows()
          .filter((row) => row.state === 'ACTIVE' && row.card)
          .map((row) => row.card!.id);
    if (!ids.length) {
      return;
    }
    if (ids.length > SHEET_MAX) {
      this.error.set(`Une planche compte ${SHEET_MAX} cartes au plus : réduisez la sélection.`);
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    try {
      saveBlob(await this.cards.sheet(ids), 'planche-cartes.pdf', this.document);
    } catch (error) {
      this.error.set(cashError(error));
    } finally {
      this.busy.set(false);
    }
  }
}
