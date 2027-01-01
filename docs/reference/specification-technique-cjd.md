# Spécification technique — Site et backoffice du C.J.D.

| | |
|---|---|
| Version | 1.0 — octobre 2026 |
| Auteur | Fodiye Camara |
| Statut | Proposition à valider |
| Document lié | `specification-fonctionnelle-cjd.md` (SPEC 001 à 015) |
| Méthode | Spec-driven development avec GitHub Spec Kit + Claude Code |

> Ce document **remplace le §3 « Socle technique commun »** de la spécification fonctionnelle. En cas d'écart, c'est lui qui fait foi pour les choix techniques.

---

## 0. Mode d'emploi avec Spec Kit

| Partie | Usage |
|---|---|
| §2 Contexte technique | À coller en tête de **chaque** `/speckit.plan`, suivi du « Contexte technique » propre à la spec |
| §5 ADR | À copier dans `docs/adr/` du dépôt ; `/speckit.plan` et `/speckit.analyze` les citent |
| §6 à §12 | Référence pour `/speckit.tasks` et `/speckit.implement` (structure, conventions, sécurité, déploiement) |
| §13 Contrôle constitution | À ajouter à la constitution (`/speckit.constitution`) comme règles vérifiables |

---

## 1. Contraintes qui guident les choix

| Contrainte | Conséquence technique |
|---|---|
| Un seul développeur, bénévole, qui maîtrise Java et Angular | Pile Spring Boot + Angular ; pas de nouveau langage ; peu de pièces mobiles |
| Le projet doit pouvoir être repris par un autre développeur | Technologies répandues, versions LTS, documentation et ADR dans le dépôt |
| Budget : le VPS existant, pas de service payant obligatoire | Tout est auto-hébergeable ; services externes gratuits seulement en secours |
| Visiteurs sur mobile, réseau lent, en Mauritanie | Rendu serveur, page légère, images optimisées, cache HTTP |
| Bilingue FR / AR avec écriture de droite à gauche | Propriétés CSS logiques, `dir` posé côté serveur, contenus en paires FR/AR |
| Backoffice utilisé surtout au téléphone | Application Angular installable (manifeste web), interface tactile |
| Déploiement Docker Compose d'abord, Kubernetes ensuite | Application « 12 facteurs » dès la V1 : configuration par variables, API sans état, sondes de santé, journaux sur la sortie standard |
| Volume faible : quelques milliers de visites par mois, moins de 10 comptes | Une instance de chaque service suffit ; pas de cache distribué ni de file de messages |

---

## 2. Contexte technique (format Spec Kit)

> Bloc à coller dans chaque `/speckit.plan`. Les versions sont celles stables en octobre 2026, à figer dans le dépôt au démarrage.

```markdown
## Technical Context

**Language/Version**: Java 25 (LTS) pour l'API ; TypeScript 6 pour le front (Node.js ≥ 24.15)
**Primary Dependencies**:
  - API : Spring Boot 4.1 (Spring Framework 7) — Web MVC, Security, Session JDBC,
    Data JPA, Validation, Mail, Actuator ; Spring Modulith ; Flyway ; springdoc-openapi ;
    Bucket4j ; Thumbnailator + TwelveMonkeys ImageIO
  - Front : Angular 22 (standalone, signals, zoneless), @angular/ssr, Angular CDK,
    Tailwind CSS 4, Transloco, @angular/service-worker (backoffice)
**Storage**: PostgreSQL 18 ; médias sur volume de fichiers derrière une interface
  `StockageMedias` (implémentation S3 prévue pour Kubernetes)
**Testing**: JUnit 5, AssertJ, Spring Boot Test, Testcontainers (PostgreSQL),
  Spring Modulith verify ; Vitest (Angular) ; Playwright (E2E) ; axe-core ; Lighthouse CI
**Target Platform**: Linux VPS ; V1 Docker Compose ; V2 Kubernetes (kubeadm) + ArgoCD
**Project Type**: web — monorepo `api/` (Maven) + `web/` (espace Angular : `site`, `admin`, `ui`)
**Performance Goals**: LCP < 2,5 s en 4G lente ; accueil < 1 Mo ; API p95 < 200 ms
**Constraints**: FR/AR + RTL ; WCAG 2.2 AA ; aucun cookie ni traceur sur le site public ;
  fonctionne sans JavaScript côté site public ; un seul VPS
**Scale/Scope**: ~5 000 visites/mois, < 10 comptes backoffice, ~18 écrans backoffice (3 rôles : administrateur, éditeur, trésorier),
  1 page publique bilingue + pages d'actualités
```

---

## 3. Vue d'ensemble de l'architecture

### 3.1 Conteneurs

```mermaid
flowchart LR
  V[Visiteur<br/>navigateur mobile] -->|HTTPS| P
  B[Membre du bureau<br/>backoffice] -->|HTTPS| P
  subgraph VPS["VPS — Docker Compose"]
    P[Caddy<br/>reverse proxy + TLS]
    S[site<br/>Angular SSR · Node]
    A[admin<br/>fichiers statiques]
    API[api<br/>Spring Boot]
    DB[(PostgreSQL)]
    M[(volume médias)]
    MAIL[Stalwart<br/>serveur e-mail]
    BK[backup<br/>pg_dump + archives]
  end
  P -->|/fr, /ar, /| S
  P -->|/admin| A
  P -->|/api| API
  P -->|/media| M
  S -->|HTTP interne| API
  API --> DB
  API --> M
  API -->|SMTP 587| MAIL
  MAIL -->|SMTP 25| INTERNET[(Boîtes des destinataires)]
  BK --> DB
  BK --> M
```

### 3.2 Flux principaux

**Affichage d'une page publique**

```mermaid
sequenceDiagram
  participant V as Visiteur
  participant C as Caddy
  participant S as site (SSR)
  participant A as api
  V->>C: GET /ar
  C->>S: GET /ar (cache 60 s)
  S->>A: GET /api/public/page?lang=ar
  A-->>S: JSON (contenus publiés, cache 60 s)
  S-->>C: HTML complet, dir="rtl", état transféré
  C-->>V: HTML compressé (Brotli/gzip)
  Note over V: Hydratation : onglets, copier le numéro, formulaire
```

Une route publique agrégée (`/api/public/page`) renvoie en un seul appel tout le contenu de la page d'accueil. Le rendu serveur ne fait ainsi qu'un aller-retour avec l'API.

**Publication d'un contenu**

1. Le backoffice envoie `POST /api/admin/actions/{id}/publier`.
2. L'API copie la version de travail dans les colonnes publiées (transaction), écrit le journal, publie un événement `ContenuPublie`.
3. Un écouteur vide le cache `page-publique` de l'API.
4. Le cache HTTP de Caddy / SSR expire au plus tard 60 s après : le site est à jour en moins d'une minute, sans reconstruction.

**Message du formulaire de contact**

1. `POST /api/public/messages` → validation, anti-spam, enregistrement.
2. Événement `MessageRecu` → envoi asynchrone de la copie e-mail via Stalwart, avec 3 essais.
3. Le backoffice voit le message immédiatement (compteur de non-lus).

**Connexion par lien magique** : décrit en SPEC 001 ; le jeton n'est stocké que haché, l'e-mail part par le même canal que ci-dessus (voir ADR-0004 pour la délivrabilité).

---

## 4. Choix technologiques

### 4.1 API

| Élément | Choix | Pourquoi | Écarté |
|---|---|---|---|
| Langage | Java 25 LTS | Maîtrisé, LTS jusqu'en 2033, threads virtuels | Kotlin (pas de gain ici) |
| Framework | Spring Boot 4.1 | Écosystème complet (sécurité, mail, JPA), connu du marché | Quarkus, Micronaut (moins répandus pour une reprise) |
| Architecture | Monolithe modulaire avec Spring Modulith | Modules par fonctionnalité, frontières vérifiées par test (ADR-0001) | Microservices (surdimensionné), hexagonal strict (trop de cérémonie) |
| Persistance | Spring Data JPA (Hibernate 7) + `jsonb` pour les versions de travail | Simple pour du CRUD ; `jsonb` évite une table « brouillon » par contenu | jOOQ (plus de code), Spring Data JDBC (moins outillé pour `jsonb`) |
| Migrations | Flyway | Scripts SQL versionnés, lisibles | Liquibase (XML/YAML plus verbeux) |
| Sécurité | Spring Security + Spring Session JDBC | Sessions révocables, cookie `HttpOnly` (ADR-0002) | JWT |
| Validation | Jakarta Bean Validation | Messages FR centralisés | — |
| Documentation API | springdoc-openapi | Contrat OpenAPI généré, sert aux types TypeScript du front | Contrat écrit à la main |
| Limitation de débit | Bucket4j (mémoire) | Une seule instance d'API | Redis (inutile à ce volume) |
| Cartes de membre (SPEC 021) | Java2D + Apache PDFBox, QR code ZXing | Un seul rendu pour le PDF et le PNG, arabe mis en forme par le JDK, licences Apache-2.0 (ADR-0010) | OpenHTMLtoPDF (LGPL, RTL via ICU4J) |
| Images | Thumbnailator + TwelveMonkeys ImageIO | Redimensionnement, WebP, correction d'orientation, en Java pur | ImageMagick en sous-processus (dépendance système) |
| E-mail | Spring Mail + modèles Thymeleaf | SMTP standard, indépendant du serveur choisi (ADR-0004) | SDK propriétaire d'un fournisseur |
| Tâches planifiées | `@Scheduled` + ShedLock (JDBC) | Publication programmée, purge ; ShedLock évite les doublons le jour où il y a deux instances sur Kubernetes | Quartz (trop lourd) |

### 4.2 Front

| Élément | Choix | Pourquoi | Écarté |
|---|---|---|---|
| Framework | Angular 22 (standalone, signals, zoneless) | Maîtrisé ; même outil pour le site et le backoffice | Next.js / Astro (autre écosystème à maintenir) |
| Site public | Angular SSR à la demande + hydratation incrémentale | Référencement, aperçus WhatsApp, lisible sans JS, toujours à jour (ADR-0005) | Pré-rendu statique (reconstruction à chaque publication), SPA seule |
| Backoffice | Angular SPA, installable (manifeste + service worker pour l'enveloppe) | Usage mobile, icône sur l'écran d'accueil | Application native |
| Style | Tailwind CSS 4 + jetons de design (couleurs, polices de la maquette) | Utilitaires logiques `ms-*`, `pe-*` adaptés au RTL ; pas de thème à surcharger | Angular Material (look imposé, lourd), Bootstrap |
| Composants | Angular CDK (glisser-déposer, a11y, overlay) + bibliothèque maison `ui` | Accessibilité sans imposer de style | PrimeNG (poids, style) |
| Traduction de l'interface | Transloco, dictionnaires JSON `fr.json` / `ar.json` | Changement de langue à l'exécution, un seul build SSR pour `/fr` et `/ar` | `@angular/localize` (un build par langue, plus lourd à servir en SSR) |
| Appels API | `HttpClient` + `httpResource` ; types générés depuis OpenAPI (`openapi-typescript`) | Contrat partagé, erreurs de typage à la compilation | Types écrits à la main |
| Formulaires | Reactive Forms typés | Validation riche, messages d'erreur par champ | Template-driven |
| Polices | Bricolage Grotesque, Readex Pro, auto-hébergées en sous-ensembles | Pas d'appel à Google Fonts (vitesse, vie privée) | CDN Google Fonts |

### 4.3 Données et fichiers

| Élément | Choix | Pourquoi |
|---|---|---|
| Base | PostgreSQL 18 | `jsonb`, recherche plein texte FR si besoin, robuste |
| Médias | Volume de fichiers, servi par Caddy, derrière l'interface `StockageMedias` | Le plus simple en V1 ; implémentation S3 (Garage) prévue pour Kubernetes (ADR-0003) |
| Sessions | Table Spring Session dans PostgreSQL | Révocation simple, API sans état en mémoire |
| Sauvegardes | `pg_dump` quotidien + archive `tar` du volume médias, chiffrées (`age`), copiées hors VPS | Restauration testée en < 30 min |

### 4.4 Infrastructure

| Élément | V1 — Docker Compose | V2 — Kubernetes |
|---|---|---|
| Orchestration | Docker Compose v2 | Cluster kubeadm existant + ArgoCD |
| Reverse proxy / TLS | Caddy 2 (Let's Encrypt automatique) | Ingress existant + cert-manager |
| Secrets | Fichier `.env` (droits 600, hors dépôt) | Sealed Secrets |
| Base | Conteneur `postgres:18` + volume | Opérateur CloudNativePG (sauvegardes et bascule intégrées) |
| Médias | Volume Docker | Garage (S3) ou PVC |
| E-mail | Stalwart en conteneur | Stalwart conservé hors cluster ou en StatefulSet avec IP dédiée |
| CI/CD | GitHub Actions → images GHCR → déploiement SSH | GitHub Actions → GHCR → mise à jour du dépôt GitOps → ArgoCD |
| Supervision | Uptime Kuma + `/actuator/health` | Sondes K8s + Uptime Kuma (Prometheus en option) |

### 4.5 Outillage

| Usage | Outil |
|---|---|
| Construction | Maven Wrapper (API), npm + Angular CLI (front) |
| Qualité | Spotless (format Java), ESLint + Prettier, Spring Modulith verify, ArchUnit |
| Dépendances | Renovate (mises à jour groupées hebdomadaires) |
| Développement local | `docker compose -f compose.dev.yml` : PostgreSQL + Mailpit (capture des e-mails) |
| IA | Claude Code + Spec Kit (`.specify/`, `specs/`) |

---
## 5. Décisions d'architecture (ADR)

Format : contexte, options, décision, conséquences. Statut « Proposé » tant que le bureau technique (toi) ne l'a pas validé.

### ADR-0001 — Monorepo et monolithe modulaire

**Statut** : Proposé

**Contexte.** Un développeur, deux applications Angular, une API, une infrastructure. Spec Kit travaille mieux quand specs, plan et code sont dans le même dépôt.

**Options.**

| | Monorepo `api/` + `web/` + `infra/` | Dépôts séparés (api, web, infra) |
|---|---|---|
| Une fonctionnalité touche API + front | Une branche, une PR, une spec | Trois PR à synchroniser |
| Spec Kit | `specs/` unique, `/speckit.implement` voit tout | Specs dupliquées ou éclatées |
| CI | Filtres par chemin (`paths:`) | Plus simple par dépôt |
| GitOps V2 | Manifests dans `infra/` ou dépôt GitOps séparé | Naturel |

Pour l'architecture de l'API :

| | Couches classiques (controller/service/repository) | Hexagonal strict (ports/adaptateurs) | Monolithe modulaire (Spring Modulith) |
|---|---|---|---|
| Effort | Faible | Élevé | Faible à moyen |
| Frontières entre fonctionnalités | Aucune, tout se mélange vite | Fortes | Fortes, vérifiées par un test |
| Adapté à du CRUD éditorial | Oui | Surdimensionné | Oui |

**Décision.** Monorepo. API en **monolithe modulaire** : un module Spring Modulith par domaine fonctionnel, avec des couches simples à l'intérieur. Les modules communiquent par appels d'API publiques de module ou par événements (`ContenuPublie`, `MessageRecu`). Le dépôt GitOps de la V2 reste séparé (voir ADR-0006).

**Conséquences.**
- Un test `ApplicationModules.of(CjdApplication.class).verify()` casse la construction si un module utilise les classes internes d'un autre.
- La documentation des modules (diagrammes C4) est générée par Spring Modulith dans `api/target/spring-modulith-docs`.
- Si un jour un module doit devenir un service séparé, ses frontières sont déjà propres.

### ADR-0002 — Authentification : sessions serveur plutôt que JWT

**Statut** : Proposé

**Contexte.** Backoffice et API sont servis sur le **même domaine** derrière Caddy. Moins de 10 utilisateurs. Exigences : désactiver un compte ferme ses sessions immédiatement (SPEC-001/FR-009), lien magique, pas de jeton lisible par JavaScript.

**Options.**

| Critère | Session serveur (Spring Session JDBC) + cookie | JWT d'accès + jeton de rafraîchissement |
|---|---|---|
| Révocation immédiate | Oui, on supprime la ligne | Non sans liste noire (qui recrée un état serveur) |
| Exposition aux failles XSS | Cookie `HttpOnly`, illisible en JS | Si stocké en `localStorage`, volable |
| CSRF | À gérer (jeton `XSRF-TOKEN`, géré nativement par Angular) | Pas de CSRF si en-tête `Authorization`, mais risque XSS |
| Mise à l'échelle sur Kubernetes | Sessions en base, partagées entre instances | Sans état |
| Complexité | Faible, standard Spring | Rotation, expiration, stockage côté client |
| Besoin d'appels depuis d'autres domaines ou applis mobiles | Non requis | Utile seulement dans ce cas |

**Décision.** Sessions serveur stockées dans PostgreSQL, cookie `SESSION` `HttpOnly; Secure; SameSite=Lax; Path=/`, protection CSRF par cookie `XSRF-TOKEN` + en-tête `X-XSRF-TOKEN`. Expiration après 30 jours d'inactivité.

**Conséquences.**
- Pas de CORS à configurer (même origine).
- L'API reste sans état en mémoire : prête pour plusieurs instances sur Kubernetes.
- Si une application mobile native arrive un jour, on ajoutera des jetons d'accès pour elle seule, sans changer le backoffice.

### ADR-0003 — Stockage des médias

**Statut** : Proposé

**Contexte.** Quelques centaines de photos au plus (actions, actualités, portraits, logos), avec 3 tailles × 2 formats chacune : quelques Go à terme. Migration Kubernetes prévue.

**Options.**

| Critère | Volume de fichiers local | Stockage S3 auto-hébergé (Garage, SeaweedFS) | Stockage objet externe (Backblaze B2, Scaleway, OVH) |
|---|---|---|---|
| Simplicité V1 | Très simple, servi directement par Caddy | Un service de plus à exploiter | Simple, mais compte et facturation |
| Coût | Nul | Nul | Faible mais récurrent |
| Kubernetes | PVC en `ReadWriteOnce` : une seule instance d'API | Natif, plusieurs instances | Natif |
| Sauvegarde | Archive du volume | Réplication ou archive | Gérée par le fournisseur |
| Souveraineté / dépendance | Totale | Totale | Dépendance à un tiers |

À noter : **MinIO**, longtemps la référence auto-hébergée, n'est plus une option raisonnable : son édition communautaire est passée en mode maintenance fin 2025 et n'est plus distribuée en images Docker. Garage (léger, conçu pour l'auto-hébergement) ou SeaweedFS sont les alternatives à évaluer.

**Décision.** V1 : volume de fichiers local, servi par Caddy sous `/media`, avec noms versionnés et cache d'un an. Tout accès passe par une interface Java :

```java
public interface StockageMedias {
    URI enregistrer(String cle, InputStream contenu, String typeMime);
    InputStream lire(String cle);
    void supprimer(String cle);
    URI urlPublique(String cle);
}
```

Implémentation `StockageMediasFichiers` en V1 ; `StockageMediasS3` (AWS SDK v2, compatible Garage) ajoutée lors du passage à Kubernetes, avec un script de migration.

**Conséquences.**
- En V1, une seule instance d'API écrit les médias (suffisant).
- Le passage à S3 ne touche que la configuration et une classe.

### ADR-0004 — E-mail auto-hébergé

**Statut** : Proposé — à valider après un test de délivrabilité

**Contexte.** L'application envoie peu d'e-mails, mais ils sont **critiques** : liens de connexion (sans eux, personne n'entre dans le backoffice), invitations, copies des messages du formulaire (dont vers `clubjd2025@gmail.com`). Souhait : auto-héberger l'e-mail. Le club pourrait aussi avoir des boîtes à son nom (`contact@<domaine>`).

**Ce qui rend l'auto-hébergement difficile** (à connaître avant de choisir) :
- Beaucoup d'hébergeurs de VPS **bloquent le port 25 sortant** par défaut ; il faut parfois en faire la demande.
- Il faut un **enregistrement DNS inverse (PTR)** sur l'IP du VPS, réglé chez l'hébergeur.
- Une IP neuve n'a **aucune réputation** : Gmail et Outlook classent souvent ses premiers e-mails en spam, même avec SPF, DKIM et DMARC corrects.
- L'IP du VPS peut déjà figurer sur une liste noire si un ancien client l'a utilisée pour du spam.
- C'est un service de plus à maintenir, superviser et sauvegarder.

**Options.**

| Critère | A. Serveur complet auto-hébergé (Stalwart) | B. Relais SMTP externe (Brevo, Mailjet…) | C. Hybride : Stalwart + relais sortant de secours |
|---|---|---|---|
| Boîtes `@domaine` pour le club | Oui | Non (envoi seulement) | Oui |
| Délivrabilité vers Gmail dès le jour 1 | Incertaine | Bonne | Bonne (bascule possible) |
| Dépendance à un tiers | Aucune | Oui | Optionnelle |
| Coût | Nul | Gratuit jusqu'à ~300 e-mails/jour | Nul |
| Charge d'exploitation | Moyenne | Très faible | Moyenne |

Serveurs auto-hébergés comparés : **Stalwart** (un seul conteneur, écrit en Rust, SMTP + IMAP + JMAP, DKIM automatique, interface web, peu de mémoire), **docker-mailserver** (Postfix + Dovecot, configuration par fichiers, éprouvé), **Mailcow** (le plus complet mais lourd : plus de 10 conteneurs, plusieurs Go de RAM). Stalwart convient le mieux à un VPS partagé.

**Décision.** Option **C** :
1. Stalwart auto-hébergé, en conteneur, pour le domaine du club : envoi des e-mails de l'application et, si le bureau le souhaite, boîtes `contact@`, `bureau@`.
2. L'application ne connaît que **SMTP** (`spring.mail.*`) : elle envoie à Stalwart sur le réseau interne (port 587, authentifié).
3. Stalwart envoie directement (port 25). Un **relais sortant de secours** (smarthost Brevo, gratuit) est préconfiguré mais désactivé ; on l'active si le test de délivrabilité échoue ou si le port 25 est bloqué.
4. Repli côté application : la connexion par mot de passe (SPEC 001) reste disponible si un lien magique n'arrive pas.

**Prérequis avant la mise en ligne** (liste à cocher) :
- [ ] Port 25 sortant ouvert chez l'hébergeur du VPS
- [ ] PTR de l'IP = `mail.<domaine>`
- [ ] DNS : `MX`, SPF (`v=spf1 mx -all`), DKIM (clé générée par Stalwart), DMARC (`p=quarantine` après 2 semaines en `p=none`)
- [ ] IP absente des listes noires (vérification MXToolbox)
- [ ] Score ≥ 9/10 sur mail-tester.com
- [ ] E-mail de test reçu dans la boîte de réception (pas les spams) chez Gmail et Outlook

**Conséquences.**
- Un conteneur et un volume de plus à sauvegarder (boîtes aux lettres).
- Supervision : alerte si une file d'attente sortante grossit, vérification mensuelle des listes noires.
- Sur Kubernetes, Stalwart reste de préférence hors du cluster ou sur un nœud avec IP publique fixe, car le port 25 et le PTR sont liés à l'IP.

### ADR-0005 — Rendu du site public : Angular SSR

**Statut** : Accepté

**Contexte.** Le site doit être bien référencé, produire des aperçus de lien WhatsApp et Facebook (qui ne lisent pas le JavaScript), s'afficher vite sur réseau lent, et refléter une publication en moins d'une minute.

**Options.** SSR à la demande ; pré-rendu statique reconstruit à chaque publication ; SPA seule.

**Décision.** Angular SSR à la demande, hydratation incrémentale (`@defer` pour les blocs sous la ligne de flottaison), cache HTTP 60 s + `stale-while-revalidate` 10 min.

**Conséquences.**
- Un conteneur Node (~150-250 Mo de RAM) en plus.
- Le code du site doit être compatible serveur : pas d'accès direct à `window` ni `document` hors de `afterNextRender`.
- Le backoffice n'a pas besoin de SSR : il reste une SPA statique.

### ADR-0006 — Déploiement : Docker Compose d'abord, Kubernetes ensuite

**Statut** : Accepté

**Contexte.** Un cluster kubeadm avec ArgoCD, Sealed Secrets et GitHub Actions existe déjà sur un VPS. La V1 doit sortir vite et rester compréhensible par un repreneur.

**Décision.**
- **V1** : Docker Compose sur le VPS, déploiement par GitHub Actions en SSH.
- **V2** : migration vers le cluster quand la V1 est stable, avec ArgoCD.
- Dès la V1, l'application respecte les règles qui rendent la migration mécanique (§11.3).

**Conséquences.**
- Les images Docker sont identiques en V1 et V2 ; seuls les manifestes changent.
- Point ouvert : Compose et le cluster sur **le même VPS** se disputeraient les ports 80/443. Il faut soit un VPS distinct, soit passer par l'Ingress du cluster dès la V1 (voir §15).

---

## 6. Structure du dépôt

```text
cjd-site/
├── .specify/                     # Spec Kit : constitution, modèles, scripts
├── .claude/commands/             # Commandes /speckit.* pour Claude Code
├── specs/                        # Un dossier par spec : spec.md, plan.md, tasks.md…
│   ├── 001-auth-utilisateurs/
│   └── …
├── docs/
│   ├── adr/                      # ADR-0001 à 0006 (copiés de ce document)
│   ├── specification-fonctionnelle-cjd.md
│   ├── specification-technique-cjd.md
│   └── exploitation.md           # Déploiement, restauration, rotation des secrets
├── api/                          # Spring Boot (Maven)
│   ├── pom.xml
│   └── src/
│       ├── main/java/mr/cjd/site/
│       │   ├── CjdApplication.java
│       │   ├── commun/           # Erreurs RFC 9457, bilingue, publication, journal
│       │   ├── auth/             # SPEC 001
│       │   ├── parametres/       # SPEC 002
│       │   ├── medias/           # SPEC 003
│       │   ├── contenus/         # SPEC 004, 005, 006, 010 (accroche, constat, actions, actualités)
│       │   ├── equipe/           # SPEC 007 (bureau, partenaires, publics)
│       │   ├── messages/         # SPEC 009
│       │   ├── tableaudebord/    # SPEC 011
│       │   └── publique/         # API publique agrégée pour le site
│       └── main/resources/
│           ├── db/migration/     # V001__auth.sql, V002__parametres.sql…
│           ├── templates/mail/   # Modèles Thymeleaf FR
│           └── application.yml
├── web/                          # Espace de travail Angular
│   ├── angular.json
│   ├── projects/
│   │   ├── site/                 # Site public SSR (SPEC 008, 010)
│   │   ├── admin/                # Backoffice SPA (SPEC 001 à 007, 009, 011)
│   │   └── ui/                   # Bibliothèque partagée : jetons, boutons, champs, sélecteur média
│   └── e2e/                      # Playwright
├── infra/
│   ├── compose.yml               # Production V1
│   ├── compose.dev.yml           # PostgreSQL + Mailpit pour le développement
│   ├── Caddyfile
│   ├── backup/                   # Scripts de sauvegarde et de restauration
│   └── .env.example
└── .github/workflows/
    ├── ci.yml                    # Tests API + front + E2E + Lighthouse
    └── deploy.yml                # Images GHCR + déploiement
```

Le package racine `mr.cjd.site` suppose un domaine en `.mr` ; à ajuster selon le domaine retenu.

---

## 7. Architecture de l'API

### 7.1 Modules et dépendances autorisées

```mermaid
flowchart TB
  publique --> contenus & equipe & parametres
  tableaudebord --> contenus & messages & parametres & commun
  contenus --> medias & auth & commun
  equipe --> medias & commun
  messages --> parametres & commun
  auth --> commun
  parametres --> medias & auth & commun
  medias --> commun
  membres[members] --> caisse[cashbook::api] & auth & commun
  cartes[cards] --> membres & parametres & auth & commun
```

SPEC 014 : `members` (registre, barème, cotisations) écrit ses recettes en caisse par l'interface `cashbook::api::DueIncomes` (catégorie système « Cotisation », annulation par contre-passation) et expose `members::api::MemberDirectory` (nom, actif) aux specs suivantes (021). Tables : `member`, `due_scale`, `due`, `due_payment` (`V014__members_dues.sql`).

SPEC 021 : `cards` (cartes de membre vérifiables) lit les membres par `members::api::MemberDirectory` (éligibilité, numéro permanent `CJD-NNNN`, photo, numéro WhatsApp) et l'identité du club par `settings::api` ; il écoute `MemberBecameFormer` pour révoquer la carte d'un ancien membre dans la même transaction. Rendu Java2D (texte arabe mis en forme par le JDK) exporté en PNG et assemblé en PDF par Apache PDFBox, QR code ZXing (ADR-0010). Routes : `/api/admin/cards/**`, `/api/admin/members/{id}/card(s)`, `/api/admin/members/{id}/photo`, `/api/public/cards/{code}` (20 requêtes par minute et par IP) ; site : `/v/{code}`, `/{lang}/verifier[/{code}]` (jamais indexées ni mises en cache). Tables : `membership_card`, colonnes `member.member_number` et `member.photo_key` (`V021__membership_cards.sql`, `V021_1__membership_card_deferred_replacement.sql`).

SPEC 021.2 : l'original de la photo (sans métadonnées) et son cadrage 4:5 sont conservés ; routes `…/photo/original`, `…/photo/framing` (GET, PUT) et `…/photo/undo` ; table `member_photo_undo` (état annulable, purgé après le délai). Colonnes et table : `V039__member_photo_original.sql`. Après un retour à la version précédente, qui ignore l'original, vérifier les originaux orphelins avant de redéployer.

Chaque module expose un package `api` (interfaces et DTO publics) ; tout le reste est interne. Les dépendances inverses passent par des événements.

### 7.2 À l'intérieur d'un module

```text
contenus/
├── api/            # Ce que les autres modules peuvent utiliser
├── web/            # Contrôleurs REST admin + DTO de requête/réponse (records)
├── domaine/        # Entités JPA, règles (ex. Action.publier())
├── infra/          # Repositories Spring Data, requêtes spécifiques
└── ContenusConfig.java
```

Règles :
- Les entités ne sortent jamais d'un contrôleur : on renvoie des `record` DTO.
- Les règles métier vivent dans les entités ou de petits services de domaine, pas dans les contrôleurs.
- Une transaction par cas d'usage (`@Transactional` sur le service applicatif).

### 7.3 Mécanismes transverses (module `commun`)

| Mécanisme | Mise en œuvre |
|---|---|
| Champs bilingues | Classe intégrable `@Embeddable TexteBilingue(String fr, String ar)` → colonnes `xxx_fr`, `xxx_ar` |
| Publication | Classe de base `ContenuPubliable` : `statut`, `brouillon jsonb`, `publie_le`, `publie_par`, `@Version` ; méthodes `enregistrerBrouillon()`, `publier()`, `depublier()` |
| Complétude AR | Calculée à la lecture à partir des `TexteBilingue` non vides |
| Journal | Événement `ActiviteEffectuee` publié par chaque module, enregistré par un écouteur transactionnel |
| Erreurs | `@RestControllerAdvice` → `ProblemDetail` (RFC 9457), libellés FR, champ `errors[]` par champ de formulaire |
| Concurrence | `@Version` → 409 avec `updatedBy` et `updatedAt` |
| Cache public | Cache Spring en mémoire (Caffeine) `page-publique`, vidé sur `ContenuPublie` |
| Heure | `Clock` injectée (testable), fuseau `Africa/Nouakchott` |

### 7.4 Conventions REST

- `/api/public/**` : lecture seule, sans session, `Cache-Control: public, max-age=60`.
- `/api/admin/**` : session obligatoire, `@PreAuthorize("hasRole('ADMIN')")` sur les routes réservées.
- `/api/auth/**` : connexion, lien magique, déconnexion.
- Noms de ressources en anglais (ADR-0008, `docs/glossary.md`), au pluriel : `/actions`, `/news`, `/members`.
- Actions métier en sous-ressources verbales : `POST /actions/{id}/publish`.
- Pagination `?page=0&size=20`, tri `?sort=updatedAt,desc`.
- Contrat OpenAPI exporté à la construction (`api/target/openapi.json`) → types TypeScript générés dans `web/projects/ui/src/api/`.

---
## 8. Modèle de données

Vue simplifiée (les colonnes `*_fr` / `*_ar` sont regroupées sous le nom du champ bilingue).

```mermaid
erDiagram
  UTILISATEUR ||--o{ JETON_CONNEXION : recoit
  UTILISATEUR ||--o{ JOURNAL : effectue
  ACCROCHE }o--|| MEDIA : photo
  ACTION }o--|| MEDIA : photo
  ACTION ||--o{ RESULTAT_ACTION : contient
  ACTUALITE }o--o| MEDIA : couverture
  MEMBRE }o--o| MEDIA : portrait
  PARTENAIRE }o--|| MEDIA : logo

  UTILISATEUR {
    uuid id PK
    text email UK
    text nom
    text role
    text statut
    text mot_de_passe_hash
    timestamptz derniere_activite
  }
  JETON_CONNEXION {
    uuid id PK
    uuid utilisateur_id FK
    bytea jeton_hash
    text type
    timestamptz expire_le
    timestamptz utilise_le
  }
  PARAMETRE {
    text cle PK
    text groupe
    text type
    boolean obligatoire
    boolean sensible
    text repere
    text valeur
    uuid modifie_par FK
    timestamptz modifie_le
  }
  MEDIA {
    uuid id PK
    text cle_stockage
    text type_mime
    int largeur
    int hauteur
    jsonb recadrage
    bilingue alt
  }
  ACCROCHE {
    int id PK
    bilingue titre
    bilingue mot_valeur
    bilingue intro
    bilingue bouton1
    bilingue bouton2
    text statut
    jsonb brouillon
    int version
  }
  CONSTAT {
    int id PK
    bilingue titre
    bilingue texte
    jsonb chiffres_depart
    jsonb resultats
    text statut
    jsonb brouillon
    int version
  }
  ACTION {
    uuid id PK
    date date
    text annee_scolaire
    bilingue titre
    bilingue lieu
    bilingue description
    bilingue mention
    boolean en_avant
    int ordre
    text statut
    jsonb brouillon
    int version
  }
  RESULTAT_ACTION {
    uuid id PK
    uuid action_id FK
    text valeur
    bilingue libelle
    int ordre
  }
  ACTUALITE {
    uuid id PK
    text slug UK
    date date_affichee
    bilingue titre
    bilingue resume
    bilingue texte_md
    text statut
    timestamptz programmee_pour
    jsonb brouillon
    int version
  }
  MEMBRE {
    uuid id PK
    text nom
    bilingue fonction
    text statut
    int ordre
  }
  PARTENAIRE {
    uuid id PK
    text nom
    text lien
    boolean visible
    int ordre
  }
  PUBLIC_CIBLE {
    text cle PK
    bilingue titre
    bilingue texte
  }
  MESSAGE {
    uuid id PK
    text nom
    text contact
    text type_contact
    text profil
    text texte
    text langue
    text statut
    text note_interne
    timestamptz recu_le
    int essais_copie
  }
  JOURNAL {
    bigint id PK
    uuid utilisateur_id FK
    text action
    text type_contenu
    text contenu_id
    text libelle
    timestamptz cree_le
  }
```

Conventions :
- Clés primaires UUID v7 (ordonnées dans le temps), sauf singletons (`id = 1`) et tables de référence.
- `created_at`, `updated_at`, `updated_by` sur toutes les tables éditoriales.
- Les chiffres d'une action sont un texte libre de 15 caractères au plus (`action_result.value`, V033_1), 3 par action ; `admitted` et `total` ne sont gardés que pour le retour à la version précédente. Pour le constat, la règle est vérifiée par l'API (au plus 2 chiffres de départ et 8 résultats, bornés aussi en base par `jsonb_array_length`).
- Les résultats d'une version de travail vivent dans le `brouillon jsonb` du parent ; les tables enfants ne contiennent que la version publiée.
- Le constat (SPEC 005, research R-01) range ses chiffres de départ et ses résultats publiés dans deux colonnes `jsonb` ordonnées (`key_figures`, `exam_results`) plutôt que dans des tables enfants : 10 éléments au plus, toujours lus et écrits en entier avec la section.
- Une migration Flyway par spec (`V001__auth.sql`, `V002__parametres.sql`…), jamais modifiée une fois en production.

---

## 9. Architecture front

### 9.1 Site public (`projects/site`)

| Sujet | Choix |
|---|---|
| Routes | `/` → redirection selon `Accept-Language` ; `/:lang` (fr, ar) ; `/:lang/actualites/:slug` ; 404 bilingue |
| Langue et sens | Le serveur SSR pose `<html lang dir>` d'après la route ; Transloco charge `fr.json` ou `ar.json` |
| RTL | Uniquement des propriétés logiques (`ms-*`, `pe-*`, `text-start`, `inset-inline-*`) ; règle ESLint/Stylelint qui interdit `left`/`right` |
| Données | Un `resolver` appelle `/api/public/page?lang=` ; `TransferState` évite le second appel côté navigateur |
| Hydratation | Incrémentale : `@defer (on viewport; hydrate on interaction)` pour les onglets d'actions, le formulaire, la copie des numéros |
| Animations | CSS + `IntersectionObserver`, désactivées si `prefers-reduced-motion` ; compteurs en `requestAnimationFrame` |
| Images | `NgOptimizedImage` + `srcset` des variantes ; photo d'accroche en `priority` |
| SEO | `Meta` et `Title` par langue, `hreflang`, Open Graph, JSON-LD `NGO`, `sitemap.xml` généré par l'API |
| Sans JavaScript | Tout le contenu est dans le HTML ; le formulaire fonctionne aussi en POST classique (redirection vers une page « Merci ») |

### 9.2 Backoffice (`projects/admin`)

| Sujet | Choix |
|---|---|
| Navigation | Barre d'onglets en bas sous 1024 px, menu latéral au-delà (maquettes `BoTabbar`, `BoSidebar`) |
| État | Signals + services par fonctionnalité ; `httpResource` pour les lectures ; pas de NgRx |
| Formulaires | Reactive Forms typés ; onglets FR/AR sur mobile, deux colonnes sur PC ; compteurs de caractères |
| Brouillon local | Sauvegarde du formulaire en cours dans `sessionStorage` pour survivre à une coupure réseau |
| Installation | Manifeste web + service worker qui met en cache l'enveloppe de l'application (pas les données) |
| Garde de routes | `authGuard` (session), `roleGuard` (ADMIN) ; l'API reste l'autorité |
| Langue de l'interface | Français seulement (le bureau est francophone) ; les champs AR sont en `dir="rtl"` |

**Listes sur ordinateur (SPEC 011.2)** : `ui-data-list` (onglets, recherche, filtres, tri, pagination, sélection, fiche à
droite, export) est purement présentationnel ; `ListState` (`admin/src/app/shared/list`) garde la requête, la sélection et
la ligne ouverte. Tri, filtres, recherche et nombres sont calculés par l'API sur tout le résultat. Par liste, l'API
expose `GET …?q&tab&sort&page&size`, `GET …/ids`, `POST …/export.xlsx` et `POST …/export.pdf` (paquet
`common::listing` : fastexcel et PDFBox, 10 000 lignes au plus, export inscrit au journal sans le texte recherché).
Marche à suivre pour convertir une liste : `web/README.md`.

### 9.3 Bibliothèque `ui`

Jetons de design (couleurs, rayons, espacements, typographies) en variables CSS et thème Tailwind ; composants : bouton, champ, zone de texte avec compteur, onglets, pastille de statut, sélecteur de média, liste réordonnable, boîte de confirmation. Chaque composant a un test d'accessibilité (axe) et une histoire de démonstration `[NEEDS CLARIFICATION: Storybook utile, ou trop lourd pour un développeur seul ?]`.

---

## 10. Sécurité

| Risque | Mesure |
|---|---|
| Vol de session | Cookie `HttpOnly; Secure; SameSite=Lax`, rotation de l'identifiant à la connexion |
| CSRF | Jeton `XSRF-TOKEN` (Spring Security + `HttpClient` Angular) |
| Force brute | Bucket4j : 5 échecs / 15 min par e-mail et par IP ; 3 liens magiques / 15 min |
| Énumération de comptes | Réponse identique que l'e-mail existe ou non |
| XSS | Échappement Angular ; Markdown des actualités rendu avec liste blanche ; CSP stricte |
| Téléversement malveillant | Vérification du type réel (octets magiques), réencodage de toutes les images, SVG nettoyé, taille max 15 Mo |
| Spam du formulaire | Champ piège + 3 envois / heure / IP + délai minimal de remplissage (3 s) |
| Injection SQL | JPA / requêtes paramétrées uniquement |
| Secrets | `.env` hors dépôt (V1), Sealed Secrets (V2) ; rotation documentée |
| Dépendances vulnérables | Renovate + `mvn dependency-check` / `npm audit` en CI |
| Données personnelles | Messages : purge après la durée de conservation ; journaux sans contenu de message ; aucune donnée de visiteur collectée hors formulaire |

En-têtes posés par Caddy :

```text
Strict-Transport-Security: max-age=31536000; includeSubDomains
Content-Security-Policy: default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline';
  script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
```

`style-src 'unsafe-inline'` est requis par Angular pour les styles des composants ; à retirer si l'on active les nonces CSP d'Angular SSR.

---

## 11. Déploiement

### 11.1 V1 — Docker Compose (extrait)

```yaml
# infra/compose.yml
services:
  proxy:
    image: ghcr.io/<compte>/cjd-proxy:${VERSION}   # caddy:2 + fichiers du backoffice (web/Dockerfile, cible proxy)
    ports: ["80:80", "443:443"]
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy_data:/data
      - media:/srv/media:ro
    depends_on: [site, api]
    restart: unless-stopped

  site:
    image: ghcr.io/<compte>/cjd-site:${VERSION}
    environment:
      API_INTERNAL_URL: http://api:8080
    restart: unless-stopped

  api:
    image: ghcr.io/<compte>/cjd-api:${VERSION}
    environment:
      SPRING_DATASOURCE_URL: jdbc:postgresql://db:5432/cjd
      SPRING_DATASOURCE_USERNAME: cjd
      SPRING_DATASOURCE_PASSWORD: ${DB_PASSWORD}
      SPRING_MAIL_HOST: mail
      SPRING_MAIL_PORT: 587
      SPRING_MAIL_USERNAME: ${MAIL_USER}
      SPRING_MAIL_PASSWORD: ${MAIL_PASSWORD}
      CJD_MEDIAS_RACINE: /data/media
      CJD_SITE_URL: https://${DOMAINE}
      JAVA_TOOL_OPTIONS: -XX:MaxRAMPercentage=75
    volumes: [media:/data/media]
    depends_on:
      db: { condition: service_healthy }
    deploy: { resources: { limits: { memory: 768M } } }
    restart: unless-stopped

  db:
    image: postgres:18
    environment:
      POSTGRES_DB: cjd
      POSTGRES_USER: cjd
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes: [pgdata:/var/lib/postgresql]
    healthcheck: { test: ["CMD", "pg_isready", "-U", "cjd"], interval: 10s }
    restart: unless-stopped

  mail:
    image: stalwartlabs/stalwart:latest   # figer la version en production
    ports: ["25:25", "465:465", "993:993"]
    volumes: [mail_data:/opt/stalwart]
    restart: unless-stopped

  backup:
    image: ghcr.io/<compte>/cjd-backup:${VERSION}   # pg_dump + tar + age + rclone
    volumes: [media:/data/media:ro, mail_data:/data/mail:ro, ./backups:/backups]
    environment: { DB_PASSWORD: "${DB_PASSWORD}", BACKUP_CRON: "0 3 * * *" }
    restart: unless-stopped

volumes: { pgdata: {}, media: {}, mail_data: {}, caddy_data: {} }
```

```text
# infra/Caddyfile
{$DOMAINE} {
  encode zstd gzip
  handle /api/*   { reverse_proxy api:8080 }
  handle /media/* { root * /srv; file_server; header Cache-Control "public, max-age=31536000, immutable" }
  handle_path /admin* { root * /srv/admin; try_files {path} /index.html; file_server }
  handle          { reverse_proxy site:4000 }
  header { import securite }
}
www.{$DOMAINE} { redir https://{$DOMAINE}{uri} permanent }
```

Ressources estimées : api ≈ 512-768 Mo, site ≈ 200 Mo, PostgreSQL ≈ 256 Mo, Stalwart ≈ 150 Mo, Caddy ≈ 50 Mo → **2 Go de RAM minimum, 4 Go conseillés**, 2 vCPU, 40 Go de disque.

### 11.2 Intégration et livraison continues

```mermaid
flowchart LR
  PR[Pull request] --> CI[ci.yml<br/>tests API + Modulith verify<br/>tests Angular + lint<br/>E2E Playwright<br/>Lighthouse CI]
  TAG[Étiquette vX.Y.Z] --> BUILD[deploy.yml<br/>build images<br/>push GHCR]
  BUILD --> V1[V1 : SSH sur le VPS<br/>docker compose pull && up -d]
  BUILD --> V2[V2 : commit de la version<br/>dans le dépôt GitOps → ArgoCD]
```

- Images multi-étapes ; API construite avec Maven puis exécutée sur `eclipse-temurin:25-jre` ; site sur `node:lts-alpine` ; le backoffice est copié dans l'image du proxy Caddy (`cjd-proxy`).
- Migration Flyway exécutée au démarrage de l'API ; si elle échoue, l'ancien conteneur reste en service (healthcheck).
- Déploiement V1 par une clé SSH dédiée, limitée à un script `deploy.sh`.

### 11.3 Préparer la V2 dès la V1

| Règle à respecter en V1 | Pourquoi |
|---|---|
| Toute la configuration par variables d'environnement | Devient ConfigMap / Secret sans changer le code |
| Aucun état en mémoire dans l'API (sessions en base, cache reconstructible) | Plusieurs réplicas possibles |
| Médias via `StockageMedias` | Bascule vers S3 (Garage) par configuration |
| Tâches planifiées protégées par ShedLock | Pas de double exécution avec 2 réplicas |
| Sondes `/actuator/health/liveness` et `/readiness` | Utilisées telles quelles par Kubernetes |
| Journaux JSON sur la sortie standard | Collectés par le cluster sans changement |
| Arrêt propre (`server.shutdown=graceful`) | Mises à jour progressives sans coupure |

Correspondance Compose → Kubernetes :

| Compose | Kubernetes |
|---|---|
| `proxy` (Caddy) | Ingress du cluster + cert-manager ; Caddy supprimé ou gardé pour `/media` |
| `site`, `api` | Deployment + Service + HPA (optionnel) |
| `admin` | Deployment Nginx/Caddy statique ou servi par l'Ingress |
| `db` | Cluster CloudNativePG (sauvegardes vers S3, bascule) |
| `media` | Garage (S3) ou PVC `ReadWriteOnce` |
| `mail` | Hors cluster de préférence (port 25 + PTR liés à l'IP) |
| `backup` | Sauvegardes CloudNativePG + CronJob pour les médias |
| `.env` | SealedSecret |

---

## 12. Exploitation

> Précisé et en partie remplacé par la SPEC 012 : voir `docs/adr/0009-exploitation-v1.md` et `docs/runbooks/`.

| Sujet | Mise en œuvre |
|---|---|
| Supervision | Uptime Kuma (auto-hébergé) : HTTPS du site, `/actuator/health`, port SMTP, expiration TLS ; alerte `[NEEDS CLARIFICATION: e-mail, Telegram, WhatsApp ?]` |
| Journaux | JSON sur stdout, rotation Docker (`max-size: 10m`, `max-file: 5`), 30 jours |
| Sauvegardes | 03:00 chaque nuit : `pg_dump -Fc`, archives `media` et `mail_data`, chiffrement `age`, copie hors VPS par `rclone`, 14 jours de rétention |
| Restauration | Script `infra/backup/restaurer.sh`, testé une fois par trimestre (NFR-05) |
| Mises à jour | Renovate ouvre les PR ; images de base reconstruites chaque mois |
| Premier administrateur | `docker compose run --rm api --cjd.creer-admin=<email>` |

---

## 13. Tests et qualité

| Niveau | Outil | Ce qu'on teste | Seuil |
|---|---|---|---|
| Unitaires API | JUnit 5 + AssertJ | Règles de domaine (publication, complétude, validation) | 80 % des lignes du `domaine/` |
| Intégration API | Spring Boot Test + Testcontainers PostgreSQL | Contrôleurs, sécurité par rôle, migrations | Chaque scénario d'acceptation des specs |
| Architecture | Spring Modulith `verify()` + ArchUnit | Frontières des modules, pas d'entité dans les contrôleurs | 0 violation |
| Unitaires front | Vitest | Services, pipes, composants `ui` | — |
| Accessibilité | axe-core (Vitest + Playwright) | Composants et pages | 0 violation sérieuse |
| E2E | Playwright (Chromium mobile + desktop, `/fr` et `/ar`) | Un parcours par user story P1 | 100 % passent avant fusion |
| Performance | Lighthouse CI | `/fr`, `/ar` | Perf ≥ 90, A11y ≥ 95, SEO ≥ 95 |

**Contrôle constitution** (à ajouter à `/speckit.constitution`, vérifié par `/speckit.analyze`) :
- [ ] Aucun texte visible du site codé en dur hors `fr.json` / `ar.json`
- [ ] Aucune propriété CSS physique (`left`, `right`, `margin-left`…) dans `site` et `ui`
- [ ] Chaque route `/api/admin/**` a un test « 401 sans session » et, si réservée, « 403 pour un éditeur »
- [ ] Chaque migration Flyway est rejouée sur base vide en CI
- [ ] Aucune dépendance front ajoutée sans justification dans le `plan.md` (poids du site)

---

## 14. Environnements

| Environnement | Où | Données | E-mail |
|---|---|---|---|
| Local | Poste du développeur : `compose.dev.yml` + `mvn spring-boot:run` + `ng serve` | Jeu de données de démonstration (maquettes) chargé au démarrage par des lots Flyway versionnés (`db/demo`, historique distinct `flyway_demo_history`) si `CJD_DEMO_MODE=true`, refusé sous `prod` (SPEC 025) | Mailpit (aucun envoi réel) |
| Recette | Même VPS, sous-domaine `recette.<domaine>`, protégé par mot de passe Caddy ; déployée à chaque fusion sur `main` (SPEC 024) | Données de démonstration (SPEC 025), aucune copie de production | Capturés par Mailpit |
| Production | VPS | Réelles | Stalwart |

---

## 15. Risques et points ouverts

| # | Sujet | Risque / question | Proposition |
|---|---|---|---|
| 1 | Domaine | Nécessaire pour TLS, e-mail, SEO | Réserver `<nom>.mr` ou `.org` au plus tôt |
| 2 | VPS | Compose et le cluster K8s sur le même VPS se disputent les ports 80/443 et la RAM | VPS distinct pour la V1, ou déployer la V1 derrière l'Ingress existant |
| 3 | Hébergeur du VPS | Port 25 sortant bloqué ? PTR modifiable ? | Vérifier avant de valider l'ADR-0004 |
| 4 | Délivrabilité | Liens magiques en spam chez Gmail | Relais de secours prêt + connexion par mot de passe |
| 5 | Sauvegardes | Destination hors VPS | Google Drive du club via `rclone`, ou stockage objet gratuit |
| 6 | Alertes | Canal | E-mail + Telegram (bot gratuit) |
| 7 | HEIC | Lecture HEIC en Java pur incertaine | Conversion dans le navigateur avant envoi si besoin |
| 8 | Reprise | Un seul développeur | ADR + `docs/exploitation.md` + specs Spec Kit dans le dépôt |
| 9 | Storybook | Utile mais coûteux à maintenir | Page de démonstration simple dans `admin` en profil `dev` |
| 10 | Recette | Environnement séparé ou non | Pas en V1 ; prévisualisation via l'aperçu des brouillons |

---

## 16. Correspondance specs → modules

> Identifiants en anglais depuis l'ADR-0008 (`docs/glossary.md`). Les migrations V000 à V004 gardent leur nom d'origine ; V004.1 renomme le schéma.

| Spec | Module API | Front | Migration |
|---|---|---|---|
| 001 Authentification | `auth` | `admin/login`, `admin/settings/users` | `V001__auth.sql` |
| 002 Paramètres | `settings` | `admin/settings` | `V002__settings.sql` |
| 003 Médias | `media` | `ui/media-picker` | `V003__media.sql` |
| 004 Accroche | `content` | `admin/home-page`, `site/hero` | `V004__hero.sql` |
| 005 Constat | `content` | `admin/findings`, `site/findings` | `V005__findings.sql` |
| 006 Actions | `content` | `admin/actions`, `site/actions` | `V006__actions.sql` |
| 007 Bureau et partenaires | `team` | `admin/board`, `site/team`, `site/partners` | `V007__team.sql` |
| 008 Site public | `publicsite` | `site` | — |
| 009 Contact et messages | `messages` | `site/contact`, `admin/messages` | `V009__messages.sql` |
| 010 Actualités | `content` | `admin/news`, `site/news` | `V010__news.sql` |
| 011 Tableau de bord | `dashboard` | `admin/dashboard` | `V011__audit_log.sql` |
| 016 Coque du backoffice | — | `admin/layout`, `ui` | — |
| 013 Caisse | `cashbook` | `admin/cash` | `V013__cashbook.sql` |
| 014 Membres et cotisations | `members` | `admin/dues`, `admin/members` | `V014__members_dues.sql` |
| 012 Déploiement | — | — | `infra/`, `.github/workflows/` |
| 021 Cartes de membre | `cards` | `admin/cards`, `site/verify-card`, `ui/membership-card` | `V021__membership_cards.sql` |

---

## Sources des versions et de l'état de l'écosystème

- Angular 22 : [notes de version v22.0.6](https://www.gitclear.com/open_repos/angular/angular/release/v22.0.6), [historique des versions Angular](https://herodevs.com/blog-posts/angular-version-history-every-release-date-support-window-and-end-of-life-date-from-angularjs-to-angular-22)
- Spring Boot 4.1 / Java 25 : [versions Spring Boot 2026](https://www.herodevs.com/blog-posts/spring-boot-versions-eol-dates-and-latest-releases-april-2026), [Spring Boot 4.1.1 · Java 25](https://www.inflearn.com/en/course/mastering-spring-boo?cid=344467)
- MinIO en maintenance et alternatives : [MinIO CE en 2026](https://glukhov.org/data-infrastructure/object-storage/minio-dead/), [alternatives auto-hébergées](https://pinggy.io/blog/minio_archived_self_hosted_s3_alternatives/)
- Serveurs e-mail auto-hébergés : [Mailcow, Stalwart, Mailu comparés](https://wz-it.com/en/blog/mailcow-stalwart-mailu-comparison/), [Stalwart sur un VPS](https://www.ssdnodes.com/learn/stalwart-mail-server-on-a-vps)
