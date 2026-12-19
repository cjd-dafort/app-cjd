# Quickstart : vérifier la cotisation mensuelle

Contrat : [contracts/dues-api.md](contracts/dues-api.md). Règles : [data-model.md](data-model.md).

## Préparer

```bash
docker compose -f infra/compose.dev.yml up -d
cd api && CJD_DEMO_MODE=true ./mvnw spring-boot:run
cd web && npm run start:admin        # http://localhost:4300/admin/
```

Se connecter en administrateur, puis en trésorier. Faire chaque parcours à 390 px **et** à 1440 px. Les montants ci-dessous sont des valeurs d'essai.

## Parcours

1. **Barème (US3)** — Cotisations → Barème : Étudiant 200, Membre actif 500, délai 30. Attendu : un étudiant doit 200 MRU par mois échu ; une catégorie laissée vide donne « Montant à confirmer ».
2. **Changement ordinaire** — passer Membre actif à 600. Attendu : les mois échus ou payés restent à 500, les mois à venir passent à 600.
3. **Corriger une erreur** — même page : Membre actif 550, avec motif. Attendu : aperçu du nombre de membres et de mois ; mois dus sans paiement à 550 ; mois payés ou partiels inchangés ; motif au journal. Sans motif : refus. En trésorier : action absente.
4. **Membre (US4)** — exempter un membre en retard : motif exigé, mois non soldés « Exempté ». Retirer l'exemption : calcul normal à partir du mois courant. Recommencer avec « Exemption posée par erreur » : les mois dus reviennent à leur ancien montant. L'exercice précédent ne change pas. Ajouter un membre arrivé en novembre : septembre et octobre « Non concerné ».
5. **Encaisser (US2)** — choisir un membre en retard : mois dus présélectionnés, montant proposé. Ajouter un mois d'avance ; essayer un montant trop élevé (bloqué), puis partiel (dernier mois « Partiel »). Attendu : recette en caisse, numéro `CJD-…`, PDF avec les mois et le montant en lettres.
6. **Deux onglets** — ouvrir le même encaissement deux fois et valider les deux. Attendu : le second est refusé, une seule recette en caisse.
7. **Annuler** — annuler le paiement en administrateur. Attendu : mois de nouveau dus au même montant, reçu marqué « Annulé », numéro suivant non réutilisé.
8. **Relancer (US5)** — membre de langue arabe : message en arabe avec les mois et le total ; sans téléphone, bouton désactivé et expliqué.
9. **Cohérence (FR-012)** — mêmes compteurs sur le tableau de bord, les rapports et l'écran Cotisations ; une carte n'est proposée qu'à un membre à jour ou exempté.

## Vérifications automatiques

```bash
cd api && ./mvnw verify
cd web && npm run build && npm test && npm run e2e -- dues
```

Attendu : tout vert, dont `MigrationV022Tests` (encaissé identique avant et après) et `ModulesTests`.
