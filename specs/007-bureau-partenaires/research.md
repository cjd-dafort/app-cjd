# Research — SPEC 007

**R-01 Nom unique.** Décision : un seul champ `name`, non traduit. Raison : noms propres ; maquette. Alternative écartée :
`name_fr`/`name_ar` (saisie doublée, risque d'erreur).

**R-02 Nommage.** « Membre du bureau » = `BoardMember` (et non `Member`, réservé aux adhérents du module Finances,
SPEC 014) ; « Public cible » = `Audience` ; « Partenaire » = `Partner` ; « Ancien » = `FORMER`, « Actif » = `ACTIVE`.
Ajoutés à `docs/glossary.md` avant le code. Routes : `/api/admin/board-members`, `/api/admin/partners`,
`/api/admin/audiences` ; publiques : `/api/public/team`, `/api/public/partners`, `/api/public/audiences`. Écran :
`/board`. Le glossaire existant (« Bureau (équipe) → `Board` ») est précisé.

**R-03 Publication immédiate.** Décision : colonnes uniques, sans `draft` ni jeton d'aperçu ; chaque écriture est
journalisée et vide le cache. Raison : FR-002 ; bandeau de la maquette.

**R-04 Archivage.** Membre : colonne `status` (`ACTIVE`/`FORMER`) ; passage à `ACTIVE` = dernière position des actifs.
Partenaire : booléen `visible`. L'ordre est unique par table (les anciens gardent leur rang).

**R-05 Lien du partenaire.** Validation côté API : URI absolue `http`/`https` avec hôte, ≤ 300 caractères ; refus de
`javascript:`, `data:`, identifiants dans l'URL. Rendu : `target="_blank" rel="noopener noreferrer"`.

**R-06 Verrou optimiste et ordre.** Colonne `version` (JPA `@Version`) ; conflit → 409 avec auteur et heure, comme les
actions. `PUT …/order` reçoit la liste complète des identifiants ; refus (409) si elle ne correspond pas à l'ensemble
actuel (ajout concurrent) ; appliqué en une transaction.

**R-07 Composant d'ordre.** Le motif glisser-déposer CDK + Monter/Descendre + annonce existe dans l'écran Actions et
revient ici deux fois : extraction en `ui-sortable-list` (règle des composants réutilisables).

**R-08 Écarts maquette.** (a) Formulaires membre/partenaire/public : pas de planche → composition à partir des
composants `ui` (champ à compteur, sélecteur de média, feuille/panneau). (b) Édition des publics au téléphone : absente
de la planche mobile → ajoutée (parité desktop/mobile). (c) La planche mobile dit « Maintenez une ligne pour changer
l'ordre » : le maintien seul n'est pas accessible → boutons Monter/Descendre ajoutés (WCAG 2.5.7). (d) Textes d'exemple
des publics : non repris en migration (principe V).

**R-09 Publics fixes.** La migration crée les 4 lignes (clés `PUBLIC`, `NGO`, `COMPANY`, `INSTITUTION`) avec titres et
textes **vides** ; le site affiche le repère `[À CONFIRMER]` pour un public sans texte FR. Pas d'API de création ni de
suppression. Alternative écartée : reprendre les textes de la maquette (contiennent des moyens de don non confirmés).

**R-10 Droits.** URL : `DELETE` sur `board-members` et `partners` = ADMIN ; `PUT`/`PATCH` sur `audiences` = ADMIN ;
`GET audiences` = ADMIN ou EDITOR ; le reste = ADMIN ou EDITOR. `@PreAuthorize` en défense en profondeur.

**R-11 Médias.** `TeamMediaUsage` déclare au module `media` les portraits et logos utilisés (empêche leur nettoyage).
Portrait : recadrage 1:1 via `media-crop` ; logo : fichier PNG/SVG/WebP, affiché `object-fit: contain`.

**R-12 Cache.** Cache Caffeine `team-public`, une entrée par ressource et par langue ; vidé `AFTER_COMMIT` sur
`TeamChanged`.

**R-13 Initiales.** Calculées côté site (première lettre de deux premiers mots du nom) ; fond bleu de la charte ;
`aria-hidden` (le nom est déjà lu). Réutilise `ui-avatar`.
