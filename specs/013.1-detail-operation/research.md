# Research

- **R1 — Numéro attribué par la base** : déclencheur `BEFORE INSERT` et compteur par exercice. Couvre toutes les voies de
  création (saisie, contre-passation, cotisation) et l'ancienne API pendant un déploiement. Écarté : attribution en
  Java (ligne sans numéro avec la version N-1).
- **R2 — Reprise des opérations existantes** : le déclencheur d'immuabilité est désactivé le temps de la numérotation,
  dans la transaction unique de migration ; aucune autre colonne n'est touchée.
- **R3 — Historique détaillé** : table propre à `cashbook`, instantané des libellés (nom du compte, de la catégorie) au
  moment du changement, rapprochée du journal d'activité par la date exacte. Écarté : élargir `audit_log` (autre
  module).
- **R4 — Règle des 7 jours** : `maintenant < createdAt + 7 jours`, portée par l'entité `CashTransaction`.
- **R5 — Boîte de dialogue** : `bo-form-dialog` existant (`sheet`), aucun nouveau composant partagé.
