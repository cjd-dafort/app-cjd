package mr.cjd.site.medias.domaine;

import java.time.Clock;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.auth.api.NomsUtilisateurs;
import mr.cjd.site.auth.api.UtilisateurActuel;
import mr.cjd.site.commun.ActiviteEffectuee;
import mr.cjd.site.commun.ErreurApi;
import mr.cjd.site.medias.api.FournisseurUsageMedias;
import mr.cjd.site.medias.api.StockageMedias;
import mr.cjd.site.medias.api.UsageMedia;
import mr.cjd.site.medias.infra.AssainisseurSvg;
import mr.cjd.site.medias.infra.ControleFichier;
import mr.cjd.site.medias.infra.LimiteEnvois;
import mr.cjd.site.medias.infra.MediaRepository;
import mr.cjd.site.medias.infra.TraitementImage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Envoi, lecture, modification et suppression des médias (SPEC 003). */
@Service
public class MediasService {

    private static final Logger JOURNAL = LoggerFactory.getLogger(MediasService.class);

    private final MediaRepository medias;
    private final StockageMedias stockage;
    private final ControleFichier controle;
    private final TraitementImage traitement;
    private final AssainisseurSvg assainisseur;
    private final LimiteEnvois limite;
    private final ClesStockage cles;
    private final ApplicationEventPublisher evenements;
    private final Clock horloge;
    private final NomsUtilisateurs noms;
    private final ObjectProvider<FournisseurUsageMedias> fournisseurs;

    MediasService(
            MediaRepository medias,
            StockageMedias stockage,
            ControleFichier controle,
            TraitementImage traitement,
            AssainisseurSvg assainisseur,
            LimiteEnvois limite,
            ClesStockage cles,
            ApplicationEventPublisher evenements,
            Clock horloge,
            NomsUtilisateurs noms,
            ObjectProvider<FournisseurUsageMedias> fournisseurs) {
        this.medias = medias;
        this.stockage = stockage;
        this.controle = controle;
        this.traitement = traitement;
        this.assainisseur = assainisseur;
        this.limite = limite;
        this.cles = cles;
        this.evenements = evenements;
        this.horloge = horloge;
        this.noms = noms;
        this.fournisseurs = fournisseurs;
    }

    /**
     * Reçoit un fichier : limite d'envois, contrôle du type et des dimensions, traitement, écriture de l'original
     * (privé) puis des versions, enregistrement, journal. Si un fichier ne peut pas être écrit, ceux déjà écrits sont
     * supprimés et l'insertion est annulée : aucun fichier orphelin.
     */
    @Transactional
    public Media envoyer(LecteurFichier lecteur, String nomOrigine, Emplacement emplacement, UtilisateurActuel acteur) {
        if (emplacement.reserveAuxAdministrateurs() && !acteur.administrateur()) {
            throw ErreursMedias.accesReserveAuxAdministrateurs();
        }
        limite.reserver(acteur.id());
        // Le permis est pris AVANT de lire le fichier : des envois en attente ne retiennent pas 15 Mo chacun en
        // mémoire.
        return traitement.exclusif(() -> envoyerSousPermis(lecteur, nomOrigine, emplacement, acteur));
    }

    private Media envoyerSousPermis(
            LecteurFichier lecteur, String nomOrigine, Emplacement emplacement, UtilisateurActuel acteur) {
        byte[] octets;
        try {
            octets = lecteur.lire();
        } catch (java.io.IOException e) {
            throw new ErreurApi(
                    HttpStatus.UNPROCESSABLE_CONTENT, "Fichier illisible", "Le fichier n'a pas pu être lu.");
        }
        var verifie = controle.controler(octets);
        if (verifie.type() == TypeFichier.SVG) {
            if (!emplacement.accepteSvg()) {
                throw ErreursMedias.svgReserveAuxLogos();
            }
            return envoyerSvg(octets, nomOrigine, emplacement, acteur);
        }
        var traitee = traitement.traiter(octets, verifie.type(), emplacement);

        var maintenant = horloge.instant();
        var media = Media.creer(
                assainirNom(nomOrigine),
                verifie.type().typeMime(),
                emplacement,
                traitee.largeur(),
                traitee.hauteur(),
                octets.length,
                null,
                List.of(),
                acteur.id(),
                maintenant);
        medias.saveAndFlush(media); // l'identifiant (UUID v7) n'existe qu'après l'insertion

        var ecrites = new ArrayList<String>();
        try {
            var cleOriginal = cles.original(media.getId(), maintenant, traitee.extensionOriginal());
            stockage.enregistrer(
                    cleOriginal, new java.io.ByteArrayInputStream(traitee.original()), typeOriginal(traitee));
            ecrites.add(cleOriginal);
            var cleApercu = cles.apercu(media.getId(), maintenant);
            stockage.enregistrer(cleApercu, new java.io.ByteArrayInputStream(traitee.apercu()), "image/jpeg");
            ecrites.add(cleApercu);
            var variantes = new ArrayList<VarianteMedia>();
            for (var v : traitee.variantes()) {
                var cle = cles.version(media.getId(), maintenant, 1, v.largeur(), v.format());
                stockage.enregistrer(cle, new java.io.ByteArrayInputStream(v.octets()), typeVersion(v.format()));
                ecrites.add(cle);
                variantes.add(new VarianteMedia(v.largeur(), v.hauteur(), v.format(), cle, v.octets().length));
            }
            media.attacherFichiers(cleOriginal, variantes);
        } catch (RuntimeException e) {
            supprimerFichiers(ecrites);
            throw e;
        }
        evenements.publishEvent(new ActiviteEffectuee(
                acteur.id(),
                "media.envoye",
                "MEDIA",
                media.getId().toString(),
                media.getNomOrigine() + " (" + emplacement.name() + ")",
                maintenant));
        return media;
    }

    /**
     * Modifie les descriptions (et, à la story 3, le recadrage) d'un média. La version envoyée doit être celle du média :
     * sinon quelqu'un d'autre l'a modifié entre-temps (409 avec son nom et l'heure).
     */
    @Transactional
    public Media modifier(UUID id, ModificationMedia modification, UtilisateurActuel acteur) {
        var media = lire(id);
        exigerDroitsSur(media, acteur);
        if (media.getVersion() != modification.version()) {
            throw conflit(media);
        }
        if (modification.avecRecadrage() && media.estSvg()) {
            throw new ErreurApi(
                    HttpStatus.UNPROCESSABLE_CONTENT,
                    "Recadrage impossible",
                    "Un logo vectoriel (SVG) ne se recadre pas.",
                    null,
                    List.of(new ErreurApi.ErreurChamp("recadrage", "Un logo vectoriel (SVG) ne se recadre pas.")));
        }
        if (modification.avecRecadrage() && modification.recadrage() != null) {
            modification.recadrage().valider(media.getEmplacement(), media.getLargeur(), media.getHauteur());
        }
        var erreurs = new ArrayList<ErreurApi.ErreurChamp>();
        var altFr = modification.avecAltFr() ? normaliser(modification.altFr(), "altFr", erreurs) : media.getAltFr();
        var altAr = modification.avecAltAr() ? normaliser(modification.altAr(), "altAr", erreurs) : media.getAltAr();
        if (!erreurs.isEmpty()) {
            throw new ErreurApi(
                    HttpStatus.UNPROCESSABLE_CONTENT,
                    "Description invalide",
                    erreurs.get(0).message(),
                    null,
                    erreurs);
        }
        var maintenant = horloge.instant();
        boolean decrit = !java.util.Objects.equals(altFr, media.getAltFr())
                || !java.util.Objects.equals(altAr, media.getAltAr());
        if (decrit) {
            media.decrire(altFr, altAr, acteur.id(), maintenant);
        }
        boolean recadre = modification.avecRecadrage()
                && !java.util.Objects.equals(modification.recadrage(), media.getRecadrage());
        if (recadre) {
            limite.reserver(acteur.id()); // un recadrage décode l'original : même limite que l'envoi
            traitement.exclusif(() -> {
                appliquerRecadrage(media, modification.recadrage(), acteur, maintenant);
                return null;
            });
        }
        try {
            medias.saveAndFlush(media);
        } catch (org.springframework.orm.ObjectOptimisticLockingFailureException e) {
            throw conflit(lire(id));
        }
        if (recadre) {
            evenements.publishEvent(new ActiviteEffectuee(
                    acteur.id(),
                    "media.recadre",
                    "MEDIA",
                    media.getId().toString(),
                    media.getNomOrigine() + " : recadrage",
                    maintenant));
        }
        if (decrit) {
            evenements.publishEvent(new ActiviteEffectuee(
                    acteur.id(),
                    "media.decrit",
                    "MEDIA",
                    media.getId().toString(),
                    media.getNomOrigine() + " : descriptions",
                    maintenant));
        }
        return media;
    }

    /**
     * Refabrique les versions d'un nouveau recadrage <b>depuis l'original</b> (jamais depuis une ancienne version),
     * sous des noms de révision suivante : un nom de fichier ne désigne jamais deux contenus (FR-007). Les anciennes
     * versions ne sont supprimées qu'une fois la transaction validée ; si elle est annulée, ce sont les nouvelles.
     */
    private void appliquerRecadrage(
            Media media, Recadrage zone, UtilisateurActuel acteur, java.time.Instant maintenant) {
        byte[] original;
        try (var flux = stockage.lire(media.getCleOriginal())) {
            original = flux.readAllBytes();
        } catch (java.io.IOException e) {
            throw new java.io.UncheckedIOException(e);
        }
        var zoneEffective =
                zone != null ? zone : Recadrage.centre(media.getEmplacement(), media.getLargeur(), media.getHauteur());
        var generees = traitement.regenerer(original, zoneEffective);
        int revision = media.getRevision() + 1;
        var anciennes = media.getVariantes().stream().map(VarianteMedia::cle).toList();
        var nouvelles = new ArrayList<VarianteMedia>();
        var ecrites = new ArrayList<String>();
        try {
            for (var v : generees) {
                var cle = cles.version(media.getId(), media.getCreatedAt(), revision, v.largeur(), v.format());
                stockage.enregistrer(cle, new java.io.ByteArrayInputStream(v.octets()), typeVersion(v.format()));
                ecrites.add(cle);
                nouvelles.add(new VarianteMedia(v.largeur(), v.hauteur(), v.format(), cle, v.octets().length));
            }
        } catch (RuntimeException e) {
            supprimerFichiers(ecrites);
            throw e;
        }
        media.recadrer(zone, nouvelles, acteur.id(), maintenant);
        org.springframework.transaction.support.TransactionSynchronizationManager.registerSynchronization(
                new org.springframework.transaction.support.TransactionSynchronization() {
                    @Override
                    public void afterCompletion(int statut) {
                        supprimerFichiers(statut == STATUS_COMMITTED ? anciennes : ecrites);
                    }
                });
    }

    /** Le logo du club relève des paramètres du site : seul un administrateur peut le modifier ou le supprimer. */
    private static void exigerDroitsSur(Media media, UtilisateurActuel acteur) {
        if (media.getEmplacement().reserveAuxAdministrateurs() && !acteur.administrateur()) {
            throw ErreursMedias.accesReserveAuxAdministrateurs();
        }
    }

    private ErreurApi conflit(Media media) {
        var nom = noms.noms(List.of(media.getUpdatedBy())).getOrDefault(media.getUpdatedBy(), "");
        return ErreursMedias.modificationConcurrente(nom, media.getUpdatedAt());
    }

    /** Rogne la description ; au-delà de 300 caractères, ajoute une erreur sur le champ. */
    private static String normaliser(String texte, String champ, List<ErreurApi.ErreurChamp> erreurs) {
        if (texte == null || texte.isBlank()) {
            return null;
        }
        var rogne = texte.strip();
        if (rogne.length() > ModificationMedia.DESCRIPTION_MAX) {
            erreurs.add(new ErreurApi.ErreurChamp(
                    champ,
                    "La description ne doit pas dépasser " + ModificationMedia.DESCRIPTION_MAX + " caractères."));
        }
        return rogne;
    }

    /**
     * Supprime un média que plus aucun contenu n'utilise (FR-011) : la ligne, puis — après validation de la transaction —
     * l'original, l'aperçu complet et toutes les versions.
     *
     * @throws ErreurApi 409 avec la liste des contenus s'il est encore utilisé ; 404 s'il n'existe pas
     */
    @Transactional
    public void supprimer(UUID id, UtilisateurActuel acteur) {
        var media = lire(id);
        exigerDroitsSur(media, acteur);
        var usages = usagesDe(media.getId());
        if (!usages.isEmpty()) {
            throw ErreursMedias.utilise(usages);
        }
        supprimerDefinitivement(media, acteur.id(), "media.supprime");
    }

    /** Tous les contenus qui utilisent ce média, selon les fournisseurs de chaque module (R-10). */
    public List<UsageMedia> usagesDe(UUID mediaId) {
        return fournisseurs.stream().flatMap(f -> f.usagesDe(mediaId).stream()).toList();
    }

    /**
     * Supprime la ligne puis ses fichiers après validation. Utilisé par la suppression manuelle et par le nettoyage
     * automatique ({@code acteur} nul : le système).
     */
    @Transactional
    public void supprimerDefinitivement(Media media, UUID acteur, String action) {
        var fichiers = new ArrayList<String>();
        if (media.getCleOriginal() != null) {
            fichiers.add(media.getCleOriginal());
        }
        if (!media.estSvg()) {
            fichiers.add(cles.apercu(media.getId(), media.getCreatedAt()));
        }
        media.getVariantes().forEach(v -> fichiers.add(v.cle()));
        medias.delete(media);
        medias.flush();
        evenements.publishEvent(new ActiviteEffectuee(
                acteur, action, "MEDIA", media.getId().toString(), media.getNomOrigine(), horloge.instant()));
        org.springframework.transaction.support.TransactionSynchronizationManager.registerSynchronization(
                new org.springframework.transaction.support.TransactionSynchronization() {
                    @Override
                    public void afterCommit() {
                        supprimerFichiers(fichiers); // un échec est journalisé ; le balayage nocturne reprend
                    }
                });
    }

    /** Aperçu complet (privé) d'un média, pour l'écran de recadrage ; 404 pour un SVG (il n'en a pas). */
    @Transactional(readOnly = true)
    public java.io.InputStream apercuComplet(UUID id) {
        var media = lire(id);
        if (media.estSvg()) {
            throw ErreursMedias.introuvable();
        }
        return stockage.lire(cles.apercu(media.getId(), media.getCreatedAt()));
    }

    /**
     * Logo vectoriel : le SVG est <b>reconstruit</b> par liste blanche (R-07) ; seul le fichier propre est conservé et
     * servi. Pas d'original privé, pas d'aperçu complet, pas de recadrage.
     */
    private Media envoyerSvg(byte[] octets, String nomOrigine, Emplacement emplacement, UtilisateurActuel acteur) {
        var propre = assainisseur.assainir(octets);
        var maintenant = horloge.instant();
        var media = Media.creer(
                assainirNom(nomOrigine),
                TypeFichier.SVG.typeMime(),
                emplacement,
                propre.largeur(),
                propre.hauteur(),
                octets.length,
                null,
                List.of(),
                acteur.id(),
                maintenant);
        medias.saveAndFlush(media);
        var cle = cles.svg(media.getId(), maintenant);
        try {
            stockage.enregistrer(cle, new java.io.ByteArrayInputStream(propre.octets()), TypeFichier.SVG.typeMime());
        } catch (RuntimeException e) {
            supprimerFichiers(List.of(cle));
            throw e;
        }
        media.attacherFichiers(
                null,
                List.of(new VarianteMedia(propre.largeur(), propre.hauteur(), "svg", cle, propre.octets().length)));
        evenements.publishEvent(new ActiviteEffectuee(
                acteur.id(),
                "media.envoye",
                "MEDIA",
                media.getId().toString(),
                media.getNomOrigine() + " (" + emplacement.name() + ")",
                maintenant));
        return media;
    }

    @Transactional(readOnly = true)
    public Media lire(UUID id) {
        return medias.findById(id).orElseThrow(ErreursMedias::introuvable);
    }

    private void supprimerFichiers(List<String> cles) {
        for (var cle : cles) {
            try {
                stockage.supprimer(cle);
            } catch (RuntimeException e) {
                JOURNAL.warn("Fichier orphelin à nettoyer plus tard : {}", cle, e);
            }
        }
    }

    private static String typeOriginal(TraitementImage.Traitee traitee) {
        return traitee.extensionOriginal().equals("png") ? "image/png" : "image/jpeg";
    }

    private static String typeVersion(String format) {
        return format.equals("webp") ? "image/webp" : "image/jpeg";
    }

    /** Caractères de format (U+202E « de droite à gauche », U+2066 à U+2069…) et séparateurs de ligne : ils falsifient l'affichage d'un nom. */
    private static boolean estInvisibleOuBidirectionnel(int c) {
        int type = Character.getType(c);
        return type == Character.FORMAT || type == Character.LINE_SEPARATOR || type == Character.PARAGRAPH_SEPARATOR;
    }

    /** Nom affichable : dernier segment du chemin, sans caractère de contrôle, 255 caractères au plus. */
    static String assainirNom(String nom) {
        if (nom == null) {
            return "sans-nom";
        }
        var segment = nom.substring(Math.max(nom.lastIndexOf('/'), nom.lastIndexOf('\\')) + 1);
        var propre = segment.codePoints()
                .filter(c -> !Character.isISOControl(c) && !estInvisibleOuBidirectionnel(c))
                .collect(StringBuilder::new, StringBuilder::appendCodePoint, StringBuilder::append)
                .toString()
                .strip();
        if (propre.isEmpty()) {
            return "sans-nom";
        }
        return propre.length() > 255 ? propre.substring(0, 255) : propre;
    }
}
