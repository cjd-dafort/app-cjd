package mr.cjd.site.commun;

/**
 * État de publication d'un contenu éditorial (spec technique §3.4). {@code PROGRAMME}, propre aux actualités, sera
 * ajouté par la SPEC 010.
 */
public enum StatutPublication {
    /** Jamais publié. */
    BROUILLON,
    /** Version publiée, sans modification en attente. */
    PUBLIE,
    /** Version de travail différente de la version publiée. */
    PUBLIE_MODIFIE
}
