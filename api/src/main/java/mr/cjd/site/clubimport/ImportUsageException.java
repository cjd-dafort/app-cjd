package mr.cjd.site.clubimport;

/** Dossier, fichier, colonne ou décision inutilisable (code 1). Le message ne cite jamais une valeur de cellule. */
class ImportUsageException extends RuntimeException {

    ImportUsageException(String message) {
        super(message);
    }
}
