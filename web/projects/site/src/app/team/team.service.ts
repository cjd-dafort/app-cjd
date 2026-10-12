import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin } from 'rxjs';
import { map } from 'rxjs/operators';
import { Language } from '../language';
import { URL_API } from '../settings/settings.service';
import { TeamAudience, TeamDisplay, TeamMember, TeamPartner } from './team.models';

/** Lecture publique du bureau, des partenaires et des publics (cache de transfert du rendu serveur). */
@Injectable({ providedIn: 'root' })
export class TeamService {
  private readonly http = inject(HttpClient);
  private readonly base = inject(URL_API);

  read(language: Language): Observable<TeamDisplay> {
    const params = { lang: language };
    return forkJoin({
      members: this.http.get<TeamMember[]>(`${this.base}/api/public/team`, {
        params,
        transferCache: true,
      }),
      partners: this.http.get<TeamPartner[]>(`${this.base}/api/public/partners`, {
        transferCache: true,
      }),
      audiences: this.http.get<TeamAudience[]>(`${this.base}/api/public/audiences`, {
        params,
        transferCache: true,
      }),
    }).pipe(map((display) => display));
  }
}
