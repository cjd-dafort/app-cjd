# Quickstart — validation de bout en bout

Prérequis : `docker compose -f infra/compose.dev.yml up -d` ; `cd api && ./mvnw spring-boot:run` ; `cd web && npm run start:admin` ; comptes Administrateur, Trésorier, Éditeur ; un compte de trésorerie (SPEC 013). Contrats : [contracts/members-api.md](contracts/members-api.md) ; statuts : [data-model.md](data-model.md).

1. **Registre (US1)** — Trésorier, mobile 390 px : ajouter « Aminetou » avec `22 33 44 55` → téléphone `22334455`, statut « Actif ». Ajouter un second membre avec le même numéro → avertissement et lien vers la fiche existante. Taper « amine » → filtre immédiat.
2. **Barème (US2)** — Administrateur : sans barème, l'écran Cotisations affiche `[MONTANT DE LA COTISATION À CONFIRMER]` et aucun « En retard ». Fixer un montant de test → chaque membre actif a ce dû. Trésorier : modification du barème refusée (403).
3. **Paiement (US3)** — paiement partiel → « Partiel » et reste affiché ; complément → « À jour » ; la caisse montre deux recettes « cotisation » et le solde du compte a augmenté. Paiement supérieur au dû → avertissement, choix « exercice suivant ». Administrateur : annuler un paiement → contre-passation en caisse, statut recalculé.
4. **Suivi (US4)** — 10 membres actifs dont 3 sans paiement après la date limite → « 7 à jour · 3 en retard » ; « Relancer » ouvre `wa.me` avec message prérempli ; export CSV puis entrée au journal d'activité.
5. **Historique (US5)** — fiche d'un membre ayant payé deux exercices : deux blocs avec liens vers la caisse.
6. **Sécurité** — Éditeur : 403 sur `/api/admin/members/**` et `/api/admin/dues/**` ; aucune donnée de membre dans `/api/public/**` ni dans les journaux de l'API.
7. **Formats** — refaire 1 à 5 en desktop 1440 px ; aucune barre de défilement horizontale de 360 à 1920 px.

Commandes : `cd api && ./mvnw verify` ; `cd web && npm run build && npm test` ; E2E Playwright des projets mobile et desktop.
