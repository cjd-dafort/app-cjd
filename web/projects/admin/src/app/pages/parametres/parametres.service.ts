import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  LotValeurs,
  ParametreAdmin,
  ParametresAdmin,
  ResultatEnregistrement,
} from './parametres.models';

/** Appels des paramètres du site (réservés aux administrateurs côté API). */
@Injectable({ providedIn: 'root' })
export class ParametresService {
  private readonly http = inject(HttpClient);

  /** Nombre de champs obligatoires à compléter, tenu à jour après chaque lecture ou enregistrement. */
  readonly champsACompleter = signal<number | null>(null);

  async lire(): Promise<ParametresAdmin> {
    const parametres = await firstValueFrom(
      this.http.get<ParametresAdmin>('/api/admin/parametres'),
    );
    this.champsACompleter.set(parametres.champsACompleter);
    return parametres;
  }

  /** Compteur seul, pour l'accueil : une erreur laisse simplement le badge absent. */
  async resume(): Promise<void> {
    try {
      const { champsACompleter } = await firstValueFrom(
        this.http.get<{ champsACompleter: number }>('/api/admin/parametres/resume'),
      );
      this.champsACompleter.set(champsACompleter);
    } catch {
      this.champsACompleter.set(null);
    }
  }

  async enregistrer(valeurs: LotValeurs): Promise<ResultatEnregistrement> {
    const resultat = await firstValueFrom(
      this.http.put<ResultatEnregistrement>('/api/admin/parametres', { valeurs }),
    );
    this.champsACompleter.set(resultat.champsACompleter);
    return resultat;
  }

  /** Remplace le logo (PNG ou JPEG, 2 Mo au plus) ; l'API le vérifie et le réencode. */
  async televerserLogo(fichier: File): Promise<ParametreAdmin> {
    const corps = new FormData();
    corps.append('fichier', fichier, fichier.name);
    return firstValueFrom(this.http.post<ParametreAdmin>('/api/admin/parametres/logo', corps));
  }
}
