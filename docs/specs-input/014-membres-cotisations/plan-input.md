## Contexte technique propre à la spec
- Nouveau module Spring Modulith `membres`, dépendant du module `caisse` par son interface publique : l'enregistrement d'un paiement appelle `caisse.enregistrerRecette(...)` dans la **même transaction** ; une opération de caisse de catégorie « cotisation » ne peut être créée que par ce module (SPEC 013, US2.4).
- Tables (nouvelle migration Flyway) : `membre`, `bareme_cotisation`, `cotisation`, `paiement_cotisation` (clé étrangère vers `operation`).
- Statut « À jour / Partiel / En retard » : calculé à la lecture par une requête agrégée (pas de colonne dénormalisée), un seul appel pour les compteurs de l'écran.
- Endpoints : `GET|POST /api/admin/membres`, `GET|PATCH /api/admin/membres/{id}`, `GET|PUT /api/admin/cotisations/bareme/{exercice}`, `GET /api/admin/cotisations?exercice=&statut=`, `POST /api/admin/cotisations/{id}/paiements`, `POST /api/admin/cotisations/paiements/{id}/annuler`, `GET /api/admin/cotisations/export.csv`.
- Recherche : normalisation sans accents (`unaccent` de PostgreSQL) ; index sur le nom et le téléphone normalisés.
- Lien WhatsApp : `https://wa.me/{numéro}?text=` encodé, message prérempli dans un fichier de traduction du backoffice (aucune chaîne en dur).
- Écran Cotisations (maquette « BO Cotisations ») : bandeau des compteurs, filtres en pastilles, liste en cartes sur mobile, tableau sur PC.
- Tests : statut recalculé après paiement partiel / complet / annulé, égalité total encaissé = recettes « cotisation », 403 Éditeur, absence de données membres dans l'API publique et les journaux.
