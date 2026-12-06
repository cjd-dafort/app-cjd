# Recherche — Membres et cotisations

## R1. Lien avec la caisse
- **Decision**: interface publique `cashbook.api.DueIncomes` (implémentée dans `cashbook.domain`) : `record(accountId, date, amount, label, author)` → id de l'opération ; `cancel(transactionId, reason, author)`. Appelée dans la transaction du paiement.
- **Rationale**: FR-004 exige l'atomicité ; Spring Modulith interdit d'utiliser `cashbook.domain` depuis un autre module.
- **Alternatives**: événement asynchrone (perd l'atomicité, rejeté) ; écriture directe dans `cash_transaction` (contourne les règles de la caisse, rejeté).

## R2. Statut de paiement
- **Decision**: calcul à la lecture par une requête SQL agrégée (somme des paiements dont l'opération de caisse n'est pas annulée).
- **Rationale**: aucune incohérence possible après annulation ; volume faible.
- **Alternatives**: colonne `status` mise à jour par déclencheur ou service (risque de dérive, rejeté).

## R3. Date limite et exercice
- **Decision**: exercice = `FiscalYear` de la caisse (bascule au 1er septembre) ; `due_scale.deadline` stockée, valeur proposée = début d'exercice + 30 jours (hypothèse de la spec).
- **Alternatives**: date limite codée en dur (rejeté : le bureau doit pouvoir la changer).

## R4. Excédent
- **Decision**: l'API renvoie 409 `OVERPAYMENT` avec le reste dû ; le client renvoie la requête avec `overpayment: CARRY_FORWARD` (deux paiements, deux recettes) ou `KEEP` (un paiement).
- **Rationale**: même mécanisme d'avertissement à confirmer que la caisse (`confirmedWarnings`).
- **Exercice suivant sans barème** : le report est accepté ; statut `UNKNOWN_AMOUNT` pour cet exercice jusqu'à ce que le barème soit fixé.

## R1 bis. Avertissement « doublon » de la caisse
- **Decision**: le libellé de la recette inclut la référence de la cotisation (`Cotisation <exercice> — <nom du membre>` côté journal interne de la caisse) et `DueIncomes.record` confirme d'office `Warning.DUPLICATE` : deux membres payant le même montant le même jour ne doivent pas être bloqués.
- **Alternatives**: laisser l'avertissement remonter au trésorier (faux positif systématique, rejeté).

## R5. Doublon de téléphone ou d'e-mail
- **Decision**: avertissement non bloquant `DUPLICATE_CONTACT` avec l'id du membre existant ; enregistrement après confirmation. Téléphone stocké normalisé (8 chiffres, ou saisie libre avec indicatif `+`).
- **Rationale**: scénario US1-2 (« propose d'ouvrir la fiche existante ») ; deux membres d'une même famille peuvent partager un numéro.

## R6. Recherche insensible aux accents
- **Decision**: filtre côté client (liste complète, normalisation `NFD` sans diacritiques) ; colonne `search_key` calculée côté serveur avec `unaccent` pour tri et contrôles.
- **Rationale**: SC-004 (< 1 s sur mobile) sans aller-retour réseau à chaque frappe.

## R7. Effacement sur demande
- **Decision**: suppression si aucun paiement, sinon anonymisation (FR-007, clarification 2026-12-06).
- **Alternatives**: suppression en cascade des paiements (casse la caisse, rejeté).

## R8. Annulation d'un paiement
- **Decision**: rôle ADMIN uniquement, comme l'annulation d'une opération de caisse (SPEC 013).
- **Alternatives**: Trésorier autorisé (contredirait la règle de séparation de la caisse) — à rouvrir si le bureau le demande.

## R9. Conservation des anciens membres
- **Decision**: aucune purge automatique en V1 ; la date de départ est enregistrée (`left_at`) pour une purge future (3 ans, `[À CONFIRMER]`).

## Écarts constatés à l'implémentation

- **R2 (`unaccent`)** : non utilisé. Créer l'extension demande des droits superutilisateur en production ; la clé `search_key` est calculée en Java (`Normalizer` NFD, minuscules).
- **R1 bis (libellé de la recette)** : la recette en caisse porte « Cotisation AAAA-AAAA » sans le nom du membre, pour que l'anonymisation ne laisse aucun nom dans le journal de caisse ; le lien membre ↔ recette passe par `due_payment.cash_transaction_id`.
- **Téléphone** : la normalisation est extraite dans `common/PhoneNumbers` (le `PhoneNormalizer` de `settings` y délègue) plutôt que déplacée, car c'est un greffon des paramètres.
- **Statut** : calculé en Java à partir de `DueIncomes.cancelled(...)` ; le module `members` ne lit jamais les tables de la caisse.
- **Cotisation annuelle** : la grille mensuelle de la maquette n'est pas suivie (décision du 2026-12-06, voir la spec) ; les écrans en reprennent la mise en page avec Dû / Payé / Reste par membre.
