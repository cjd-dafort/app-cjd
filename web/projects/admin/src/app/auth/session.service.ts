import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ConnexionReussie, Moi } from './auth.models';

/**
 * Session du backoffice. L'API reste la seule autorité : l'état local sert à l'affichage et aux gardes de route.
 */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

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

  /** Demande un lien par e-mail : de connexion, ou de réinitialisation (« Mot de passe oublié ? »). */
  async demanderLien(email: string, motif: 'CONNEXION' | 'REINITIALISATION' = 'CONNEXION'): Promise<void> {
    await firstValueFrom(this.http.post('/api/auth/lien', motif === 'CONNEXION' ? { email } : { email, motif }));
  }

  /** Connexion par e-mail et mot de passe ; l'API ouvre la session. */
  async connecter(email: string, motDePasse: string): Promise<ConnexionReussie> {
    const reponse = await firstValueFrom(
      this.http.post<ConnexionReussie>('/api/auth/connexion', { email, motDePasse }),
    );
    this.utilisateur.set(reponse.utilisateur);
    this.chargee.set(true);
    return reponse;
  }

  /** Définit ou change son mot de passe ; la session reste ouverte. */
  async changerMotDePasse(motDePasse: string): Promise<void> {
    await firstValueFrom(this.http.put('/api/auth/moi/mot-de-passe', { motDePasse }));
    const actuel = this.utilisateur();
    if (actuel) {
      this.utilisateur.set({ ...actuel, aMotDePasse: true });
    }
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

  /**
   * Se déconnecte : l'API détruit la session. Quoi qu'il arrive (même si la session était déjà expirée), l'état
   * local est vidé et l'on revient à l'écran de connexion.
   */
  async deconnecter(): Promise<void> {
    try {
      await firstValueFrom(this.http.post('/api/auth/deconnexion', {}));
    } catch {
      // Session déjà fermée côté serveur : rien d'autre à faire.
    } finally {
      this.utilisateur.set(null);
      this.accesRefuse.set(null);
      await this.router.navigateByUrl('/connexion');
    }
  }
}

