# Data model — SPEC 011.1

Migration `V011_1__audit_log_details.sql` : ajout seul, compatible avec la version précédente de l'API
(`out-of-order: true` déjà actif).

## `audit_log` (existante, colonnes ajoutées)

| Colonne | Type | Règle |
|---|---|---|
| `detail` | text null | objet concerné, sans l'action ; `null` pour les anciennes lignes : `label` sert alors de détail |
| `changes` | jsonb null | liste d'`ActivityChange` ; `null` sans modification |
| `search_text` | text, `GENERATED ALWAYS … STORED` | `audit_search_text(label, detail, changes)` ; jamais écrite par l'API |

Colonnes inchangées : `id`, `user_id`, `action`, `content_type`, `content_id`, `label`, `created_at`. Aucune ligne existante n'est
réécrite par l'application ; aucune route ne modifie ni ne supprime une ligne (FR-008).

Fonctions SQL `IMMUTABLE` : `audit_fold(text)` (repli) et `audit_search_text(text, text, jsonb)`. Elles ne changent plus une fois
livrées : une évolution demande une nouvelle fonction et une nouvelle colonne.

## `ActivityChange` (élément de `changes`)

| Champ | Type | Règle |
|---|---|---|
| `field` | texte | libellé français du champ, langue comprise si utile (« nom arabe ») |
| `from`, `to` | texte ou `null` | valeurs affichables figées ; `null` = « (vide) » |
| `masked` | booléen | vrai pour une donnée sensible, un texte long ou une image : `from` et `to` sont `null` |

Règles : un champ inchangé n'est jamais cité ; un enregistrement donne une activité, sauf paramètres et catégorie d'un membre
(FR-002). Montants : « 8 500 MRU ». Dates : « 24 déc. 2026 ». Rôles et statuts : noms français.

## Modules complétés

| Activité | Changements avec valeurs | Sans valeur |
|---|---|---|
| Rôle, statut d'un compte (nom dans `detail`) | rôle, statut | — |
| Paramètres | valeur du paramètre | e-mails, logo |
| Compte de caisse | nom, solde d'ouverture, statut | — |
| Catégorie de caisse | nom, nom arabe, statut | — |
| Opération (SPEC 013.1) | montant, date, compte, catégorie, libellé | bénéficiaire, justificatif |
| Subvention | bailleur, titre, montant accordé, dates, référence de la convention | fichier de la convention, action et partenaire liés |
| Barème | montant par catégorie, délai | — |
| Catégorie d'un membre | catégorie | — |
| Fiche d'un membre | — | chaque champ changé |
| Action | date, année scolaire, mise en avant | photo, textes FR / AR, résultats |
| Actualité, accroche, constat, qui sommes-nous, publics | dates et valeurs courtes | textes FR / AR, image |
| Bureau, partenaire | nom, fonction, lien, visibilité | portrait, logo |

## `ActivityDomain` (énumération, non stockée)

| Valeur | Libellé | Pastille | Codes d'action |
|---|---|---|---|
| `CONTENT` | Contenu | verte | `action.*`, `news.*`, `hero.*`, `findings.*`, `about.*`, `board-member.*`, `partner.*`, `audience.*`, `media.*` |
| `MESSAGES` | Messages | bleue | `message.*`, `messages.*` |
| `CASH` | Caisse | orange | `cash.*` |
| `MEMBERS` | Membres | neutre | `member.*`, `due.*` |
| `CARDS` | Cartes | rouge clair | `card.*` |
| `REPORTS` | Rapports | neutre | `report.exported`, `grant.*`, `transparency.*`, `audit-log.exported` |
| `USERS` | Utilisateurs | bleue | `INVITATION`, `INVITATION_RESENT`, `ROLE_CHANGED`, `ACCOUNT_*`, `SESSIONS_REVOKED` |
| `SETTINGS` | Paramètres | neutre | `SETTING_UPDATED` |
| `LOGIN` | Connexion | neutre | `LOGIN`, `PASSWORD_CHANGED` |
| `OTHER` | Autre | neutre | tout code absent du catalogue |

Le catalogue énumère chaque code en entier, avec sa phrase ; les `*` ci-dessus ne sont qu'un résumé.

Nouveau code : `audit-log.exported`, type de contenu `AUDIT_LOG` ; visible des seuls administrateurs dans le fil (`ActivityScope`).

## Conservation et effacement

Purge inchangée : 24 mois, 10 ans pour la finance (`[À CONFIRMER]`). `detail` et `changes` partent avec la ligne.

Un libellé d'opération saisi à la main peut contenir un nom. Sur demande d'effacement, la procédure de la SPEC 013.1 est étendue :
un administrateur de la base, après sauvegarde, met aussi à jour `label`, `detail` et `changes` des lignes identifiées de
`audit_log` dans la même transaction. `search_text` se recalcule seul.
