import { Media, UiNewsCardContent, actionWhere } from 'ui';
import { publicImageOf } from '../actions/action-content';
import { Language, NewsAdmin, instantToLocal } from './news.models';

export type Mode = 'DRAFT' | 'SCHEDULED' | 'PUBLISHED';

type Pair = { fr: string; ar: string };

/** Valeurs de l'écran d'édition d'une actualité (SPEC 010.2). */
export interface NewsValues {
  displayDate: string;
  scheduledFor: string;
  title: Pair;
  summary: Pair;
  body: Pair;
}

const filled = (text: string) => text.trim() !== '';

/**
 * Raison du blocage du bouton principal, ou `null` (FR-003). Un brouillon ne demande que le titre français ;
 * « Programmé » et « Publié » demandent aussi le résumé, le texte et la photo (FR-001, FR-002).
 */
export function blockedReason(
  values: NewsValues,
  mode: Mode,
  hasPhoto: boolean,
  hasSomethingToDo: boolean,
): string | null {
  if (!filled(values.title.fr)) {
    return 'Titre manquant';
  }
  if (mode !== 'DRAFT') {
    if (!filled(values.summary.fr) || !filled(values.body.fr)) {
      return 'Français incomplet';
    }
    if (!hasPhoto) {
      return 'Photo manquante';
    }
  }
  return hasSomethingToDo ? null : 'Aucune modification';
}

export function complete(values: NewsValues, language: Language): boolean {
  return [values.title, values.summary, values.body].every((text) => filled(text[language]));
}

/** Mode correspondant au statut enregistré. */
export function modeOf(news: NewsAdmin | null): Mode {
  if (!news || news.status === 'DRAFT') {
    return 'DRAFT';
  }
  return news.status === 'SCHEDULED' ? 'SCHEDULED' : 'PUBLISHED';
}

export function valuesOf(news: NewsAdmin): NewsValues {
  const w = news.working;
  const pair = (text: { fr: string | null; ar: string | null }) => ({
    fr: text.fr ?? '',
    ar: text.ar ?? '',
  });
  return {
    displayDate: w.displayDate ?? '',
    scheduledFor: news.scheduledFor ? instantToLocal(news.scheduledFor) : '',
    title: pair(w.title),
    summary: pair(w.summary),
    body: pair(w.body),
  };
}

/** Saisie comparable à l'enregistré, avec le même nettoyage que l'API. */
export function fingerprint(values: NewsValues, coverId: string | null, mode: Mode): string {
  const line = (text: Pair) => [text.fr, text.ar].map((t) => t.trim().replace(/\s+/g, ' '));
  return JSON.stringify([
    mode,
    coverId,
    values.displayDate,
    mode === 'SCHEDULED' ? values.scheduledFor : '',
    line(values.title),
    line(values.summary),
    [values.body.fr.trim(), values.body.ar.trim()],
  ]);
}

const PLACEHOLDERS = {
  fr: { title: '[Titre]', summary: '[Résumé]', date: '[Date]' },
  ar: { title: '[العنوان]', summary: '[الملخص]', date: '[التاريخ]' },
};

/** Carte du site pour la saisie en cours, dans la langue de l'onglet (US1-1). */
export function previewCard(
  values: NewsValues,
  media: Media | null,
  language: Language,
): UiNewsCardContent {
  const empty = PLACEHOLDERS[language];
  return {
    isoDate: values.displayDate,
    date: actionWhere(null, values.displayDate || null, language) || empty.date,
    title: values.title[language].trim() || empty.title,
    summary: values.summary[language].trim() || empty.summary,
    cover: media ? publicImageOf(media, language) : null,
  };
}
