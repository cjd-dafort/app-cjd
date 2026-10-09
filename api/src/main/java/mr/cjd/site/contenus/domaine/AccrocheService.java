package mr.cjd.site.contenus.domaine;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.auth.api.NomsUtilisateurs;
import mr.cjd.site.commun.ActiviteEffectuee;
import mr.cjd.site.commun.ErreurApi;
import mr.cjd.site.commun.ErreurApi.ErreurChamp;
import mr.cjd.site.commun.Langue;
import mr.cjd.site.contenus.api.AccrocheApi;
import mr.cjd.site.contenus.api.AffichageAccroche;
import mr.cjd.site.contenus.infra.AccrocheRepository;
import mr.cjd.site.contenus.infra.CacheAccroche;
import mr.cjd.site.contenus.infra.JetonApercu;
import mr.cjd.site.medias.api.ImagePublique;
import mr.cjd.site.medias.api.MediasApi;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Cycle Enregistrer / Aperçu / Publier de l'accroche de la page d'accueil (SPEC 004). */
@Service
public class AccrocheService implements AccrocheApi {

    static final String TYPE = "ACCROCHE";
    static final String LIBELLE_ENREGISTREE = "Accroche de la page d'accueil : version de travail enregistrée";
    static final String LIBELLE_PUBLIEE = "Accroche de la page d'accueil : publiée";
    static final String CHAMP_PHOTO = "photoId";
    static final String EMPLACEMENT_PHOTO = "ACCROCHE";
    static final String MESSAGE_CONFLIT = "Une autre personne a modifié l'accroche. Rechargez la page.";

    /** Lien d'aperçu : l'adresse complète et l'instant où elle cesse de fonctionner. */
    public record LienApercu(String url, Instant expireLe) {}

    private final AccrocheRepository accroche;
    private final CacheAccroche cache;
    private final JetonApercu jetons;
    private final MediasApi medias;
    private final NomsUtilisateurs noms;
    private final JdbcClient jdbc;
    private final ApplicationEventPublisher evenements;
    private final Clock horloge;
    private final String urlSite;

    AccrocheService(
            AccrocheRepository accroche,
            CacheAccroche cache,
            JetonApercu jetons,
            MediasApi medias,
            NomsUtilisateurs noms,
            JdbcClient jdbc,
            ApplicationEventPublisher evenements,
            Clock horloge,
            @Value("${cjd.site-url}") String urlSite) {
        this.accroche = accroche;
        this.cache = cache;
        this.jetons = jetons;
        this.medias = medias;
        this.noms = noms;
        this.jdbc = jdbc;
        this.evenements = evenements;
        this.horloge = horloge;
        this.urlSite = urlSite.endsWith("/") ? urlSite.substring(0, urlSite.length() - 1) : urlSite;
    }

    @Transactional(readOnly = true)
    public Accroche lire() {
        return accroche.lireUnique();
    }

    /**
     * Enregistre la version de travail ; le site ne change pas. Atomique : une seule erreur et rien n'est écrit (FR-014).
     * Chaque enregistrement accepté, modifié ou non, est inscrit au journal (SC-006).
     */
    @Transactional
    public Accroche enregistrer(int version, ContenuAccroche brut, UUID acteur) {
        var courante = accroche.lireUnique();
        verifierVersion(courante, version);
        var normalisation = ValidationAccroche.normaliser(brut);
        var erreurs = new java.util.ArrayList<>(normalisation.erreurs());
        erreurs.addAll(verifierPhoto(normalisation.contenu().photoId()));
        exiger(erreurs);
        courante.enregistrerBrouillon(normalisation.contenu(), acteur, maintenant());
        var enregistree = sauvegarder(courante);
        tracer(acteur, "accroche.enregistree", LIBELLE_ENREGISTREE);
        return enregistree;
    }

    /**
     * Remplace la version publiée par la version de travail, dans une transaction, vide le cache public après validation
     * et journalise. Refusée tant que les champs français ne sont pas complets (FR-017).
     */
    @Transactional
    public Accroche publier(int version, UUID acteur) {
        var courante = accroche.lireUnique();
        verifierVersion(courante, version);
        if (!courante.aUnBrouillon()) {
            throw new ErreurApi(HttpStatus.CONFLICT, "Rien à publier", "Aucune modification à publier");
        }
        var normalisation = ValidationAccroche.normaliser(courante.versionDeTravail());
        var erreurs = new java.util.ArrayList<>(normalisation.erreurs());
        erreurs.addAll(ValidationAccroche.pourPublication(normalisation.contenu()));
        erreurs.addAll(verifierPhoto(normalisation.contenu().photoId()));
        erreurs.addAll(verifierPhotoPourPublier(normalisation.contenu().photoId()));
        exiger(erreurs);
        courante.publier(acteur, maintenant());
        var publiee = sauvegarder(courante);
        evenements.publishEvent(new AccrochePubliee());
        tracer(acteur, "accroche.publiee", LIBELLE_PUBLIEE);
        return publiee;
    }

    /** Adresse d'aperçu de la version de travail, dans la langue demandée, avec un jeton court (R-04). */
    public LienApercu lienApercu(Langue langue) {
        var expiration = jetons.expirationDepuisMaintenant();
        return new LienApercu(urlSite + "/" + langue.code() + "?apercu=" + jetons.creer(expiration), expiration);
    }

    @Override
    @Transactional(readOnly = true)
    public AffichageAccroche affichage(Langue langue, String jetonApercu) {
        if (jetonApercu != null && jetons.verifier(jetonApercu)) {
            return construire(accroche.lireUnique().versionDeTravail(), langue, true); // jamais en cache
        }
        return cache.lire(langue, () -> construire(accroche.lireUnique().contenuPublie(), langue, false));
    }

    private AffichageAccroche construire(ContenuAccroche contenu, Langue langue, boolean apercu) {
        return new AffichageAccroche(
                contenu.titre().pour(langue),
                contenu.motValeur().pour(langue),
                contenu.intro().pour(langue),
                contenu.bouton1().pour(langue),
                contenu.bouton2().pour(langue),
                photo(contenu.photoId(), langue),
                apercu);
    }

    /**
     * L'image prête à afficher, ou {@code null} sans photo ou si le média a disparu (jamais d'image cassée). L'existence
     * est vérifiée d'abord : une exception de {@code MediasApi.image} marquerait la transaction de lecture « à annuler »,
     * même rattrapée, et la réponse publique deviendrait une erreur 500.
     */
    private ImagePublique photo(UUID photoId, Langue langue) {
        if (photoId == null || medias.emplacementDe(photoId).isEmpty()) {
            return null;
        }
        return medias.image(photoId, langue);
    }

    /** La photo choisie existe et est prévue pour l'accroche (format 3:2, FR-008). Le brouillon peut rester sans photo. */
    private List<ErreurChamp> verifierPhoto(UUID photoId) {
        if (photoId == null) {
            return List.of();
        }
        var emplacement = medias.emplacementDe(photoId);
        if (emplacement.isEmpty()) {
            return List.of(new ErreurChamp(CHAMP_PHOTO, "Photo inconnue"));
        }
        if (!EMPLACEMENT_PHOTO.equals(emplacement.get())) {
            return List.of(new ErreurChamp(CHAMP_PHOTO, "Cette photo n'est pas prévue pour l'accroche"));
        }
        return List.of();
    }

    /** Pour publier : une photo, avec sa description française (SPEC 003, FR-009) et sa description arabe (FR-017). */
    private List<ErreurChamp> verifierPhotoPourPublier(UUID photoId) {
        if (photoId == null) {
            return List.of(new ErreurChamp(CHAMP_PHOTO, "Choisissez une photo pour publier"));
        }
        if (medias.emplacementDe(photoId).isEmpty()) {
            return List.of(); // déjà signalée par verifierPhoto
        }
        var erreurs = new java.util.ArrayList<ErreurChamp>();
        if (!medias.sansDescriptionFr(List.of(photoId)).isEmpty()) {
            erreurs.add(new ErreurChamp(CHAMP_PHOTO, "Description française manquante"));
        } else if (medias.image(photoId, Langue.AR).altAbsente()) {
            erreurs.add(new ErreurChamp(CHAMP_PHOTO, "Description arabe manquante"));
        }
        return erreurs;
    }

    /** Instant tronqué à la microseconde, précision de la base : la réponse reflète ce qui sera relu. */
    private Instant maintenant() {
        return horloge.instant().truncatedTo(java.time.temporal.ChronoUnit.MICROS);
    }

    private Accroche sauvegarder(Accroche courante) {
        try {
            return accroche.saveAndFlush(courante);
        } catch (OptimisticLockingFailureException e) {
            throw conflit(); // deux enregistrements simultanés : le second est refusé (FR-016)
        }
    }

    private void verifierVersion(Accroche courante, int version) {
        if (courante.getVersion() != version) {
            throw conflit();
        }
    }

    /**
     * 409 avec l'auteur et l'heure de la dernière modification, lus **en base** (et non dans l'entité, périmée quand
     * l'enregistrement concurrent vient de gagner).
     */
    private ErreurApi conflit() {
        var ligne = jdbc.sql("select modifie_par, modifie_le from accroche where id = 1")
                .query((rs, n) -> new Object[] {rs.getObject("modifie_par", UUID.class), rs.getTimestamp("modifie_le")})
                .single();
        var auteur = (UUID) ligne[0];
        var nom = auteur == null ? null : noms.noms(List.of(auteur)).get(auteur);
        var quand = ligne[1] == null
                ? null
                : ((java.sql.Timestamp) ligne[1]).toInstant().toString();
        return new ErreurApi(HttpStatus.CONFLICT, "Conflit de version", MESSAGE_CONFLIT)
                .avec("modifiePar", nom)
                .avec("modifieLe", quand);
    }

    private static void exiger(List<ErreurChamp> erreurs) {
        if (!erreurs.isEmpty()) {
            throw new ErreurApi(
                    HttpStatus.UNPROCESSABLE_CONTENT,
                    "Saisie invalide",
                    "Certains champs sont invalides ; rien n'a été enregistré.",
                    null,
                    erreurs);
        }
    }

    private void tracer(UUID acteur, String action, String libelle) {
        evenements.publishEvent(new ActiviteEffectuee(
                acteur, action, TYPE, String.valueOf(AccrocheRepository.ID), libelle, maintenant()));
    }
}
