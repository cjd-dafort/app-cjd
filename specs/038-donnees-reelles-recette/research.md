# Research: Données réelles du club en recette

## R-01 Mode de chargement

- **Decision**: une commande d'exploitation de l'image API, `import-club-data`, sur le modèle de `create-admin`
  (SPEC 012) : contrôle à blanc par défaut, écriture seulement avec `--apply`.
- **Rationale**: pas d'écran, pas de surface HTTP ; les règles sont celles du code métier ; une seule transaction.
- **Alternatives considered**: lot Flyway (les données entreraient dans le dépôt public et l'image) ; script appelant
  l'API (retiré par la SPEC 025, non atomique) ; écran d'import (hors périmètre).

## R-02 Lecture des classeurs

- **Decision**: `org.dhatim:fastexcel-reader`, même projet et même licence (Apache 2.0) que `fastexcel`, déjà utilisé pour
  les exports. Les colonnes calculées et la ligne « Total » ne servent qu'au contrôle.
- **Alternatives considered**: Apache POI (bien plus lourd) ; conversion manuelle en CSV (source d'erreurs).

## R-03 Décisions du bureau

- **Decision**: un fichier `decisions.csv`, placé à côté des classeurs et hors du dépôt, donne la catégorie de chaque
  dépense, le montant mensuel de la cotisation, et tranche chaque anomalie bloquante (garder ou exclure la ligne). Format : `contracts/import-command.md`.
- **Rationale**: la colonne « Catégorie » du classeur est trop vague (« Paiement » recouvre des cours, des cartes et une
  vidéo) ; la correspondance se fait par ligne. Aucune règle propre aux données réelles n'entre dans le code public.

## R-04 Cotisations réparties par exercice

- **Decision**: pour chaque membre, les montants annuels sont consommés dans l'ordre et couvrent des mois consécutifs à
  partir du mois d'adhésion. Un paiement (`due_payment`) ne porte que sur un exercice : un montant à cheval sur deux
  exercices donne deux parts, chacune avec sa recette, liées par `date_group_id`. La colonne « Nouveaux versements », si
  elle est remplie, compte comme un montant de plus, après les années.
- **Rationale**: respecte le modèle de la SPEC 022 (un paiement, un exercice, une recette) sans relâcher de contrainte.
- **Alternatives considered**: une seule recette pour plusieurs paiements (lève `UNIQUE` sur `cash_transaction_id`,
  touche l'annulation et les reçus).
- **Conséquence**: un barème est créé pour chaque exercice couvert, au montant mensuel du classeur, catégorie « Membre
  actif » seule ; les autres catégories restent `[À CONFIRMER]`.

## R-05 Date à confirmer

- **Decision**: `cash_transaction.date_pending`. La garde d'immuabilité admet une seule transition de plus :
  `date_pending` de vrai à faux, avec changement de `transaction_date`, `updated_by` et `updated_at` seulement.
- **Rationale**: `transaction_date` est obligatoire et lue partout ; un indicateur est compatible avec la version N-1.
- **Date provisoire**: le jour du chargement, la seule date certaine.
- **Alternatives considered**: date nulle (casse soldes, tris, rapports) ; annuler puis ressaisir (double les écritures).
- **Conséquences**: le numéro `OP-AAAA-NNNN` ne change pas, même si la vraie date tombe dans un autre exercice ; le reçu
  n'est numéroté qu'à la confirmation ; la clôture est refusée tant qu'il reste une date à confirmer, car
  `cash_transaction_month_guard` bloque toute date antérieure au dernier mois clôturé.

## R-06 Démonstration sans membres ni caisse

- **Decision**: déplacer, sans les modifier, les lots de `db/demo` dans deux sous-dossiers : `site/` et `club/`
  (V013_1, V014_1, V015_1, V022_1). Flyway lit les sous-dossiers : rien ne change par défaut. En données réelles, la
  recette règle `cjd.demo.locations` (existe déjà) sur `classpath:db/demo/site`.
- **Rationale**: la somme de contrôle Flyway ne dépend pas du chemin ; une base déjà chargée reste valide.
- **Alternatives considered**: supprimer les lignes de démonstration (la base interdit de supprimer une opération).
- **Retour arrière**: l'image N-1 ne connaît pas `db/demo/site` ; les lots absents sont ignorés
  (`ignoreMigrationPatterns`), à vérifier par un test.
- **Conséquence**: passer en données réelles exige une remise à zéro. Un futur lot de membres ou de caisse va dans `club/`.

## R-07 Accès chiffré à la recette — choix soumis à l'utilisateur

- **Decision proposée**: sous-domaine `recette.<domaine>` servi en HTTPS par le proxy de production, qui relaie vers la
  recette ; le port 9091 n'est plus publié. C'est l'adresse prévue au départ par la SPEC 024 (session du 2026-12-14).
- **Rationale**: les ports 80 et 443, nécessaires au certificat, sont tenus par la production. Certificat reconnu, usage
  au téléphone sans avertissement.
- **Coût**: un enregistrement DNS, et une modification du proxy de production. Elle revient sur la séparation complète des
  deux piles décrite dans `docs/runbooks/recette.md`.
- **Alternatives considered**: certificat obtenu par défi DNS et servi par le proxy de la recette sur 9091 (piles séparées,
  mais jeton du fournisseur DNS à garder sur le serveur) ; certificat autosigné sur 9091 (avertissement à chaque visite, habitude dangereuse) ; tunnel
  SSH (sûr et sans changement, mais inutilisable par le bureau) ; masquer les téléphones (contraire à la demande).
- **Statut**: à trancher par l'utilisateur ; bloque le chargement sur le serveur, pas le développement.

## R-08 Refus hors de la recette chiffrée

- **Decision**: la commande refuse tout profil autre que `staging` ou `dev`. Sous `staging`, elle exige une adresse
  publique en `https://` et des cookies sécurisés. Sous `dev`, seule une adresse locale est admise.

## R-09 Membre sans téléphone

- **Decision**: `member.phone_pending` ; la contrainte devient « téléphone présent, ou membre anonymisé, ou téléphone à
  confirmer ». Saisir un téléphone remet l'indicateur à faux ; le formulaire continue de l'exiger.

## R-10 Traces

- **Decision**: les sorties ne citent que fichier, ligne et règle. Le rapport complet est affiché à l'écran et n'est écrit
  dans aucun fichier ; les exceptions de la base ne sont pas affichées telles quelles, car elles citent les valeurs.
  Une seule ligne au journal d'activité résume le chargement.

## R-11 Justificatif joint après l'import

- **Decision**: `cash_transaction.imported` marque les opérations reprises. Une route joint un fichier déjà envoyé à une
  opération `imported`, non annulée et sans justificatif. Elle est distincte de la confirmation de date.
- **Rationale**: la date ne concerne que les versements, le justificatif toutes les opérations reprises (FR-023, FR-024).
  La garde de `cash_receipt` admet déjà ce rattachement et interdit ensuite le retrait : seule l'API est à étendre.
- **Alternatives considered**: ouvrir l'ajout à toute opération validée (change la SPEC 013 sans demande) ; une seule saisie
  date et justificatif (bloque la date quand la pièce est introuvable).
- **Conséquence**: une opération n'a qu'un fichier. Si un montant annuel réunit plusieurs paiements, leurs pièces sont
  réunies dans un même PDF et la date du dernier paiement est saisie `[À CONFIRMER]`.
