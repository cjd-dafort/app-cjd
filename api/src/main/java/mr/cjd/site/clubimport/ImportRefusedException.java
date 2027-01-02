package mr.cjd.site.clubimport;

/** Chargement refusé, base inchangée (code 2). Le message est écrit ici, sans donnée du club. */
class ImportRefusedException extends RuntimeException {

    ImportRefusedException(String message) {
        super(message);
    }
}
