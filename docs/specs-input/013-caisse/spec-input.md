### SPEC 013 — Caisse : comptes et opérations

**Branche** `013-caisse` · **Priorité** P1 (Finances) · **Dépend de** 001, 002, 003

Module Finances : permet au trésorier de tenir la caisse du club (espèces, mobile money, banque) avec un justificatif pour chaque dépense, validée par l'administrateur. Il sert au bureau même avant la mise en ligne du site. La caisse est une comptabilité de **trésorerie** (ADR-0007), pas une comptabilité en partie double.

#### User Scenarios & Testing

**US1 — Tenir les comptes de trésorerie (P1, administrateur et trésorier)**
Le club garde son argent à plusieurs endroits : espèces, Bankily, Masrvi, banque. Chaque endroit est un compte de trésorerie avec son solde.
*Test indépendant* : créer le compte « Espèces » avec un solde d'ouverture de 5 000 MRU ; l'écran Caisse affiche ce solde.

1. **Quand** je crée un compte (nom, type espèces / Bankily / Masrvi / banque, solde d'ouverture), **alors** il apparaît dans la liste avec son solde.
2. **Étant donné** que les numéros Bankily et Masrvi sont renseignés dans les paramètres (SPEC 002), **quand** je crée le compte correspondant, **alors** le numéro est rappelé à titre d'information et n'est pas ressaisi.
3. **Quand** j'ouvre l'écran Caisse, **alors** je vois le solde de chaque compte et le solde total en MRU.
4. **Quand** je désactive un compte qui a des opérations, **alors** il disparaît des choix de saisie mais reste dans l'historique ; un compte sans opération peut être supprimé.

**US2 — Enregistrer une recette (P1, trésorier)**
*Test indépendant* : enregistrer un don de 2 000 MRU reçu sur Bankily ; le solde du compte Bankily augmente de 2 000.

1. **Quand** je saisis une recette (date, montant en MRU, compte, catégorie : don, cotisation, subvention, autre, libellé, justificatif facultatif), **alors** elle est enregistrée et le solde du compte augmente.
2. **Étant donné** un montant nul, négatif ou avec décimales, **quand** j'enregistre, **alors** l'enregistrement est refusé avec le message « Le montant doit être un nombre entier de MRU supérieur à 0 ».
3. **Étant donné** une date future, **quand** j'enregistre, **alors** l'enregistrement est refusé.
4. **Étant donné** une recette de catégorie « cotisation », **alors** elle est créée par la SPEC 014 (paiement d'un membre) et non saisie ici.

**US3 — Enregistrer une dépense avec justificatif (P1, trésorier)**
*Test indépendant* : depuis un téléphone, photographier un reçu et enregistrer une dépense de 1 500 MRU ; elle apparaît « À valider ».

1. **Quand** je saisis une dépense (date, montant, compte, catégorie, libellé, bénéficiaire) et joins un justificatif (photo ou PDF), **alors** la dépense est enregistrée avec le statut « À valider » et le solde du compte n'est pas encore diminué.
2. **Étant donné** une dépense sans justificatif, **quand** j'enregistre, **alors** l'enregistrement est refusé avec le message « Joignez un justificatif ».
3. **Étant donné** une connexion qui coupe pendant l'envoi du justificatif, **alors** un bouton « Réessayer » apparaît et la saisie n'est pas perdue.
4. **Étant donné** un visiteur du site public, **quand** il tente d'ouvrir l'adresse d'un justificatif, **alors** il reçoit 404 ou 403 (jamais le fichier).

**US4 — Valider ou rejeter une dépense (P1, administrateur)**
*Test indépendant* : le trésorier saisit une dépense, l'administrateur la valide, le solde baisse.

1. **Quand** l'administrateur ouvre « Validation », **alors** il voit les dépenses « À valider » avec le justificatif affichable sans quitter l'écran.
2. **Quand** il valide, **alors** la dépense passe à « Validée », le solde du compte diminue, et son nom et la date sont enregistrés.
3. **Quand** il rejette, **alors** il doit saisir un motif ; la dépense passe à « Rejetée », sans effet sur le solde, et le trésorier la voit avec le motif.
4. **Étant donné** une dépense saisie par l'administrateur lui-même, **quand** il tente de la valider, **alors** l'action est refusée (« Une autre personne doit valider »). `[NEEDS CLARIFICATION: si l'administrateur est le seul à pouvoir valider et qu'il est aussi le seul à saisir, comment procéder ? — hypothèse : un second administrateur actif est requis pour valider ses propres saisies ; à défaut, la dépense reste « À valider »]`
5. **Étant donné** un Trésorier, **quand** il ouvre l'écran Validation, **alors** il voit la liste mais aucun bouton de validation ; l'API répond 403 s'il essaie.

**US5 — Transférer entre deux comptes (P1, trésorier)**
*Test indépendant* : transférer 10 000 MRU de « Espèces » vers « Banque » ; la somme des soldes ne change pas.

1. **Quand** je saisis un transfert (date, montant, compte source, compte destination), **alors** le solde source diminue et le solde destination augmente du même montant, dans une même transaction.
2. **Étant donné** une source identique à la destination, **alors** l'enregistrement est refusé.
3. **Étant donné** un transfert qui rend le solde source négatif, **alors** un avertissement s'affiche et l'enregistrement reste possible après confirmation. `[NEEDS CLARIFICATION: solde négatif — avertir ou bloquer ? Hypothèse : avertir]`

**US6 — Consulter le journal de caisse et l'exporter (P1)**
1. **Quand** j'ouvre le journal, **alors** je vois les opérations de la plus récente à la plus ancienne, avec filtres : période, compte, catégorie, type (recette, dépense, transfert), statut.
2. **Quand** je touche une opération, **alors** je vois son détail, son justificatif et son historique (qui a fait quoi, quand).
3. **Quand** j'exporte, **alors** je télécharge un fichier CSV des opérations filtrées, et l'export est inscrit au journal d'activité.

**US7 — Corriger une erreur sans rien effacer (P2)**
*Test indépendant* : annuler une recette de 2 000 MRU validée ; le solde revient à sa valeur d'avant, les deux lignes restent visibles.

1. **Quand** j'annule une opération validée en indiquant un motif, **alors** le système crée une opération inverse (contre-passation) liée à l'originale ; l'originale reste visible, marquée « Annulée ».
2. **Étant donné** une opération validée, **quand** j'essaie de la modifier ou de la supprimer, **alors** c'est impossible, ni par l'interface ni par l'API.
3. **Étant donné** une dépense « À valider » ou « Rejetée », **quand** son auteur la modifie, **alors** elle repasse « À valider ».

#### Edge Cases
- Justificatif de plus de 15 Mo ou de format non accepté (hors images et PDF) : refusé avec un message clair.
- Photo de justificatif : orientation EXIF corrigée et position GPS supprimée (SPEC 003) ; le PDF est conservé tel quel.
- Même opération saisie deux fois (date, montant, compte, libellé identiques) : avertissement de doublon, sans blocage.
- Deux personnes valident la même dépense en même temps : une seule validation est prise en compte (verrou optimiste), l'autre voit « Déjà traitée ».
- Compte désactivé : plus aucune saisie possible dessus.
- Exercice : les opérations sont rattachées à l'exercice de leur date. `[NEEDS CLARIFICATION: exercice = année scolaire (hypothèse, date de bascule alignée sur la SPEC 006) ou année civile ?]`
- Une catégorie utilisée ne peut pas être supprimée, seulement désactivée.

#### Requirements
- **FR-001** : Le système DOIT gérer des comptes de trésorerie (nom, type, solde d'ouverture, actif) et calculer leur solde à partir des opérations validées.
- **FR-002** : Les montants DOIVENT être des entiers en MRU, sans décimale ; seule cette devise est gérée.
- **FR-003** : Le système DOIT gérer trois types d'opérations : recette, dépense, transfert entre deux comptes.
- **FR-004** : Une dépense DOIT avoir un justificatif (image ou PDF, 15 Mo maximum) ; elle ne diminue le solde qu'une fois validée.
- **FR-005** : Seul un administrateur DOIT pouvoir valider ou rejeter une dépense ; un utilisateur NE DOIT PAS valider une dépense qu'il a saisie. Un rejet DOIT avoir un motif.
- **FR-006** : Une opération validée DOIT être immuable : ni modification ni suppression ; toute correction DOIT passer par une contre-passation liée à l'originale et motivée (ADR-0007).
- **FR-007** : Les justificatifs DOIVENT être stockés dans l'espace privé (SPEC 003, FR-006) et lus uniquement par un administrateur ou un trésorier.
- **FR-008** : L'accès à la caisse DOIT être réservé aux rôles Administrateur et Trésorier ; un Éditeur reçoit 403 sur toutes les routes de la caisse.
- **FR-009** : Le système DOIT gérer une liste de catégories de recettes et de dépenses, modifiable par l'administrateur. `[NEEDS CLARIFICATION: liste initiale des catégories — à fournir par le trésorier]`
- **FR-010** : Le journal de caisse DOIT permettre les filtres période, compte, catégorie, type, statut, et l'export CSV.
- **FR-011** : Chaque création, validation, rejet, annulation, transfert et export DOIT être inscrit au journal d'activité (qui, quoi, quand, montant), sans le contenu des justificatifs.
- **FR-012** : Cette spec DOIT introduire le rôle **Trésorier** dans l'application (évolution de la SPEC 001 déjà livrée : migration, droits, invitation, garde de route Angular).
- **FR-013** : Aucune donnée de la caisse NE DOIT être exposée par `/api/public/**` (la publication de bilans agrégés relève de la SPEC 015).

**Key Entities**
- **Compte de trésorerie** : nom, type (`ESPECES`, `BANKILY`, `MASRVI`, `BANQUE`), solde d'ouverture, actif, créé par, le.
- **Opération** : type (`RECETTE`, `DEPENSE`, `TRANSFERT`), date, montant (entier MRU), compte (source et destination pour un transfert), catégorie, libellé, bénéficiaire (dépenses), statut (`A_VALIDER`, `VALIDEE`, `REJETEE`, `ANNULEE`), saisi par, validé ou rejeté par, le, motif, opération annulée (contre-passation), exercice.
- **Catégorie d'opération** : nom FR / AR, sens (recette ou dépense), actif.
- **Justificatif** : fichier privé, type MIME, poids, opération, téléversé par, le.

#### Success Criteria
- **SC-001** : Un trésorier enregistre une dépense avec la photo de son reçu, au téléphone, en moins de 2 minutes.
- **SC-002** : À tout moment, solde d'un compte = solde d'ouverture + recettes validées − dépenses validées ± transferts (contrôle automatisé sur un jeu d'opérations aléatoires).
- **SC-003** : 100 % des routes `/api/admin/caisse/**` refusent un Éditeur (403) et une requête sans session (401) ; aucun justificatif n'est lisible sans session de rôle autorisé (test automatisé).
- **SC-004** : Aucune opération validée ne peut être modifiée ni supprimée, y compris par appel direct à l'API (test automatisé).

#### Points ouverts
- `[NEEDS CLARIFICATION: validation de toute dépense, ou seulement au-dessus d'un seuil en MRU ? — hypothèse : toute dépense est validée, sans seuil]`
- `[NEEDS CLARIFICATION: les dons reçus par Bankily/Masrvi sont-ils saisis à la main ou importés d'un relevé ? — hypothèse : saisis à la main en V1, pas d'import]`
