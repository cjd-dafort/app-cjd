# Restaurer le site après un incident (SPEC 012, US2)

Objectif : site public et backoffice de retour, avec les contenus de la dernière sauvegarde réussie, **en moins de
30 minutes** sur une machine vierge (SC-003). Perte maximale : les modifications faites depuis 03 h 00 la nuit
précédente.

Valeurs encore inconnues : destination hors serveur `[À CONFIRMER]`, détenteurs de la clé privée `[À CONFIRMER]`.

## 0. La clé de sauvegarde (à faire une fois, à l'installation)

Les sauvegardes sont chiffrées avec une clé **publique** (sur le serveur) ; seule la clé **privée** permet de les
lire. Sans clé privée, aucune sauvegarde n'est récupérable : la garder à **deux endroits au moins**, hors du serveur.

```bash
# Sur un poste de confiance (outil age : https://age-encryption.org) :
age-keygen -o cjd-backup.key          # affiche « Public key: age1… »
```

- `age1…` (publique) → `BACKUP_AGE_RECIPIENT` dans `infra/.env` du serveur.
- `cjd-backup.key` (privée) → gestionnaire de mots de passe du bureau **et** clé USB rangée par un second
  détenteur `[À CONFIRMER]`. Jamais sur le serveur, jamais dans le dépôt, jamais par e-mail.
- Changer de clé = générer une nouvelle paire, remplacer `BACKUP_AGE_RECIPIENT` ; garder l'ancienne clé privée
  14 jours (les sauvegardes déjà faites en dépendent).

## 1. Préparer la machine (≈ 10 min)

Suivre `docs/runbooks/installation-serveur.md` §1 à §4 (Docker, utilisateur, pare-feu, dépôt, `infra/.env`,
journaux), **sans** démarrer la pile. Reprendre dans `infra/.env` les valeurs de l'ancien serveur (gestionnaire de mots
de passe du bureau), en particulier `VERSION` = version qui tournait au moment de la sauvegarde (affichée par la
restauration, sinon la dernière publiée) et `BACKUP_REMOTE` / `RCLONE_CONFIG_OFFSITE_*`.

Si l'adresse IP change : mettre à jour les enregistrements DNS (`A`, PTR) — voir l'installation §5.

## 2. Restaurer (≈ 10 min)

```bash
cd /opt/cjd/infra
docker compose pull
docker compose up -d --wait db                       # la base seule, vide
docker compose run --rm backup list                  # sauvegardes disponibles, réussies ou non
# Clé privée copiée le temps de la commande, puis effacée :
docker compose run --rm -v "$HOME/cjd-backup.key:/run/age.key:ro" restore latest
shred -u "$HOME/cjd-backup.key"
docker compose up -d --wait
```

- Une date précise : `restore 2026-12-04` au lieu de `latest`.
- Les fichiers sont déjà sur la machine (dossier `infra/backups/`) : ajouter `--from-local`.
- La pile contient déjà des données : la restauration refuse (« La pile contient déjà des données ; relancer avec
  --force pour les écraser. »). Arrêter d'abord les services (`docker compose stop api site proxy mail monitor`), puis
  relancer avec `--force` **seulement** si l'on veut vraiment écraser ces données.
- « Empreinte fausse » : le fichier est abîmé ; essayer la sauvegarde de la veille.

## 3. Contrôler (≈ 5 min)

| Contrôle | Attendu |
|---|---|
| `https://<domaine>/fr` et `/ar` | contenus publiés présents, photos affichées |
| Backoffice : connexion par lien magique | arrivée sur l'accueil |
| Backoffice : recadrer une photo existante | accepté (l'original de `private/` est revenu) |
| Justificatif d'une dépense (après la SPEC 013) | lisible par administrateur et trésorier, refusé à l'éditeur |
| Messagerie : ouvrir une boîte aux lettres | messages présents |
| Supervision (tunnel SSH, `http://localhost:3001`) | moniteurs présents |

Puis ajouter une ligne dans `docs/runbooks/journal-restaurations.md`.

## 4. Exercice trimestriel (FR-015)

Chaque trimestre :

1. le workflow **Restore test** (GitHub Actions) refait automatiquement l'aller-retour sur une pile de test ;
2. un membre du bureau refait l'exercice **à la main** sur une machine jetable, avec la vraie clé privée et la vraie
   destination, chronomètre en main (cette procédure, §1 à §3), puis le consigne dans `journal-restaurations.md`.

Un exercice manqué se rattrape le mois suivant ; deux trimestres sans exercice consigné = alerte au bureau.
