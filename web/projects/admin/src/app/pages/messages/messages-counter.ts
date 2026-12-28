import { HttpClient } from '@angular/common/http';
import { DestroyRef, Injectable, effect, inject, signal, untracked } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter, firstValueFrom } from 'rxjs';
import { CashService } from '../cash/cash.service';

/**
 * Compteurs du backoffice (`/api/admin/counters`) : messages « Nouveau », pastille de « Messages » (SPEC 009, FR-009),
 * et dépenses à valider, pastille de « Caisse » pour l'administrateur (SPEC 026, FR-003). Relus à chaque navigation et
 * toutes les 60 secondes ; `null` tant qu'ils sont inconnus (ou pour qui n'y a pas droit : l'API omet le champ).
 */
@Injectable({ providedIn: 'root' })
export class MessagesCounter {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private timer: ReturnType<typeof setInterval> | null = null;

  readonly unread = signal<number | null>(null);
  readonly pendingExpenses = signal<number | null>(null);

  constructor() {
    // Une dépense validée ou saisie sans changer de page met la pastille à jour (SPEC 030, FR-004).
    const cash = inject(CashService);
    effect(() => {
      if (cash.changes() > 0 && untracked(() => this.timer !== null)) {
        void untracked(() => this.refresh());
      }
    });
  }

  /** Démarre le suivi (une seule fois) pour un compte qui lit les messages. */
  start(): void {
    if (this.timer !== null) {
      return;
    }
    void this.refresh();
    this.timer = setInterval(() => void this.refresh(), 60_000);
    const subscription = this.router.events
      .pipe(filter((event) => event instanceof NavigationEnd))
      .subscribe(() => void this.refresh());
    this.destroyRef.onDestroy(() => {
      subscription.unsubscribe();
      this.stop();
    });
  }

  stop(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.unread.set(null);
    this.pendingExpenses.set(null);
  }

  async refresh(): Promise<void> {
    try {
      const counters = await firstValueFrom(
        this.http.get<{ unreadMessages?: number; pendingExpenses?: number }>('/api/admin/counters'),
      );
      this.unread.set(counters.unreadMessages ?? null);
      this.pendingExpenses.set(counters.pendingExpenses ?? null);
    } catch {
      // Le compteur est un confort : en cas d'échec, on garde la dernière valeur connue.
    }
  }
}
