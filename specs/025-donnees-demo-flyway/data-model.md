# Modèle de données — SPEC 025

Aucune table métier nouvelle. Deux objets techniques, et une convention pour les lots.

## Table `flyway_demo_history` (créée par Flyway)

Historique des lots de démonstration, de même forme que `flyway_schema_history` (gérée par Flyway, jamais écrite à la
main). Absente en production : aucune instance `demoFlyway` n'y est créée (R-01, R-05).

## Réglage `cjd.demo.mode`

| Valeur | Effet |
|---|---|
| absent / `false` (défaut) | aucun lot de démonstration ; `flyway_demo_history` n'existe pas |
| `true`, profil `prod` actif | démarrage refusé avant la connexion à la base (FR-005) |
| `true`, autre profil (`dev`, `staging`, aucun) | lots en attente appliqués au démarrage, après la structure ; jamais pendant `migrate` / `create-admin` |

## Lot de démonstration

- Emplacement : `api/src/main/resources/db/demo/` (SQL) et `mr.cjd.site.demo.migration` (Java, photos).
- Nom : `V<spec d'origine>_<n>__<objet>` (ex. `V002_1__settings.sql`, `V006_1__actions_photos.java`) ; un numéro
  par spec d'origine, l'ordre suit les dépendances (médias avant contenus qui les citent).
- Appliqué une seule fois ; immuable une fois fusionné (somme de contrôle vérifiée) ; correction = nouveau lot.
- Insertions seulement, `ON CONFLICT DO NOTHING`, UUID v7 figés (R-02, R-03) ; contenus uniques déjà présents (paramètres,
  accroche, constat…) remplis par `UPDATE` seulement s'ils sont vides ; médias retrouvés par `demo_media(nom, emplacement)`
  (R-11).
- Contenu publié FR + AR ; champs absents de la maquette laissés nuls → `[À CONFIRMER]` (FR-004).
- Marquage : les lignes de démonstration ne portent aucune colonne dédiée ; elles se reconnaissent à leurs UUID figés
  (liste dans `DemoIds`, utilisée par les tests).

## Volumes attendus après chargement (test SC-001 / SC-003)

| Objet | Nombre | Source |
|---|---|---|
| Actions publiées | 8 | `scripts/demo/data.mjs` → `actions` |
| Membres du bureau | 6 | `members` |
| Partenaires | 3 | `partners` |
| Messages de test | 3 | `messages` |
| Actualités | 3 | `news` |
| Membres (SPEC 014) | 3, nommés `[DÉMO] …` | `seed-demo.mjs`, fonction des membres |
| Médias | logo + accroche + 8 actions + 6 portraits + logos partenaires (compte exact fixé par le lot) | |

Les nombres exacts de la caisse et des rapports sont repris du script au moment de l'écriture des lots et figés dans
`DemoIds` ; le test vérifie ces nombres, pas des valeurs recopiées ici.
