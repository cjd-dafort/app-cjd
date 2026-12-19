# Research: Cotisation mensuelle

Entrées : [spec.md](spec.md), planches Cotisations, Encaissement et Barème (copie locale du 2026-12-15), code des SPEC 013, 014, 015 et 021.

## R-01 — Montant d'un mois

- **Décision** : calcul à la lecture, dans cet ordre : mois hors période d'adhésion → non concerné ; exemption couvrant l'exercice, si le mois n'est pas soldé ; `due_month` figé ; mensualité particulière ; montant de la catégorie ; sinon inconnu. `DueCalculator` est une classe pure, testée sans base.
- **Raison** : garde le principe de la 014 (aucune tâche planifiée) et n'écrit une ligne que lorsqu'elle protège un montant.
- **Écarté** : générer 12 lignes par membre et par exercice (à maintenir à chaque changement) ; dater chaque montant, catégorie et exemption (quatre historiques à croiser).

## R-02 — Figer les mois échus

- **Décision** : avant un changement, écrire `due_month` pour les mois échus au montant connu, avec leur origine (`SCALE`, `CUSTOM`, `EXEMPT`) et leur catégorie. Un encaissement fige aussi les mois qu'il touche. Le délai utilisé est celui d'avant le changement.
- Les lignes de mois **non échus** sans paiement actif (avance annulée) sont supprimées lors d'un changement ordinaire : ces mois suivent le nouveau montant.
- **Première saisie** d'un montant : rien n'est figé, car le montant était inconnu ; il s'applique donc à tout l'exercice (US3-2).
- **Raison** : FR-006 et SC-005 deviennent vrais par construction.

## R-03 — Corriger une erreur

- **Décision** : route distincte de la modification. Elle met à jour le montant de la catégorie et les `due_month` d'origine `SCALE`, de cette catégorie et de cet exercice, sans paiement actif. Les mois échus non figés suivent d'eux-mêmes.
- Aperçu par une route de lecture (membres, mois) ; la confirmation porte la version du barème : 409 s'il a changé.
- **Écarté** : une case « appliquer aussi aux mois dus » dans le formulaire ordinaire, trop facile à cocher par erreur.

## R-04 — Imputer un paiement

- **Décision** : les mois choisis sont soldés du plus ancien au plus récent ; `due_payment_month` garde la part de chacun. Seuls les paiements dont la recette n'est pas annulée comptent.
- Part non imputée = montant du paiement moins ses parts. Elle n'existe que pour des paiements repris de la 014 ou écrits par l'API N-1 pendant un déploiement ; le calcul la compte dès que les montants sont connus, et elle est écrite en parts avant toute écriture sur la cotisation du membre. Seul le surplus au-delà d'août est affiché sur la fiche.
- **Conséquence** : des trous sont possibles (décembre payé, novembre dû) ; « Payé jusqu'à » désigne le dernier mois de la suite continue.

## R-05 — Deux encaissements simultanés

- **Décision** : `SELECT … FOR UPDATE` sur la ligne `due` (créée au besoin par `INSERT … ON CONFLICT DO NOTHING`), puis comparaison du dû recalculé avec `expectedDue`. Écart : 409 `DUES_CHANGED`, aucune recette créée. Le changement de barème verrouille la ligne `due_scale`, que l'encaissement lit en partage.
- **Raison** : le verrou seul laisserait passer deux paiements partiels identiques ; la comparaison couvre aussi le double clic.
- **Écarté** : clé d'idempotence (une table de plus, sans couvrir l'écran périmé).

## R-06 — Exemption

- **Décision** : `exempt_since` et `exempt_reason` sur `member`. L'exemption est une surcouche : à la pose, les mois échus sont figés à leur vrai montant, puis les mois non soldés s'affichent « Exempté » à partir de l'exercice de la pose. La part déjà versée d'un mois partiel reste encaissée.
- **Retrait ordinaire** : les mois non soldés antérieurs au mois courant deviennent `EXEMPT` définitivement ; les suivants redeviennent calculés.
- **Retrait « posée par erreur »**, permis pendant l'exercice de la pose : l'exemption est effacée et les vrais montants reprennent effet. Aucune copie d'un ancien montant n'est nécessaire.
- Une correction de barème met aussi à jour les montants gardés sous une exemption, sans effet visible ; l'aperçu ne compte pas ces membres.
- Les exercices antérieurs à la pose ne changent pas.
- Une mensualité particulière à 0 devient une erreur de saisie : l'écran renvoie vers l'exemption.

## R-07 — Numéro de reçu

- **Décision** : `IncomeReceiptNumbers` dans `cashbook.api`, table `income_receipt_counter`, incrément par `INSERT … ON CONFLICT DO UPDATE … RETURNING` dans la transaction du paiement. Format `CJD-<année de début>-<4 chiffres>`, exercice de la date du paiement ; au-delà de 9999, le nombre s'allonge.
- **Raison** : continu, donc sans trou si la transaction échoue ; partageable avec les reçus de don.
- **Écarté** : séquence PostgreSQL (trous après un échec) ; `max + 1` (collision).
- Le mot « reçu » traduit déjà `Receipt` pour les justificatifs : le reçu remis au membre s'appelle `DueReceipt`.

## R-08 — PDF du reçu

- **Décision** : une page A5 dessinée en Java2D avec les polices embarquées des cartes, puis assemblée par PDFBox. Nom du club et logo lus dans les paramètres. Généré à la demande ; mention « Annulé » si la recette l'est.
- **Raison** : PDFBox seul ne met pas en forme un nom arabe ; ce rendu est déjà éprouvé par la SPEC 021.
- **Limite acceptée** : le texte du PDF n'est pas sélectionnable ; les mêmes informations sont lisibles à l'écran.
- Montant en lettres : `AmountInWords`, en français, testé sur les cas particuliers (21, 71, 80, 81, 200, 201, 1 000, 1 000 000). ICU4J écarté pour son poids.

## R-09 — WhatsApp

- **Décision** : textes produits par l'API (reçu et relance), langue du membre par défaut. Au téléphone, `navigator.share` avec le PDF ; sinon lien `wa.me` et PDF à télécharger. Rien ne part seul.
- L'interrupteur « Envoyer le reçu sur WhatsApp » de la planche choisit seulement de mettre ce bouton en avant après l'encaissement : un lien ne peut ni joindre le PDF ni l'envoyer.
- Textes arabes : rédigés par l'agent, `[À CONFIRMER]` par le bureau avant la production.

## R-10 — Reprise et compatibilité N-1

- **Décision** : `V022` ajoute, remplit et ne retire rien. La nouvelle API continue d'écrire `due_scale.amount` (premier montant fixé dans l'ordre Membre actif, Étudiant, Bureau, Sympathisant).
- Ordre : montants copiés dans les quatre catégories ; `custom_amount = 0` repris en mois exemptés, et en exemption du membre pour l'exercice en cours ; paiements non annulés répartis depuis le premier mois dû, au prix d'origine, qui est figé.
- Un paiement écrit par l'ancienne API après la migration n'a pas de parts : il est compté dès la première lecture (R-04), donc jamais perdu ni compté en retard.
- Les lots de démonstration passent après la structure : un lot `V022_1` ajoute montants et parts aux lignes `[DÉMO]`.

## R-11 — Écrans

- **Décision** : deux pages plutôt que deux boîtes, comme sur les planches ; récapitulatif en colonne sur ordinateur, en bas sur téléphone. `ui-month-picker` : boutons à bascule (`aria-pressed`), état en texte, cibles de 44 px.
- « Annuelle » n'est pas proposée sur la page Barème. « Corriger une erreur » est un bouton secondaire, visible pour l'administrateur quand un montant existe.

**Relecture de l'artifact distant (T001, 2026-12-19)** : `BO-Mobile-Encaissement` (185 lignes), `BO-PC-Encaissement` (195), `BO-Mobile-Bareme` (68) et `BO-PC-Bareme` (73) correspondent à la copie du 2026-12-15 : aucun écart. `BO-Mobile-Cotisations` et `BO-PC-Cotisations` n'ont pas été relues (lecture refusée par l'utilisateur) : la copie locale fait foi, à revérifier avec `verification-maquette` avant la PR.
