### SPEC 038 — Données réelles du club en recette

**Type** reprise de données · **Branche** `038-donnees-reelles-recette` · **Priorité** P1 · **Dépend de** 013, 014, 022, 024, 025

**Demande** (2027-01-01) : « Dans `data/` se trouvent les données réelles du club ; parcours le dossier et crée un ticket
avec Spec Kit pour intégrer les données sur la recette. »

**Attention, dépôt public** : les classeurs restent dans `data/` (ignoré par git). Aucun nom, téléphone ni montant réel
dans la spec, le code, les tests, les journaux de la CI ou les commits.

### Fichiers fournis

| Fichier | Contenu | Colonnes |
|---|---|---|
| `Adhesions.xlsx` | un membre par ligne | ID membre, nom, téléphone, date d'adhésion, montant d'adhésion |
| `Versements.xlsx` | cotisations versées, un membre par ligne | ID, nom, date d'adhésion, versé 2025 / 2026 / 2027, nouveaux versements, puis total, mois payés et « payé jusqu'à » (calculés) |
| `Entrees.xlsx` | autres entrées d'argent | date, source, type, montant, mode de paiement, observation |
| `Sorties.xlsx` | dépenses | date, motif, catégorie, montant, payé à, observation |

Chaque fichier finit par une ligne « Total », à utiliser comme contrôle et jamais comme donnée.

### Ce que la recette interdit aujourd'hui

- SPEC 024, FR-010 et SC-003 : uniquement des données de démonstration.
- `docs/runbooks/recette.md` : l'accès sans chiffrement n'est admis que parce qu'aucune donnée réelle n'y circule.
