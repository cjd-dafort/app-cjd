# ADR-0007 — Modèle de la caisse (module Finances)

**Statut** : Proposé

**Contexte.** Le bureau veut tenir la caisse du club (espèces, Bankily, Masrvi, banque), suivre les cotisations et produire des bilans pour l'assemblée générale et les bailleurs (SPEC 013 à 015). L'association est petite : quelques dizaines d'opérations par mois, une seule devise (MRU, sans décimale en pratique). Les chiffres doivent être fiables et auditables par un tiers.

**Options.**

| Critère | Trésorerie simple (journal d'opérations) | Comptabilité en partie double |
|---|---|---|
| Adapté à la taille du club | Oui | Disproportionné |
| Lisible par un trésorier non comptable | Oui | Non |
| Reprise par un comptable | Par export CSV | Natif |
| Coût de réalisation | Faible | Élevé (plan comptable, écritures, clôtures) |

**Décision.**
- La caisse est une **comptabilité de trésorerie** : un journal d'opérations (recette, dépense, transfert) sur des comptes de trésorerie. Pas de partie double, pas de plan comptable normalisé (hors périmètre V1) ; les exports CSV permettent à un comptable de reprendre les données.
- Les montants sont des **entiers en MRU** (`BIGINT` / `long`), jamais des flottants. Le solde d'un compte se **calcule** à partir des opérations validées.
- Une opération validée est **immuable** (contrôle Java et déclencheur SQL). Toute correction passe par une **contre-passation** liée à l'originale, avec un motif ; rien n'est supprimé.
- Une dépense exige un **justificatif** stocké dans l'espace privé (ADR-0003) et la **validation d'un administrateur** autre que son auteur.
- Les rapports ne comptent que les opérations validées et non annulées.

**Conséquences.**
- Le solde ne dérive jamais d'un champ saisi à la main ; un test d'invariant le vérifie.
- L'historique complet est conservé, y compris les erreurs corrigées : durée de conservation à confirmer par le bureau (SPEC 011, FR-003).
- Si le club devait un jour tenir une comptabilité légale en partie double, ce modèle se prolongerait par un module d'export comptable, sans réécrire le journal.

_Source : docs/reference/specification-fonctionnelle-cjd.md §1.3, §3.4 et SPEC 013._

## Amendement (SPEC 011.3) : annulation d'une validation récente

Une opération validée reste immuable, à une exception : la personne qui vient de la valider peut la remettre « À
valider » pendant le délai affiché (8 s, plus une marge réseau côté serveur). Le déclencheur
`cash_transaction_guard` n'admet ce retour que si seuls le statut, la décision et la version changent, pour une
décision de moins d'une minute. L'application contrôle l'auteur, le délai exact, le mois clôturé et les règles d'un
écart de caisse, et les deux gestes restent au journal. Au-delà, la correction passe par la contre-passation.

## Amendement (SPEC 035) : modification d'une dépense enregistrée

Depuis le seuil de validation, une dépense au seuil ou en dessous est « Enregistrée » : elle compte sans qu'un
administrateur ait décidé. La maquette (BO-PC-Operation-Detail) la laisse modifiable par son auteur pendant 7 jours,
hors mois clôturé. Elle n'est donc pas « validée » au sens de la décision ci-dessus. La modification est tracée
(ancienne et nouvelle valeur) ; au-dessus du seuil, la dépense repasse « À valider ». Les frais d'un transfert, les
écarts de caisse, les contre-passations et toute opération validée par un administrateur restent immuables
(contrôle Java et déclencheurs SQL, migration V035_1).

## Amendement (SPEC 038) : opérations reprises des classeurs du club

Les versements repris ont une date provisoire, celle du jour de la reprise. Ils sont validés et comptent dans les soldes ;
leur vraie date se saisit **une seule fois**. Le déclencheur `cash_transaction_guard` n'admet ce changement que si seules la
date, sa marque provisoire et la trace de modification changent ; `cash_import_marks_guard` fixe les marques de reprise.
L'application refuse une date future ou d'un mois clôturé, et aucune clôture ne passe tant qu'une date reste à confirmer.
Un justificatif peut être joint après coup à une opération reprise qui n'en a pas ; il ne se retire plus. Aucune autre
donnée d'une opération reprise ne se modifie : la correction reste la contre-passation (migration V040).
