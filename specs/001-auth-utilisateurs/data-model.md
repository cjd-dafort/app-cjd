# Data Model — SPEC 001

Migration : `api/src/main/resources/db/migration/V001__auth.sql` (une seule, jamais modifiée une fois commitée).
Clés primaires UUID v7. Horodatages en `timestamptz` (UTC en base, fuseau `Africa/Nouakchott` à l'affichage).
Les tables de Spring Session sont créées par la même migration (schéma fourni par Spring Session JDBC, PostgreSQL).

## utilisateur

| Colonne | Type | Contraintes | Remarque |
|---|---|---|---|
| `id` | uuid | PK | UUID v7 |
| `email` | text | NOT NULL, UNIQUE | normalisé (trim + minuscules) ; `CHECK (email = lower(btrim(email)))` |
| `nom` | text | NOT NULL | initiales calculées à l'affichage (non stockées) |
| `role` | text | NOT NULL, `CHECK IN ('ADMIN','EDITEUR')` | |
| `statut` | text | NOT NULL, `CHECK IN ('INVITE','ACTIF','DESACTIVE')` | |
| `mot_de_passe_hash` | text | NULL | encodage préfixé `{argon2}…` ; NULL = connexion par lien seulement |
| `derniere_activite` | timestamptz | NULL | mise à jour au plus toutes les 5 min (R-10) |
| `created_at`, `updated_at` | timestamptz | NOT NULL | |
| `updated_by` | uuid | NULL, FK `utilisateur` | NULL pour l'amorçage |

Méthode de connexion affichée (FR-008) : « mot de passe » si `mot_de_passe_hash` n'est pas NULL, sinon « lien ».

### Transitions de statut

```text
INVITE ──(ouvre l'invitation)──▶ ACTIF ──(désactivation)──▶ DESACTIVE
  ▲                                ▲                            │
  └──(renvoi d'invitation : reste INVITE)                       │
                                   └────────(réactivation)──────┘
```

- `INVITE → ACTIF` : à la consommation d'un jeton `INVITATION` (la personne est connectée immédiatement).
- `ACTIF → DESACTIVE` : refusé si c'est le dernier administrateur actif (FR-007) ; supprime toutes les sessions.
- `DESACTIVE → ACTIF` : par l'administrateur seulement ; le compte conserve son rôle et son mot de passe.
- Un compte `INVITE` désactivé passe à `DESACTIVE` ; sa réactivation le remet à `INVITE` si aucune connexion n'a jamais eu lieu (hypothèse, à confirmer).

### Règles de validation
- E-mail : format valide, unique après normalisation.
- Nom : non vide, 1 à 100 caractères.
- Rôle : `ADMIN` ou `EDITEUR` ; seul un administrateur modifie un rôle (FR-006).
- Mot de passe : au moins 10 caractères (US4) ; jamais journalisé ni renvoyé par l'API.
- Invariant : au moins un utilisateur `ADMIN` + `ACTIF` à tout moment (FR-007).

## jeton_connexion

| Colonne | Type | Contraintes | Remarque |
|---|---|---|---|
| `id` | uuid | PK | |
| `utilisateur_id` | uuid | NOT NULL, FK `utilisateur` ON DELETE CASCADE | |
| `jeton_hash` | bytea | NOT NULL, UNIQUE | SHA-256 de 32 octets aléatoires |
| `type` | text | NOT NULL, `CHECK IN ('CONNEXION','INVITATION','REINITIALISATION')` | |
| `expire_le` | timestamptz | NOT NULL | +15 min (CONNEXION, REINITIALISATION), +7 jours (INVITATION) |
| `utilise_le` | timestamptz | NULL | NULL tant que non consommé |
| `created_at` | timestamptz | NOT NULL | |

- Index sur `(utilisateur_id, type)` pour invalider les jetons précédents.
- Un jeton est valable si `utilise_le IS NULL AND expire_le > maintenant` **et** si c'est le plus récent de son type pour l'utilisateur.
- Purge : les jetons expirés depuis plus de 7 jours sont supprimés par une tâche planifiée (à prévoir dans la spec d'exploitation ; sans impact fonctionnel).

## journal (créée ici, voir research R-07)

| Colonne | Type | Contraintes |
|---|---|---|
| `id` | bigint | PK, identité |
| `utilisateur_id` | uuid | NULL, FK `utilisateur` (acteur ; NULL si inconnu) |
| `action` | text | NOT NULL |
| `type_contenu` | text | NOT NULL (ici : `UTILISATEUR`) |
| `contenu_id` | text | NULL (id de l'utilisateur concerné) |
| `libelle` | text | NULL, sans e-mail ni secret |
| `cree_le` | timestamptz | NOT NULL |

Index sur `(cree_le DESC)`.

## Session (Spring Session JDBC)

Tables `spring_session` et `spring_session_attributes` (schéma officiel). `principal_name` = identifiant de l'utilisateur ;
attribut « appareil » = user-agent abrégé. Expiration : 30 jours d'inactivité (2 592 000 s).

## Événement `ActiviteEffectuee`

`record ActiviteEffectuee(UUID acteur, String action, String typeContenu, String contenuId, String libelle, Instant quand)`,
publié par le module `auth`, enregistré dans `journal` par un écouteur transactionnel de `commun`.
