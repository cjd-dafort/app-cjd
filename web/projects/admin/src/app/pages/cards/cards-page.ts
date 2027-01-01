import { DOCUMENT } from '@angular/common';
import {
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
  viewChild,
  effect,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiAvatar, UiDueStatusPill, UiIcon } from 'ui';
import { CardsDesktop } from './cards-desktop';
import { cardsList } from './cards-list';
import { cashError } from '../cash/cash.service';
import {
  CATEGORY_LABELS,
  DueStatus,
  MemberCategory,
  currentFiscalYear,
  initials,
} from '../dues/dues.models';
import { DuesService } from '../dues/dues.service';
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
  hasPhoto: boolean;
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
 * carte pour l'exercice en cours, génération des cartes à jour, planche A4 ; liste commune et carte à droite sur
 * ordinateur (SPEC 021.3), compteurs, filtres et écran dédié au téléphone.
 */
@Component({
  selector: 'bo-cards-page',
  imports: [CardsDesktop, RouterLink, UiAvatar, UiDueStatusPill, UiIcon, CardStateBadge],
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
  /** Liste commune (ordinateur) ou liste de liens (téléphone) : le balisage diffère. */
  protected readonly wide = signal(false);

  /** Lecture en cours ou faite : la liste de l'ordinateur l'attend. */
  private pending: Promise<unknown> = Promise.resolve();
  private failure: unknown = null;
  protected readonly list = cardsList(async () => {
    await this.pending;
    if (this.failure) {
      throw this.failure;
    }
    return this.rows();
  });
  private readonly desktop = viewChild(CardsDesktop);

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

  constructor() {
    if (typeof matchMedia === 'function') {
      const query = matchMedia('(min-width: 64rem)');
      this.wide.set(query.matches);
      const listener = (event: { matches: boolean }) => this.wide.set(event.matches);
      query.addEventListener('change', listener);
      inject(DestroyRef).onDestroy(() => query.removeEventListener('change', listener));
    }
    void this.load();
    // Génération annulée depuis le message : la liste suit, même panneau fermé.
    effect(() => {
      if (this.cards.undone()) {
        untracked(() => void this.load());
      }
    });
  }

  load(): Promise<void> {
    const request = this.fetch();
    this.pending = request;
    return request;
  }

  private async fetch(): Promise<void> {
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
            memberNumber: card?.memberNumber ?? m.memberNumber,
            hasPhoto: m.hasPhoto ?? false,
          };
        })
        .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
      this.rows.set(rows);
      this.failure = null;
    } catch (error) {
      this.failure = error;
      this.error.set(cashError(error));
    } finally {
      this.loading.set(false);
    }
  }

  protected async retry(): Promise<void> {
    await this.load();
    await this.list.reload();
  }

  /** Génère une à une les cartes des membres à jour qui n'en ont pas encore (FR-002). */
  async generateAll(chosen?: CardRow[]): Promise<void> {
    const targets = (chosen ?? this.rows()).filter((row) => row.state === 'TO_GENERATE');
    this.error.set(null);
    this.message.set(null);
    if (!targets.length) {
      this.message.set(chosen ? 'Aucune carte à générer dans la sélection' : null);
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
    this.desktop()?.done();
    // La relecture efface les annonces : le résultat est dit ensuite.
    await this.load();
    this.message.set(done ? `${done} ${done > 1 ? 'cartes générées' : 'carte générée'}` : null);
    if (failed.length) {
      this.error.set(`Cartes non générées : ${failed.join(', ')}.`);
    }
  }

  /**
   * Planche A4 (FR-007) : les cartes choisies, sinon toutes les cartes actives ; les cartes bloquées ou révoquées de la
   * sélection sont ignorées (SPEC 021.3).
   */
  async printSheet(chosen?: CardRow[]): Promise<void> {
    const ids = (chosen ?? this.rows())
      .filter((row) => row.state === 'ACTIVE' && row.card)
      .map((row) => row.card!.id);
    this.error.set(null);
    this.message.set(null);
    if (!ids.length) {
      this.message.set('Aucune carte active dans la sélection');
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
      this.message.set(`Planche A4 prête : ${ids.length} ${ids.length > 1 ? 'cartes' : 'carte'}`);
    } catch (error) {
      this.error.set(cashError(error));
    } finally {
      this.busy.set(false);
    }
  }
}
