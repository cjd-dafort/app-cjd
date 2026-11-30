package mr.cjd.site.common;

/**
 * État de publication d'un contenu éditorial (spec technique §3.4). {@code SCHEDULED} est propre aux actualités
 * (SPEC 010).
 */
public enum PublicationStatus {
    /** Jamais publié. */
    DRAFT,
    /** Version publiée, sans modification en attente. */
    PUBLISHED,
    /** Version de travail différente de la version publiée. */
    PUBLISHED_MODIFIED,
    /** Jamais publié, programmé pour une date : publié seul à ce moment (actualités, SPEC 010). */
    SCHEDULED
}
