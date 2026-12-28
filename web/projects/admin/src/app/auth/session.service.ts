import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { LeaveConfirm } from '../shared/leave-confirm';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { LoginSucceeded, Me } from './auth.models';

/**
 * Session du backoffice. L'API reste la seule autorité : l'état local sert à l'affichage et aux gardes de route.
 */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly leaveConfirm = inject(LeaveConfirm);

  readonly user = signal<Me | null>(null);
  readonly loaded = signal(false);
  readonly isAdmin = computed(() => this.user()?.role === 'ADMIN');
  /** Message à afficher quand l'API répond 403 (voir l'intercepteur). */
  readonly accessRefused = signal<string | null>(null);

  /** Vrai après « Se déconnecter » : l'écran de connexion le dit. */
  readonly signedOut = signal(false);

  private loading: Promise<void> | null = null;

  /**
   * Interroge la session au démarrage. Cet appel pose aussi le cookie XSRF-TOKEN ; un 401 signifie « non connecté »
   * et n'est pas une erreur (R-09). Un seul appel par chargement de l'application : l'initialiseur le lance sans
   * l'attendre (le routeur démarre et télécharge l'écran en parallèle, T061), les gardes et les envois l'attendent.
   */
  load(): Promise<void> {
    return (this.loading ??= this.fetchSession());
  }

  /** Relit la session : le lien a pu être ouvert dans un autre onglet (SPEC 031, R5). */
  refresh(): Promise<void> {
    this.loading = null;
    this.user.set(null); // le cookie a pu changer de compte dans un autre onglet
    return this.load();
  }

  private async fetchSession(): Promise<void> {
    let me: Me | null = null;
    try {
      me = await firstValueFrom(this.http.get<Me>('/api/auth/me'));
    } catch (error) {
      // Réseau coupé (statut 0) : le prochain appel réessaiera, sinon aucun cookie XSRF-TOKEN avant un rechargement.
      if (error instanceof HttpErrorResponse && error.status === 0) {
        this.loading = null;
      }
    } finally {
      // Une connexion ouverte entre-temps (`connect`, `consumeLink`) n'est pas écrasée par une réponse plus ancienne.
      if (!this.user()) {
        this.user.set(me);
      }
      this.loaded.set(true);
    }
  }

  /** Demande un lien par e-mail : de connexion, ou de réinitialisation (« Mot de passe oublié ? »). */
  async requestLink(email: string, reason: 'LOGIN' | 'PASSWORD_RESET' = 'LOGIN'): Promise<void> {
    await this.load(); // cookie XSRF-TOKEN posé avant l'envoi
    await firstValueFrom(
      this.http.post('/api/auth/link', reason === 'LOGIN' ? { email } : { email, reason }),
    );
  }

  /** Connexion par e-mail et mot de passe ; l'API ouvre la session. */
  async connect(email: string, password: string): Promise<LoginSucceeded> {
    await this.load(); // cookie XSRF-TOKEN posé avant l'envoi
    const response = await firstValueFrom(
      this.http.post<LoginSucceeded>('/api/auth/login', { email, password }),
    );
    this.user.set(response.user);
    this.loaded.set(true);
    this.signedOut.set(false);
    return response;
  }

  /** Définit ou change son mot de passe ; la session reste ouverte. */
  async changePassword(password: string): Promise<void> {
    await firstValueFrom(this.http.put('/api/auth/me/password', { password }));
    const current = this.user();
    if (current) {
      this.user.set({ ...current, hasPassword: true });
    }
  }

  /** Remplace l'utilisateur courant (ex. après modification du nom) : avatar et menus suivent. */
  replaceUser(me: Me): void {
    this.user.set(me);
  }

  /** Consomme le lien reçu par e-mail ; l'API ouvre la session sur cet appareil. */
  async consumeLink(token: string): Promise<LoginSucceeded> {
    await this.load(); // cookie XSRF-TOKEN posé avant l'envoi
    const response = await firstValueFrom(
      this.http.post<LoginSucceeded>(`/api/auth/link/${encodeURIComponent(token)}`, {}),
    );
    this.user.set(response.user);
    this.loaded.set(true);
    this.signedOut.set(false);
    return response;
  }

  /**
   * Se déconnecte : l'API détruit la session. Quoi qu'il arrive (même si la session était déjà expirée), l'état
   * local est vidé et l'on revient à l'écran de connexion.
   */
  async logout(): Promise<void> {
    // Une saisie en cours se perdrait : même question qu'en quittant l'écran (SPEC 011.3, FR-005).
    if (this.leaveConfirm.unsavedAnywhere() && !(await this.leaveConfirm.ask())) {
      return;
    }
    let confirmed = true;
    try {
      await firstValueFrom(this.http.post('/api/auth/deconnexion', {}));
    } catch (error) {
      // Session déjà fermée côté serveur (401) : rien d'autre à faire. Autre échec : ne rien affirmer.
      confirmed = error instanceof HttpErrorResponse && error.status === 401;
    } finally {
      this.user.set(null);
      this.accessRefused.set(null);
      this.signedOut.set(confirmed);
      await this.router.navigateByUrl('/login');
    }
  }
}
