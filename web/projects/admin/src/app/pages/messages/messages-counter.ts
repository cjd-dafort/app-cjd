import { HttpClient } from '@angular/common/http';
import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter, firstValueFrom } from 'rxjs';

/**
 * Nombre de messages « Nouveau » : pastille de l'onglet « Messages » (SPEC 009, FR-009). Relu à chaque navigation et
 * toutes les 60 secondes ; `null` tant qu'il est inconnu (ou pour qui n'a pas accès aux messages).
 */
@Injectable({ providedIn: 'root' })
export class MessagesCounter {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private timer: ReturnType<typeof setInterval> | null = null;

  readonly unread = signal<number | null>(null);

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
  }

  async refresh(): Promise<void> {
    try {
      const counters = await firstValueFrom(
        this.http.get<{ unreadMessages?: number }>('/api/admin/counters'),
      );
      this.unread.set(counters.unreadMessages ?? null);
    } catch {
      // Le compteur est un confort : en cas d'échec, on garde la dernière valeur connue.
    }
  }
}
