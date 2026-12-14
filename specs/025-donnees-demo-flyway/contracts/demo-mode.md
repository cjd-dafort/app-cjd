# Contrat — mode démonstration (SPEC 025)

Interface exposée aux exploitants : un réglage d'environnement et des messages de démarrage. Aucune route HTTP.

## Entrée

| Variable | Propriété | Valeurs | Défaut |
|---|---|---|---|
| `CJD_DEMO_MODE` | `cjd.demo.mode` | `true` / `false` | `false` |
| `SPRING_PROFILES_ACTIVE` | profils Spring | `dev`, `staging`, `prod`… | aucun |

Positionnée : `infra/compose.staging.yml` (déjà), `start-demo.sh` du skill `demo-local`. Jamais dans
`infra/compose.yml` ni `infra/.env.example`.

## Comportement au démarrage

| Cas | Résultat | Journal |
|---|---|---|
| mode absent | démarrage normal | — |
| mode + `prod` | arrêt, code ≠ 0, avant tout accès base | `Mode démonstration refusé sous le profil prod (SPEC 025, FR-005)` |
| mode, lots en attente | lots appliqués en une transaction, après la structure | `Démonstration : N lot(s) appliqué(s) : V…, V…` |
| mode, aucun lot en attente | rien | `Démonstration : à jour (dernier lot V…)` |
| lot modifié après application | arrêt | message Flyway de somme de contrôle + `écrire un nouveau lot ou remettre à zéro` |
| lot en échec (donnée, photo) | arrêt, transaction annulée, fichiers supprimés | `Démonstration : échec du lot V… : <donnée en cause>` |
| `migrate` / `create-admin` avec le mode | lots ignorés | — |

## Remise à zéro

- Local : `docker compose -f infra/compose.dev.yml down -v` puis supprimer `api/data/media`, redémarrer l'API.
- Recette : workflow `staging-reset.yml` (SPEC 024).
