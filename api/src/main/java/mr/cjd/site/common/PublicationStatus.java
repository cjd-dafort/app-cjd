package mr.cjd.site.common;

/**
 * État de publication d'un contenu éditorial (spec technique §3.4). {@code PROGRAMME}, propre aux actualités, sera
 * ajouté par la SPEC 010.
 */
public enum PublicationStatus {
    /** Jamais publié. */
    DRAFT,
    /** Version publiée, sans modification en attente. */
    PUBLISHED,
    /** Version de travail différente de la version publiée. */
    PUBLISHED_MODIFIED
}
