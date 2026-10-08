import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ConnexionReussie, Moi } from './auth.models';

/**
 * Session du backoffice. L'API reste la seule autorité : l'état local sert à l'affichage et aux gardes de route.
 */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly http = inject(HttpClient);

  readonly utilisateur = signal<Moi | null>(null);
  readonly chargee = signal(false);
  readonly estAdministrateur = computed(() => this.utilisateur()?.role === 'ADMIN');
  /** Message à afficher quand l'API répond 403 (voir l'intercepteur). */
  readonly accesRefuse = signal<string | null>(null);

  /**
   * Interroge la session au démarrage. Cet appel pose aussi le cookie XSRF-TOKEN ; un 401 signifie « non connecté »
   * et n'est pas une erreur (R-09).
   */
  async charger(): Promise<void> {
    try {
      this.utilisateur.set(await firstValueFrom(this.http.get<Moi>('/api/auth/moi')));
    } catch {
      this.utilisateur.set(null);
    } finally {
      this.chargee.set(true);
    }
  }

  async demanderLien(email: string): Promise<void> {
    await firstValueFrom(this.http.post('/api/auth/lien', { email }));
  }

  /** Consomme le lien reçu par e-mail ; l'API ouvre la session sur cet appareil. */
  async consommerLien(jeton: string): Promise<ConnexionReussie> {
    const reponse = await firstValueFrom(
      this.http.post<ConnexionReussie>(`/api/auth/lien/${encodeURIComponent(jeton)}`, {}),
    );
    this.utilisateur.set(reponse.utilisateur);
    this.chargee.set(true);
    return reponse;
  }
}
