package mr.cjd.site.medias.domaine;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.HashSet;
import java.util.regex.Pattern;
import mr.cjd.site.medias.api.StockageMedias;
import mr.cjd.site.medias.infra.MediaRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Nettoyage nocturne (R-10, FR-016) : un média que plus aucun contenu n'utilise est supprimé, avec ses fichiers, après
 * 30 jours ; réutilisé avant l'échéance, son délai repart de zéro. Même passage : suppression des fichiers orphelins
 * (sans ligne en base) — <b>uniquement</b> sous les dossiers que gère ce module, jamais ailleurs (le logo de la SPEC 002
 * vit sous {@code logo/}). Une seule instance d'API en V1 : pas de verrou partagé (ShedLock viendra avec Kubernetes).
 */
@Component
public class NettoyageMedias {

    private static final Logger JOURNAL = LoggerFactory.getLogger(NettoyageMedias.class);

    /** Clés gérées par ce module : {@code {aaaa}/{mm}/fichier} et {@code prive/{aaaa}/{mm}/fichier}. */
    private static final Pattern CLE_GEREE = Pattern.compile("^(prive/)?\\d{4}/\\d{2}/[^/]+$");

    /** Un fichier trop récent peut appartenir à un envoi encore en cours : on ne le balaie pas. */
    private static final Duration AGE_MIN_ORPHELIN = Duration.ofDays(1);

    private final MediaRepository medias;
    private final MediasService service;
    private final StockageMedias stockage;
    private final ClesStockage cles;
    private final Clock horloge;
    private final Duration delai;
    private final TransactionTemplate transaction;

    NettoyageMedias(
            MediaRepository medias,
            MediasService service,
            StockageMedias stockage,
            ClesStockage cles,
            Clock horloge,
            @Value("${cjd.medias.delai-nettoyage}") Duration delai,
            PlatformTransactionManager gestionnaire) {
        this.medias = medias;
        this.service = service;
        this.stockage = stockage;
        this.cles = cles;
        this.horloge = horloge;
        this.delai = delai;
        this.transaction = new TransactionTemplate(gestionnaire);
    }

    /** Chaque nuit à 03 h 30, après la sauvegarde de 03 h 00. */
    @Scheduled(cron = "0 30 3 * * *", zone = "Africa/Nouakchott")
    public void nettoyerChaqueNuit() {
        executer(horloge.instant());
    }

    /**
     * Un passage complet à l'instant donné (testable sans toucher à l'horloge). Chaque média a sa propre transaction :
     * l'échec de l'un n'annule ni ne bloque les autres.
     */
    public void executer(Instant maintenant) {
        for (var id : medias.findAll().stream().map(Media::getId).toList()) {
            try {
                transaction.executeWithoutResult(statut -> traiter(id, maintenant));
            } catch (RuntimeException e) {
                JOURNAL.error("Nettoyage du média {} impossible, repris la nuit suivante", id, e);
            }
        }
        balayerLesOrphelins(maintenant);
    }

    private void traiter(java.util.UUID id, Instant maintenant) {
        var media = medias.findById(id).orElse(null);
        if (media == null) {
            return;
        }
        if (!service.usagesDe(media.getId()).isEmpty()) {
            media.marquerUtilise(); // réutilisé avant l'échéance : le délai est annulé
        } else if (media.getInutiliseDepuis() == null) {
            media.marquerInutilise(maintenant);
        } else if (!media.getInutiliseDepuis().plus(delai).isAfter(maintenant)) {
            service.supprimerDefinitivement(media, null, "media.nettoye");
        }
    }

    private void balayerLesOrphelins(Instant maintenant) {
        var connus = new HashSet<String>();
        for (var media : medias.findAll()) {
            if (media.getCleOriginal() != null) {
                connus.add(media.getCleOriginal());
            }
            if (!media.estSvg()) {
                connus.add(cles.apercu(media.getId(), media.getCreatedAt()));
            }
            media.getVariantes().forEach(v -> connus.add(v.cle()));
        }
        for (var fichier : stockage.lister("")) {
            if (!CLE_GEREE.matcher(fichier.cle()).matches() || connus.contains(fichier.cle())) {
                continue; // hors de notre périmètre (ex. logo/…), ou fichier légitime
            }
            if (fichier.modifieLe().plus(AGE_MIN_ORPHELIN).isAfter(maintenant)) {
                continue;
            }
            try {
                stockage.supprimer(fichier.cle());
                JOURNAL.info("Fichier orphelin supprimé : {}", fichier.cle());
            } catch (RuntimeException e) {
                JOURNAL.warn("Fichier orphelin non supprimé : {}", fichier.cle(), e);
            }
        }
    }
}
