import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ValueBatch, AdminSetting, AdminSettings, SaveResult } from './settings.models';

/** Appels des paramètres du site (réservés aux administrateurs côté API). */
@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly http = inject(HttpClient);

  /** Nombre de champs obligatoires à compléter, tenu à jour après chaque lecture ou enregistrement. */
  readonly fieldsToComplete = signal<number | null>(null);

  async read(): Promise<AdminSettings> {
    const settings = await firstValueFrom(this.http.get<AdminSettings>('/api/admin/settings'));
    this.fieldsToComplete.set(settings.fieldsToComplete);
    return settings;
  }

  /** Compteur seul, pour l'accueil : une erreur laisse simplement le badge absent. */
  async summary(): Promise<void> {
    try {
      const { fieldsToComplete } = await firstValueFrom(
        this.http.get<{ fieldsToComplete: number }>('/api/admin/settings/summary'),
      );
      this.fieldsToComplete.set(fieldsToComplete);
    } catch {
      this.fieldsToComplete.set(null);
    }
  }

  async save(values: ValueBatch): Promise<SaveResult> {
    const result = await firstValueFrom(
      this.http.put<SaveResult>('/api/admin/settings', { values }),
    );
    this.fieldsToComplete.set(result.fieldsToComplete);
    return result;
  }

  /** Remplace le logo (PNG ou JPEG, 2 Mo au plus) ; l'API le vérifie et le réencode. */
  async uploadLogo(file: File): Promise<AdminSetting> {
    const body = new FormData();
    body.append('file', file, file.name);
    return firstValueFrom(this.http.post<AdminSetting>('/api/admin/settings/logo', body));
  }
}
