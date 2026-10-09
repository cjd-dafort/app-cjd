package mr.cjd.site.parametres.domaine;

import java.time.Clock;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import mr.cjd.site.commun.ActiviteEffectuee;
import mr.cjd.site.commun.ErreurApi;
import mr.cjd.site.commun.Langue;
import mr.cjd.site.medias.api.StockageMedias;
import mr.cjd.site.parametres.api.ParametresApi;
import mr.cjd.site.parametres.api.ParametresPublics;
import mr.cjd.site.parametres.api.ValeurPublique;
import mr.cjd.site.parametres.infra.CachePublic;
import mr.cjd.site.parametres.infra.ParametreRepository;
import mr.cjd.site.parametres.infra.TraitementLogo;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/** Lecture et écriture des paramètres du site (SPEC 002). */
@Service
public class ParametresService implements ParametresApi {

    /** Avertissement non bloquant, rattaché à un champ (ex. domaine incohérent). */
    public record Avertissement(String champ, String message) {}

    /** Paramètres réellement modifiés par un enregistrement, et avertissements éventuels. */
    public record Resultat(List<Parametre> modifies, List<Avertissement> avertissements) {}

    private final ParametreRepository parametres;
    private final Normaliseurs normaliseurs;
    private final CachePublic cache;
    private final StockageMedias stockage;
    private final TraitementLogo traitementLogo;
    private final ApplicationEventPublisher evenements;
    private final Clock horloge;

    ParametresService(
            ParametreRepository parametres,
            Normaliseurs normaliseurs,
            CachePublic cache,
            StockageMedias stockage,
            TraitementLogo traitementLogo,
            ApplicationEventPublisher evenements,
            Clock horloge) {
        this.parametres = parametres;
        this.normaliseurs = normaliseurs;
        this.cache = cache;
        this.stockage = stockage;
        this.traitementLogo = traitementLogo;
        this.evenements = evenements;
        this.horloge = horloge;
    }

    /** Tous les paramètres, dans l'ordre du catalogue (groupes puis clés), pour l'administration. */
    @Transactional(readOnly = true)
    public List<Parametre> lire() {
        return parametres.findAll().stream()
                .sorted(Comparator.comparing(p -> p.catalogue().ordinal()))
                .toList();
    }

    /**
     * Enregistre un lot de valeurs de façon atomique (FR-009) : tout est validé avant la première écriture, et une seule
     * erreur annule le lot entier. Le dernier enregistrement l'emporte (pas de contrôle de version, R-03).
     */
    @Transactional
    public Resultat enregistrer(Map<String, String> valeurs, UUID acteur) {
        var erreurs = new ArrayList<ErreurApi.ErreurChamp>();
        var avertissements = new ArrayList<Avertissement>();
        var normalisees = new LinkedHashMap<CleParametre, String>();
        for (var entree : valeurs.entrySet()) {
            var cle = CleParametre.depuis(entree.getKey());
            if (cle.isEmpty()) {
                erreurs.add(new ErreurApi.ErreurChamp(entree.getKey(), "Paramètre inconnu."));
                continue;
            }
            var resultat = normaliseurs.normaliser(cle.get(), entree.getValue());
            if (resultat.estErreur()) {
                erreurs.add(new ErreurApi.ErreurChamp(entree.getKey(), resultat.erreur()));
            } else {
                normalisees.put(cle.get(), resultat.valeur());
                if (resultat.avertissement() != null) {
                    avertissements.add(new Avertissement(entree.getKey(), resultat.avertissement()));
                }
            }
        }
        if (!erreurs.isEmpty()) {
            throw new ErreurApi(
                    HttpStatus.UNPROCESSABLE_CONTENT,
                    "Saisie invalide",
                    "Certains champs sont invalides ; rien n'a été enregistré.",
                    null,
                    erreurs);
        }
        var modifies = new ArrayList<Parametre>();
        var maintenant = horloge.instant();
        for (var entree : normalisees.entrySet()) {
            var parametre = parametres.findById(entree.getKey().cle()).orElseThrow();
            var ancienne = parametre.getValeur();
            if (parametre.definir(entree.getValue(), acteur, maintenant)) {
                modifies.add(parametre);
                tracer(entree.getKey(), ancienne, entree.getValue(), acteur, maintenant);
            }
        }
        if (!modifies.isEmpty()) {
            evenements.publishEvent(new ParametresModifies());
        }
        return new Resultat(modifies, avertissements);
    }

    /**
     * Remplace le logo : le fichier est vérifié et réencodé, enregistré sous une clé neuve, puis l'ancien est supprimé
     * <strong>après</strong> la validation de la transaction. Si la transaction échoue, le nouveau fichier est retiré et
     * l'ancien logo reste en place (R-05).
     */
    @Transactional
    public Parametre remplacerLogo(byte[] octets, UUID acteur) {
        var png = traitementLogo.traiter(octets);
        var parametre = parametres.findById(CleParametre.LOGO.cle()).orElseThrow();
        var ancienne = parametre.getValeur();
        var cle = "logo/" + UUID.randomUUID() + ".png";
        stockage.enregistrer(cle, new java.io.ByteArrayInputStream(png), "image/png");
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int statut) {
                if (statut == STATUS_COMMITTED) {
                    if (ancienne != null && !ancienne.isBlank() && !ancienne.equals(cle)) {
                        supprimerSansEchec(ancienne);
                    }
                } else {
                    supprimerSansEchec(cle);
                }
            }
        });
        var maintenant = horloge.instant();
        parametre.definir(cle, acteur, maintenant);
        tracer(CleParametre.LOGO, ancienne, cle, acteur, maintenant);
        evenements.publishEvent(new ParametresModifies());
        return parametre;
    }

    /**
     * Une entrée de journal par champ réellement modifié (FR-006, R-07), écrite dans la même transaction. Pour un champ
     * sensible (adresses e-mail, logo), seul le fait du changement est consigné, jamais les valeurs.
     */
    private void tracer(CleParametre cle, String ancienne, String nouvelle, UUID acteur, java.time.Instant quand) {
        var libelle = cle.sensible()
                ? cle.libelle() + " modifié"
                : cle.libelle() + " : " + ouVide(ancienne) + " → " + ouVide(nouvelle);
        evenements.publishEvent(
                new ActiviteEffectuee(acteur, "PARAMETRE_MODIFIE", "parametre", cle.cle(), libelle, quand));
    }

    private static String ouVide(String valeur) {
        return valeur == null || valeur.isBlank() ? "(vide)" : valeur;
    }

    private void supprimerSansEchec(String cle) {
        try {
            stockage.supprimer(cle);
        } catch (RuntimeException e) {
            // Un fichier orphelin est sans gravité ; il ne doit pas faire échouer l'enregistrement.
        }
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<String> destinataireMessages() {
        return parametres
                .findById(CleParametre.EMAIL_DESTINATAIRE_MESSAGES.cle())
                .filter(p -> !p.vide())
                .map(Parametre::getValeur);
    }

    @Override
    @Transactional(readOnly = true)
    public int champsACompleter() {
        return (int) parametres.findAll().stream().filter(Parametre::aCompleter).count();
    }

    @Override
    public ParametresPublics publics(Langue langue) {
        return cache.lire(langue, () -> construirePublics(langue));
    }

    /** Valeur renseignée, ou repère si le paramètre est obligatoire ; un paramètre facultatif vide est omis (FR-003). */
    @Transactional(readOnly = true)
    ParametresPublics construirePublics(Langue langue) {
        var parCle = new LinkedHashMap<String, Parametre>();
        parametres.findAll().forEach(p -> parCle.put(p.getCle(), p));
        var publics = new LinkedHashMap<String, ValeurPublique>();
        for (var cle : CleParametre.values()) {
            if (!cle.publique() || (cle.langue() != null && cle.langue() != langue)) {
                continue;
            }
            var parametre = parCle.get(cle.cle());
            if (parametre != null && !parametre.vide()) {
                publics.put(cle.clePublique(), valeurPublique(cle, parametre.getValeur()));
            } else if (cle.obligatoire()) {
                publics.put(cle.clePublique(), ValeurPublique.repere(cle.repere()));
            }
        }
        return new ParametresPublics(publics);
    }

    private ValeurPublique valeurPublique(CleParametre cle, String valeur) {
        return switch (cle.type()) {
            case TELEPHONE -> ValeurPublique.avecValeur(valeur, NormaliseurTelephone.grouper(valeur));
            case IMAGE -> ValeurPublique.avecValeur(stockage.urlPublique(valeur).toString(), null);
            default -> ValeurPublique.avecValeur(valeur, null);
        };
    }
}
