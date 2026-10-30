## Contexte technique propre à la spec
- Module Spring Modulith `cartes`, dépendant du module `membres` (SPEC 014) par son interface publique ; aucune donnée de membre n'est exposée hors de cette interface.
- Tables (nouvelle migration Flyway) : `carte_membre` (numéro unique, `membre_id`, statut `ACTIVE | REVOQUEE`, dates), `carte_verification` (jeton aléatoire non devinable, lié à la carte). Ne jamais réutiliser l'identifiant interne dans le QR code.
- Endpoints : `GET|POST /api/admin/cartes`, `POST /api/admin/cartes/{id}/revocation`, `GET /api/admin/cartes/{id}/apercu` (PDF recto-verso) ; `GET /api/public/cartes/{jeton}` (sans authentification, réponse minimale).
- PDF : Thymeleaf + OpenHTMLtoPDF, en français pour la V1 (cohérent avec SPEC 015).
- Limitation de débit sur la route publique ; jeton non énumérable.
- Écrans : BO Cartes (mobile liste, PC tableau), Carte d'un membre, page de vérification publique (site, FR/AR).
- Tests : 403 Éditeur, carte révoquée affichée sans donnée, absence de fuite dans la réponse publique et les journaux, rendu recto-verso.
