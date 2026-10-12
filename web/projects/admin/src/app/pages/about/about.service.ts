import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AboutAdmin, AboutInput } from './about.models';

/** Lecture (administrateurs et éditeurs) et enregistrement (administrateurs) de « Qui sommes-nous ». */
@Injectable({ providedIn: 'root' })
export class AboutService {
  private readonly http = inject(HttpClient);

  read(): Promise<AboutAdmin> {
    return firstValueFrom(this.http.get<AboutAdmin>('/api/admin/about'));
  }

  save(input: AboutInput): Promise<AboutAdmin> {
    return firstValueFrom(this.http.put<AboutAdmin>('/api/admin/about', input));
  }
}
