# Contrat : commande `import-club-data`

```text
docker compose … run --rm -v <dossier>:/import:ro api import-club-data /import --author=<email administrateur> [--apply]
```

Dossier : `Adhesions.xlsx`, `Versements.xlsx`, `Entrees.xlsx`, `Sorties.xlsx`, `decisions.csv`.

| Code | Sens |
|---|---|
| 0 | contrôle sans anomalie bloquante, ou chargement réussi |
| 1 | usage : dossier, fichier, colonne ou auteur invalide |
| 2 | refus (profil autre que `dev` ou `staging`, membre, barème, compte, opération, subvention ou synthèse déjà présents) ou échec ; base inchangée |
| 3 | anomalies bloquantes ; base inchangée |

## `decisions.csv`

UTF-8, séparateur `;`, en-tête `fichier;ligne;decision;valeur`. Le numéro de ligne est celui du classeur.

| Décision | Fichier | Valeur |
|---|---|---|
| `CATEGORIE` | Sorties | nom français d'une catégorie de dépense active |
| `MENSUALITE` | Versements (ligne vide) | montant mensuel en MRU ; obligatoire |
| `GARDER` | tous | vide : accepte `TOTAL_MISMATCH`, `NOT_MULTIPLE`, `POSSIBLE_DOUBLE_COUNT` ou `INVALID_PHONE` (téléphone alors à confirmer) ; jamais une donnée illisible |
| `EXCLURE` | Entrees, Sorties | motif ; la ligne sort des totaux et figure au rapport |

## Anomalies

| Code | Bloquante | Cas |
|---|---|---|
| `TOTAL_MISMATCH` | oui | somme différente de la ligne « Total » |
| `DUPLICATE_ID`, `UNKNOWN_MEMBER` | oui | numéro en double, ou présent dans un seul fichier |
| `INVALID_NAME` | oui | nom absent ou de plus de 120 caractères |
| `INVALID_DATE`, `INVALID_AMOUNT`, `INVALID_PHONE` | oui | illisible, nul, négatif ou non entier ; date future, ou date d'adhésion différente entre les deux classeurs |
| `NOT_MULTIPLE` | oui | versement qui n'est pas un multiple du montant mensuel |
| `CATEGORY_MISSING`, `MONTHLY_AMOUNT_MISSING` | oui | décision `CATEGORIE` ou `MENSUALITE` absente |
| `POSSIBLE_DOUBLE_COUNT` | oui | entrée qui évoque une cotisation |
| `PHONE_MISSING`, `NAME_MISMATCH`, `PAID_BEFORE_JOINING` | non | chargé, signalé |
| `DONOR_MISSING`, `PAYEE_IS_ACCOUNT`, `NO_RECEIPT` | non | chargé, signalé |

Un bénéficiaire qui n'est qu'un moyen de paiement, avec ou sans numéro (`PAYEE_IS_ACCOUNT`) devient `[À CONFIRMER]`. Un numéro de membre illisible est `UNKNOWN_MEMBER`.

Sortie : une ligne par anomalie (`Versements:12 NAME_MISMATCH`), puis un tableau de lignes lues, lignes chargées, total et
écart par fichier. Jamais de nom, de téléphone ni de montant individuel. Les totaux ne s'affichent qu'à l'écran.
