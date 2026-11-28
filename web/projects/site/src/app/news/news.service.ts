import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Language } from '../language';
import { URL_API } from '../settings/settings.service';
import { NewsCard, NewsPage } from './news.models';

/** Lecture des actualités publiques ; la réponse du rendu serveur est reprise par le navigateur (cache de transfert). */
@Injectable({ providedIn: 'root' })
export class NewsService {
  private readonly http = inject(HttpClient);
  private readonly base = inject(URL_API);

  /** Les 3 dernières actualités en ligne (FR-002). */
  latest(language: Language): Observable<NewsCard[]> {
    return this.http.get<NewsCard[]>(`${this.base}/api/public/news`, {
      params: { lang: language, limit: '3' },
      transferCache: true,
    });
  }

  page(slug: string, language: Language): Observable<NewsPage> {
    return this.http.get<NewsPage>(`${this.base}/api/public/news/${encodeURIComponent(slug)}`, {
      params: { lang: language },
      transferCache: true,
    });
  }
}
