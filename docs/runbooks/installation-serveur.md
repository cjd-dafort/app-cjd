# Installer le serveur de production (SPEC 012, US4)

But : sur un VPS vierge, démarrer tout le site par une commande et créer le premier administrateur.
Durée visée : moins de 2 heures, DNS compris (SC-007).

Valeurs encore inconnues : domaine `[À CONFIRMER]`, présence d'un reverse proxy déjà installé sur le VPS
`[À CONFIRMER]` (si oui, Caddy ne peut pas prendre les ports 80 et 443 : à trancher avant l'installation).

## 1. Prérequis

- VPS Linux 64 bits avec systemd (Ubuntu ou Debian récents), 2 vCPU, 4 Go de mémoire, 40 Go de disque.
- Adresse IPv4 fixe ; **PTR** (DNS inverse) réglé chez l'hébergeur sur `mail.<domaine>` (spec technique §12).
- Docker Engine et le greffon Docker Compose v2 installés depuis le dépôt officiel de Docker.
- Accès SSH par clé pour la personne qui installe.

## 2. Utilisateur et pare-feu

```bash
sudo adduser --disabled-password --gecos "" cjd
sudo usermod -aG docker cjd
sudo ufw default deny incoming
sudo ufw allow 22/tcp     # SSH
sudo ufw allow 80/tcp     # HTTP (redirigé vers HTTPS, certificats)
sudo ufw allow 443/tcp    # HTTPS
sudo ufw allow 25/tcp     # SMTP entrant (Stalwart)
sudo ufw allow 465/tcp    # SMTP de soumission chiffré
sudo ufw allow 993/tcp    # IMAP chiffré
sudo ufw enable
```

Aucun autre port : la supervision (Uptime Kuma, `127.0.0.1:3001`) ne s'ouvre que par tunnel SSH
(`ssh -L 3001:127.0.0.1:3001 cjd@<serveur>`). Docker contourne `ufw` pour les ports **publiés** : seuls ceux de
`compose.yml` le sont, et la supervision n'est liée qu'à `127.0.0.1`.

## 3. Code et configuration

```bash
sudo mkdir -p /opt/cjd && sudo chown cjd: /opt/cjd
sudo -iu cjd
git clone https://github.com/<compte>/app-cjd.git /opt/cjd
cd /opt/cjd/infra
cp .env.example .env && chmod 600 .env
```

Remplir `infra/.env` à partir des commentaires de `.env.example` (aucune valeur ne doit rester `change-moi`) :
mots de passe tirés par `openssl rand`, `VERSION` = dernière version publiée (`X.Y.Z`), clé **publique** `age` de
sauvegarde (voir `docs/runbooks/restauration.md`, § clé). `.env` ne quitte jamais le serveur et n'est jamais versionné.

Si une variable obligatoire manque, `docker compose` refuse de démarrer et nomme la variable.

## 4. Journaux

```bash
sudo mkdir -p /etc/systemd/journald.conf.d
sudo install -m 644 /opt/cjd/infra/host/journald-cjd.conf /etc/systemd/journald.conf.d/cjd.conf
sudo systemctl restart systemd-journald
```

Les journaux des conteneurs sont gardés 30 jours au plus. Lecture : `journalctl CONTAINER_TAG=cjd-api -f`.

## 5. DNS (chez le registraire, hors automatisation)

| Enregistrement | Valeur |
|---|---|
| `A <domaine>` et `A www.<domaine>` | IPv4 du VPS |
| `A mail.<domaine>` | IPv4 du VPS |
| `MX <domaine>` | `mail.<domaine>` (priorité 10) |
| SPF `TXT <domaine>` | `v=spf1 mx -all` |
| DKIM | clé générée par Stalwart (interface d'administration) |
| DMARC `TXT _dmarc.<domaine>` | `v=DMARC1; p=none` les deux premières semaines, puis `p=quarantine` |

Attendre que `dig +short <domaine>` donne l'adresse du VPS avant le démarrage : Caddy demande alors les certificats.

## 6. Démarrage

```bash
cd /opt/cjd/infra
docker compose pull
docker compose up -d --wait
docker compose ps        # tous les services « healthy » ou « running »
```

## 7. Premier administrateur

```bash
docker compose run --rm api create-admin presidente@<domaine> "Prénom Nom"
```

Réponse attendue : `Compte administrateur créé pour p***@<domaine de l'adresse>. Connexion : https://<domaine>/admin (lien par e-mail).`
Une adresse déjà connue n'est jamais modifiée. La commande sert aussi de secours si plus aucun administrateur ne
peut se connecter.

## 8. Première connexion

Ouvrir `https://<domaine>/admin`, saisir l'adresse, ouvrir le lien reçu par e-mail. Ensuite : inviter les autres
membres du bureau depuis le backoffice (SPEC 001), régler la supervision (`docs/runbooks/supervision.md`) et faire
une restauration d'essai (`docs/runbooks/restauration.md`).
