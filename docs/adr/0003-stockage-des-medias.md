# ADR-0003 — Stockage des médias

**Statut** : Proposé

**Contexte.** Quelques centaines de photos au plus (actions, actualités, portraits, logos), avec 3 tailles × 2 formats chacune : quelques Go à terme. Migration Kubernetes prévue.

**Options.**

| Critère | Volume de fichiers local | Stockage S3 auto-hébergé (Garage, SeaweedFS) | Stockage objet externe (Backblaze B2, Scaleway, OVH) |
|---|---|---|---|
| Simplicité V1 | Très simple, servi directement par Caddy | Un service de plus à exploiter | Simple, mais compte et facturation |
| Coût | Nul | Nul | Faible mais récurrent |
| Kubernetes | PVC en `ReadWriteOnce` : une seule instance d'API | Natif, plusieurs instances | Natif |
| Sauvegarde | Archive du volume | Réplication ou archive | Gérée par le fournisseur |
| Souveraineté / dépendance | Totale | Totale | Dépendance à un tiers |

À noter : **MinIO**, longtemps la référence auto-hébergée, n'est plus une option raisonnable : son édition communautaire est passée en mode maintenance fin 2025 et n'est plus distribuée en images Docker. Garage (léger, conçu pour l'auto-hébergement) ou SeaweedFS sont les alternatives à évaluer.

**Décision.** V1 : volume de fichiers local, servi par Caddy sous `/media`, avec noms versionnés et cache d'un an. Tout accès passe par une interface Java :

```java
public interface StockageMedias {
    URI enregistrer(String cle, InputStream contenu, String typeMime);
    InputStream lire(String cle);
    void supprimer(String cle);
    URI urlPublique(String cle);
}
```

Implémentation `StockageMediasFichiers` en V1 ; `StockageMediasS3` (AWS SDK v2, compatible Garage) ajoutée lors du passage à Kubernetes, avec un script de migration.

**Conséquences.**
- En V1, une seule instance d'API écrit les médias (suffisant).
- Le passage à S3 ne touche que la configuration et une classe.

_Source : docs/reference/specification-technique-cjd.md §5._
