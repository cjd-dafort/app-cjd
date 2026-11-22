# Spécification fonctionnelle — Site et backoffice du Club des Jeunes de Dafort (C.J.D.)

| | |
|---|---|
| Version | 1.3 — mobile et desktop à égalité ; 1.3 : cartes de membre vérifiables (SPEC 021) ; 1.2 : mobile et desktop à égalité ; 1.1 : module Finances, SPEC 013 à 015 |
| Auteur | Fodiye Camara |
| Statut | Brouillon à valider par le bureau |
| Méthode | Spec-driven development avec GitHub Spec Kit + Claude Code |
| Maquettes | Artifact « Landing page C.J.D. » (pages *Landing page* et *Backoffice*) |

---

## 0. Mode d'emploi du document

Ce fichier est le **document maître**. Il se découpe en entrées pour GitHub Spec Kit :

| Partie du document | Commande Spec Kit | Fichier produit |
|---|---|---|
| §2 Constitution | `/speckit.constitution` | `.specify/memory/constitution.md` |
| §3 Socle technique | contexte de chaque `/speckit.plan` | `specs/NNN-…/plan.md` |
| Chaque bloc `SPEC NNN` (§5) | `/speckit.specify` puis `/speckit.clarify` | `specs/NNN-…/spec.md` |
| Sous-section « Contexte technique » d'une spec | `/speckit.plan` | `specs/NNN-…/plan.md`, `data-model.md`, `contracts/` |
| — | `/speckit.tasks`, `/speckit.analyze`, `/speckit.implement` | `tasks.md`, puis le code |

### 0.1 Utiliser Spec Kit avec Claude Code

Spec Kit prend en charge Claude Code nativement : l'initialisation installe les commandes `/speckit.*` dans `.claude/commands/`.

```bash
# Prérequis : uv (https://docs.astral.sh/uv/), git, Claude Code
uvx --from git+https://github.com/github/spec-kit.git specify init cjd-site --ai claude
cd cjd-site && claude
```

Puis, dans Claude Code, pour chaque spec dans l'ordre du §4 :

```text
/speckit.constitution  <coller le §2>
/speckit.specify       <coller le bloc SPEC 001 sans sa sous-section « Contexte technique »>
/speckit.clarify       (répond aux [NEEDS CLARIFICATION])
/speckit.plan          <coller le §3 + la sous-section « Contexte technique » de la SPEC 001>
/speckit.tasks
/speckit.analyze       (contrôle de cohérence spec / plan / tâches)
/speckit.implement
```

### 0.2 Découper automatiquement

Chaque spec est encadrée par des marqueurs `<!-- SPEC:NNN-slug -->` et `<!-- /SPEC -->`. Ce script crée un fichier par spec :

```bash
python3 - specification-fonctionnelle-cjd.md <<'EOF'
import re, sys, pathlib
src = pathlib.Path(sys.argv[1]).read_text(encoding="utf-8")
for slug, body in re.findall(r"<!-- SPEC:([\w-]+) -->\n(.*?)<!-- /SPEC -->", src, re.S):
    spec, _, tech = body.partition("#### Contexte technique (pour /speckit.plan)")
    d = pathlib.Path("specs-input") / slug
    d.mkdir(parents=True, exist_ok=True)
    (d / "spec-input.md").write_text(spec.strip() + "\n", encoding="utf-8")
    (d / "plan-input.md").write_text(("## Contexte technique\n" + tech).strip() + "\n", encoding="utf-8")
    print("ok", slug)
EOF
```

`spec-input.md` va dans `/speckit.specify`, `plan-input.md` dans `/speckit.plan`.

### 0.3 Conventions

- **Exigences** : `FR-xxx` (fonctionnelle), `SC-xxx` (critère de succès mesurable). La numérotation repart à 001 dans chaque spec, comme dans Spec Kit. Pour citer une exigence ailleurs : `SPEC-006/FR-004`.
- **Priorités des user stories** : P1 = indispensable au MVP, P2 = importante, P3 = confort.
- **Scénarios** : format *Étant donné / Quand / Alors* (Given / When / Then).
- **`[NEEDS CLARIFICATION: …]`** : point à trancher par le bureau avant `/speckit.plan`. Liste consolidée au §6.
- **Langue** : FR = français, AR = arabe (écrit de droite à gauche, RTL).

---

Maquettes de référence : chaque spec liste ses écrans en version mobile (390 px) et desktop (1440 px) ; les deux ont la même priorité et sont acceptées ensemble. Sources : `docs/design/sources/BO-Mobile-*` et `BO-PC-*`.

## 1. Contexte et vision

### 1.1 L'association

Le Club des Jeunes de Dafort (C.J.D.) est une association d'étudiants créée le 13 mai 2025 (récépissé FA 0100003), avec un siège à Nouakchott et des actions à Dafort. Elle lutte contre l'échec scolaire : cours de soutien, test de niveau avant et évaluation après, orientation des bacheliers, sensibilisation des familles. Constat de départ : en 2024-2025, 0 % de réussite au brevet à Dafort.

### 1.2 Objectifs du produit

1. **Convaincre** : présenter le constat, les actions et les résultats chiffrés à quatre publics — grand public et diaspora, ONG et bailleurs de fonds, entreprises privées, institutions publiques.
2. **Faire agir** : don par mobile (Bankily, Masrvi), contact (WhatsApp, e-mail, formulaire), bénévolat, partenariat.
3. **Rendre le bureau autonome** : tous les contenus du site sont modifiables en FR et AR depuis un backoffice utilisable aussi bien au téléphone que sur ordinateur, sans développeur.
4. **Tenir les finances** : caisse multi-comptes, cotisations des membres, dons et subventions, dépenses justifiées et validées, bilans pour l'AG et les bailleurs, transparence publique, cartes de membre vérifiables par QR code.

### 1.3 Hors périmètre (version 1)

- Paiement en ligne : les dons sont **affichés** (numéros et bénéficiaire), jamais encaissés par le site.
- Traduction automatique : la saisie AR est **manuelle**.
- Espace membre en ligne (les membres ne se connectent pas), newsletter. Les cartes de membre sont générées par le bureau (SPEC 021), sans compte membre.
- Comptabilité générale en partie double et plan comptable normalisé : la caisse est une comptabilité de trésorerie ; ses exports permettent à un comptable de reprendre les données (ADR-0007).
- Application mobile native.

### 1.4 Acteurs

| Acteur | Description | Accès |
|---|---|---|
| Visiteur | Toute personne qui consulte le site public, en FR ou AR, surtout sur mobile | Site public |
| Administrateur | Membre du bureau responsable du site | Tout le backoffice, y compris paramètres, comptes, suppression et validation des dépenses |
| Éditeur | Membre du bureau qui publie des contenus | Actions, actualités, bureau, partenaires, messages |
| Trésorier | Membre du bureau qui tient les finances | Caisse, cotisations, rapports (saisie et lecture) ; ne valide pas ses propres dépenses |
| Système de messagerie | Serveur SMTP qui envoie liens de connexion et copies de messages | — |

### 1.5 Glossaire

| Terme | Définition |
|---|---|
| Action | Une activité menée par le club (ex. « Soutien aux candidats au baccalauréat »), rattachée à une année scolaire |
| Actualité | Un article daté (ex. « Les cours de vacances ont démarré à Dafort »), partageable sur WhatsApp |
| Constat | Section qui présente la situation de départ (chiffres) et les premiers résultats |
| Résultat chiffré | Couple « admis / candidats » avec un libellé, ex. 11 / 34 |
| Repère provisoire | Texte entre crochets affiché quand une information manque, ex. `[NUMÉRO BANKILY]` |
| Version publiée / version de travail | Ce que voit le visiteur / ce que le bureau modifie avant de publier |
| Compte de trésorerie | Un endroit où se trouve l'argent du club : espèces, Bankily, Masrvi, banque |
| Opération | Une recette, une dépense ou un transfert entre comptes, avec son justificatif |
| Exercice | Période des comptes, alignée sur l'année scolaire (hypothèse) |
| MRU | Ouguiya mauritanienne, seule devise gérée |

---

## 2. Constitution du projet

> À coller dans `/speckit.constitution`. Ces principes s'imposent à toutes les specs, plans et tâches.

1. **Bilingue à égalité.** Chaque texte visible du site existe en FR et en AR. L'AR s'affiche de droite à gauche (`dir="rtl"`, mise en page miroir), avec une police adaptée (Readex Pro). Aucune chaîne n'est codée en dur dans l'interface publique : tout vient des contenus ou des fichiers de traduction.
2. **Mobile et desktop à égalité.** Chaque écran du site et du backoffice a une maquette mobile (390 px) et une maquette desktop (1440 px), livrées, testées et acceptées ensemble ; la mise en page bascule à 1024 px. Toute fonction est réalisable au téléphone comme sur ordinateur. Zones tactiles d'au moins 44 × 44 px sur mobile ; clavier, souris et glisser-déposer pris en charge sur desktop.
3. **Sobre en données.** Les visiteurs sont souvent sur réseau mobile lent. La page d'accueil pèse moins de 1 Mo au premier chargement, images comprises, et s'affiche sans JavaScript (rendu serveur).
4. **Accessible.** Niveau WCAG 2.2 AA : contrastes, libellés de champs, navigation au clavier, focus visible, `prefers-reduced-motion` respecté pour toutes les animations.
5. **Rien d'inventé.** Une donnée manquante s'affiche comme repère provisoire visible (`[À CONFIRMER]`), jamais comme une valeur plausible. Le backoffice signale chaque repère restant.
6. **Le bureau garde la main.** Un contenu publié ne change sur le site que lorsqu'un membre clique sur « Publier ». Toute modification est tracée (qui, quoi, quand).
7. **Sécurité par défaut.** Pas d'inscription publique au backoffice, comptes créés par invitation. Mots de passe hachés (Argon2id ou bcrypt), sessions en cookie `HttpOnly; Secure; SameSite=Lax`, protection CSRF, limitation de débit sur la connexion et le formulaire public. Les données personnelles des messages sont minimisées.
8. **Simple à exploiter.** Un seul VPS, `docker compose up -d` suffit à tout démarrer. Sauvegarde quotidienne automatique de la base et des médias.
9. **Testé avant d'être livré.** Chaque scénario d'acceptation devient un test automatisé (back : JUnit + Testcontainers ; front : tests de composants + un test E2E Playwright par parcours P1, exécuté en format mobile et en format desktop).
10. **Fidèle aux maquettes.** Palette (bleu nuit `#0A2A5E`, bleu `#1654A6`, or `#F5B400`, fond `#F4F2EC`), typographies (Bricolage Grotesque pour les titres, Readex Pro pour le texte), composants et libellés suivent l'artifact de maquettes, dans ses versions mobile et desktop.

---

## 3. Socle technique commun

> Résumé. **Le document `specification-technique-cjd.md` fait foi** pour les choix techniques (versions, ADR, déploiement) ; c'est lui qu'on fournit à `/speckit.plan`.

### 3.1 Pile

| Couche | Choix |
|---|---|
| API | Java 25, Spring Boot 4.1 (Web, Security, Data JPA, Validation, Mail), Spring Modulith, Flyway |
| Base de données | PostgreSQL 18 |
| Site public | Angular 22 avec rendu serveur (SSR) et hydratation (ADR-0005) |
| Backoffice | Angular, application séparée (SPA) : barre d'onglets sur mobile, menu latéral et colonnes sur desktop ; installable sur le téléphone (manifeste web) |
| Organisation du code | *Proposition* : un dépôt avec `api/` (Maven) et `web/` (espace de travail Angular avec deux applications `site` et `admin`, plus une bibliothèque partagée `ui`) |
| Hébergement | VPS personnel, Docker Compose en V1 puis Kubernetes + ArgoCD en V2 (ADR-0006) |
| Reverse proxy | *Proposition* : Caddy (HTTPS Let's Encrypt automatique) |
| E-mail | Stalwart auto-hébergé, relais sortant de secours (ADR-0004) |

### 3.2 Services Docker Compose

| Service | Rôle | Exposé |
|---|---|---|
| `proxy` | Caddy : HTTPS, routage `/` → `site`, `/admin` → `admin`, `/api` → `api`, `/media` → fichiers | 80, 443 |
| `site` | Serveur Node du rendu SSR Angular | interne |
| `admin` | Fichiers statiques du backoffice | interne |
| `api` | Spring Boot | interne |
| `db` | PostgreSQL, volume `pgdata` | interne |
| `mail` | Stalwart : envoi des e-mails de l'application, boîtes du domaine | 25, 465, 993 |
| `backup` | `pg_dump` quotidien + archive des volumes `media` et `mail_data`, rotation 14 jours | — |

Domaine : `[NEEDS CLARIFICATION: nom de domaine du site]`.

### 3.3 Conventions de l'API

- REST JSON. Préfixes : `/api/public/**` (lecture seule, sans authentification, réponses mises en cache 60 s) et `/api/admin/**` (authentifié).
- Erreurs au format RFC 9457 (`application/problem+json`) avec libellés FR.
- Dates en ISO 8601, fuseau `Africa/Nouakchott` (UTC+0).
- Pagination `?page=&size=` sur les listes.
- Documentation OpenAPI générée (springdoc), servie seulement hors production.

### 3.4 Modèle transverse

**Champs bilingues.** Chaque texte traduisible est stocké en paire `xxx_fr` / `xxx_ar`. Côté API publique, un paramètre `lang=fr|ar` renvoie le champ de la langue demandée.

**Publication.** Les contenus éditoriaux (page d'accueil, constat, actions, actualités) ont :

- une **version de travail** (modifiable, enregistrée par « Enregistrer ») ;
- une **version publiée** (lue par le site, remplacée par « Publier ») ;
- un statut : `BROUILLON` (jamais publié), `PROGRAMME` (actualités seulement), `PUBLIE`, `PUBLIE_MODIFIE` (version de travail différente de la version publiée).

*Proposition d'implémentation* : colonnes publiées + colonne `draft jsonb` pour la version de travail. « Publier » copie le brouillon dans les colonnes publiées, dans une transaction.

Le bureau et les partenaires sont publiés **immédiatement** (pas de brouillon), comme dans les maquettes. Les opérations de caisse suivent leurs propres règles (SPEC 013, ADR-0007) ; seule la synthèse publique de transparence (SPEC 015) suit le cycle brouillon / publié.

**Complétude de la traduction.** Pour chaque contenu, l'API calcule `completude_ar = champs AR remplis / champs FR remplis`. Elle alimente les pastilles « Complet », « 3 / 4 champs », « AR incomplet ».

**Journal d'activité.** Table `journal` (`id, utilisateur_id, action, type_contenu, contenu_id, libelle, cree_le`). Écrit par l'API à chaque création, modification, publication, suppression, connexion et export.

**Médias.** Voir SPEC 003.

### 3.5 Exigences non fonctionnelles communes

| ID | Exigence |
|---|---|
| NFR-01 | LCP < 2,5 s sur la page d'accueil, profils Lighthouse « mobile 4G lente » et « desktop » |
| NFR-02 | Poids de la page d'accueil < 1 Mo au premier chargement |
| NFR-03 | Score Lighthouse Accessibilité ≥ 95 sur les pages publiques et les écrans du backoffice |
| NFR-04 | Navigateurs : Chrome Android, Safari iOS, Samsung Internet, Firefox et Chrome desktop (deux dernières versions) |
| NFR-05 | Restauration complète depuis la sauvegarde en moins de 30 minutes, procédure écrite et testée |
| NFR-06 | Aucun secret dans le dépôt : configuration par fichier `.env` non versionné |
| NFR-07 | Chaque écran est conforme à ses deux maquettes (mobile et desktop) ; aucun défilement horizontal entre 360 et 1920 px de large |

---

## 4. Découpage et ordre de réalisation

| Spec | Titre | Priorité | Dépend de | Écrans (maquettes) |
|---|---|---|---|---|
| 001 | Authentification et utilisateurs | P1 | — | BO Connexion, Paramètres › Utilisateurs |
| 002 | Paramètres du site | P1 | 001 | BO Paramètres |
| 003 | Gestion des médias | P1 | 001 | (transverse : photos, logos) |
| 004 | Page d'accueil — accroche | P1 | 001, 003 | BO Page d'accueil |
| 005 | Constat et résultats | P1 | 001 | BO Constat et résultats |
| 006 | Actions | P1 | 001, 003 | BO Actions |
| 007 | Bureau et partenaires | P1 | 001, 003 | BO Bureau et partenaires |
| 008 | Site public | P1 | 002 à 007 | Mobile FR/AR, Desktop FR/AR |
| 009 | Formulaire de contact et messagerie | P1 | 001, 002, 008 | Contact (site), BO Messages, Détail d'un message |
| 010 | Actualités | P2 | 001, 003, 008 | BO Actualités |
| 011 | Tableau de bord et journal d'activité | P2 | 001 à 010 | BO Accueil, Tableau de bord |
| 012 | Déploiement, sauvegarde et exploitation | P1 | — (en parallèle) | — |
| 013 | Caisse : comptes et opérations | P1 (Finances) | 001, 002, 003 | BO Caisse, Nouvelle opération, Validation |
| 014 | Membres et cotisations | P1 (Finances) | 001, 013 | BO Cotisations |
| 015 | Rapports, subventions et transparence | P2 (Finances) | 013, 014, 008 | BO Rapports, section Transparence du site |
| 021 | Cartes de membre vérifiables | P2 (Finances) | 001, 003, 014, 008 | BO Cartes, Carte d'un membre, carte recto-verso, page de vérification (site) |

**MVP mis en ligne** = 001 à 009 + 012. Les specs 010 et 011 suivent. Le module Finances (013 → 014 → 015) peut démarrer dès que 001 à 003 sont livrées : il sert au bureau même avant la mise en ligne du site.

---

## 5. Spécifications

<!-- SPEC:001-auth-utilisateurs -->
### SPEC 001 — Authentification et gestion des utilisateurs

**Branche** `001-auth-utilisateurs` · **Priorité** P1 · **Dépend de** —

#### User Scenarios & Testing

**US1 — Se connecter par lien magique (P1)**
Un membre du bureau saisit son e-mail et reçoit un lien de connexion, sans mot de passe à retenir.
*Pourquoi* : la plupart des membres utilisent le backoffice au téléphone et oublient leurs mots de passe.
*Test indépendant* : avec un compte existant, demander un lien, l'ouvrir, arriver sur le tableau de bord.

1. **Étant donné** un compte actif `dialla@…`, **quand** je saisis cette adresse et valide, **alors** l'écran « Vérifiez votre boîte e-mail » s'affiche et un e-mail contenant un lien est envoyé.
2. **Étant donné** une adresse inconnue, **quand** je la saisis, **alors** le même écran s'affiche (on ne révèle pas si le compte existe) et aucun e-mail n'est envoyé.
3. **Étant donné** un lien reçu il y a moins de 15 minutes et jamais utilisé, **quand** je l'ouvre, **alors** je suis connecté et redirigé vers le tableau de bord.
4. **Étant donné** un lien déjà utilisé ou vieux de plus de 15 minutes, **quand** je l'ouvre, **alors** un message m'invite à demander un nouveau lien.

**US2 — Se connecter par e-mail et mot de passe (P1)**
Un membre qui a défini un mot de passe peut l'utiliser à la place du lien.
*Test indépendant* : basculer sur « Utiliser un mot de passe », se connecter.

1. **Étant donné** un compte avec mot de passe, **quand** je saisis les bons identifiants, **alors** je suis connecté.
2. **Étant donné** de mauvais identifiants, **quand** je valide, **alors** le message « E-mail ou mot de passe incorrect » s'affiche, sans préciser lequel est faux.
3. **Étant donné** 5 échecs en 15 minutes pour une même adresse ou IP, **quand** je réessaie, **alors** la connexion est refusée pendant 15 minutes.
4. **Quand** je clique « Mot de passe oublié ? », **alors** je reçois un lien magique qui me connecte et m'amène au formulaire de changement de mot de passe.

**US3 — Inviter et gérer les membres (P1, administrateur)**
L'administrateur invite un membre, choisit son rôle, peut le désactiver.
*Test indépendant* : inviter `oumar@…` comme Éditeur, il reçoit un e-mail, se connecte, ne voit pas « Paramètres ».

1. **Quand** l'administrateur invite une adresse avec un nom et un rôle, **alors** un compte « Invité » est créé et un e-mail d'invitation (lien valable 7 jours) est envoyé.
2. **Étant donné** un Éditeur connecté, **quand** il ouvre une URL réservée à l'administrateur, **alors** l'API répond 403 et l'interface affiche « Accès réservé aux administrateurs ».
3. **Étant donné** un Trésorier connecté, **quand** il ouvre les actions ou les paramètres, **alors** l'accès est refusé (403) ; **étant donné** un Éditeur, **quand** il ouvre la caisse, **alors** l'accès est refusé (403).
4. **Quand** l'administrateur désactive un compte, **alors** les sessions ouvertes de ce compte sont fermées immédiatement.
5. **Étant donné** un seul administrateur actif, **quand** on essaie de le désactiver ou de le rétrograder, **alors** l'action est refusée.

**US4 — Se déconnecter et gérer son compte (P2)**
1. **Quand** je clique « Se déconnecter », **alors** ma session est détruite et j'arrive sur l'écran de connexion.
2. **Quand** je définis ou change mon mot de passe, **alors** il doit faire au moins 10 caractères, et mes autres sessions sont fermées.

#### Edge Cases
- Plusieurs liens demandés à la suite : seul le dernier est valable.
- Lien ouvert sur un autre appareil que celui qui l'a demandé : accepté (cas fréquent : demande sur PC, ouverture au téléphone).
- Session inactive depuis 30 jours : expirée.
- E-mail saisi avec majuscules ou espaces : normalisé avant comparaison.

#### Requirements

- **FR-001** : Le système DOIT permettre la connexion par lien magique à usage unique, valable 15 minutes.
- **FR-002** : Le système DOIT permettre la connexion par e-mail + mot de passe pour les comptes qui en ont défini un.
- **FR-003** : Le système NE DOIT PAS révéler si une adresse correspond à un compte.
- **FR-004** : Le système DOIT limiter les tentatives : 5 échecs / 15 min par adresse et par IP ; 3 demandes de lien / 15 min par adresse.
- **FR-005** : Le système DOIT gérer trois rôles : **Administrateur** (tout, y compris la validation des dépenses), **Éditeur** (actions, actualités, bureau, partenaires, messages) et **Trésorier** (finances et cartes de membre : SPEC 013 à 015 et 021). Un compte a un seul rôle.
- **FR-006** : Seul un administrateur DOIT pouvoir inviter, modifier le rôle, désactiver ou réactiver un compte.
- **FR-007** : Le système DOIT garantir qu'il reste au moins un administrateur actif.
- **FR-008** : La liste des utilisateurs DOIT afficher : nom, e-mail, rôle, méthode de connexion (lien / mot de passe), dernière activité.
- **FR-009** : Les sessions DOIVENT expirer après 30 jours d'inactivité et être révocables.
- **FR-010** : Chaque connexion, invitation, changement de rôle et désactivation DOIT être inscrit au journal d'activité.

**Key Entities**
- **Utilisateur** : nom, e-mail (unique), rôle, statut (`INVITE`, `ACTIF`, `DESACTIVE`), hash du mot de passe (facultatif), dernière activité, initiales (calculées).
- **Jeton de connexion** : hash du jeton, utilisateur, type (`CONNEXION`, `INVITATION`, `REINITIALISATION`), expiration, utilisé le.
- **Session** : utilisateur, créée le, dernière activité, appareil (user-agent abrégé).

#### Success Criteria
- **SC-001** : Un membre se connecte au téléphone en moins de 1 minute, ouverture de l'e-mail comprise.
- **SC-002** : 100 % des routes `/api/admin/**` refusent une requête sans session valide (test automatisé sur toutes les routes).
- **SC-003** : Un Éditeur ne peut atteindre aucune fonction réservée à l'administrateur, ni par l'interface ni par l'API ; un Trésorier ne peut atteindre aucune fonction de contenu ou de paramètres, et un Éditeur aucune fonction de finances.

#### Points ouverts
- `[NEEDS CLARIFICATION: le lien magique doit-il ouvrir la session dans le navigateur où il est cliqué, même s'il diffère de celui de la demande ? — hypothèse retenue : oui]`

#### Contexte technique (pour /speckit.plan)
- Spring Security avec sessions serveur (Spring Session JDBC), cookie `SESSION` `HttpOnly; Secure; SameSite=Lax`, jeton CSRF en cookie lisible par Angular (`XSRF-TOKEN`).
- Jetons magiques : 32 octets aléatoires, encodés base64url, seul le hash SHA-256 est stocké.
- Mots de passe : `DelegatingPasswordEncoder` avec Argon2id.
- Limitation de débit : Bucket4j en mémoire (une seule instance d'API).
- Endpoints : `POST /api/auth/lien`, `GET /api/auth/lien/{jeton}`, `POST /api/auth/connexion`, `POST /api/auth/deconnexion`, `GET /api/auth/moi`, `PUT /api/auth/moi/mot-de-passe` ; `GET|POST /api/admin/utilisateurs`, `PATCH /api/admin/utilisateurs/{id}`.
- Tables : `utilisateur`, `jeton_connexion`, tables Spring Session.
- Écrans Angular : `/admin/connexion` (bascule lien ↔ mot de passe, état « Vérifiez votre boîte e-mail »), `/admin/parametres#utilisateurs`.
- Garde de route Angular par rôle ; l'API reste la seule autorité.

<!-- /SPEC -->

<!-- SPEC:002-parametres-site -->
### SPEC 002 — Paramètres du site

**Branche** `002-parametres-site` · **Priorité** P1 · **Dépend de** 001

#### User Scenarios & Testing

**US1 — Renseigner les numéros de don (P1, administrateur)**
*Pourquoi* : sans numéros, le bloc « Faire un don » affiche des repères provisoires et ne collecte rien.
*Test indépendant* : saisir un numéro Bankily, enregistrer, voir le numéro sur le site public.

1. **Étant donné** le champ « Numéro Bankily » vide, **quand** j'ouvre le site, **alors** il affiche `[NUMÉRO BANKILY]`.
2. **Quand** je saisis `22 XX XX XX` et enregistre, **alors** le site affiche ce numéro dans la minute.
3. **Quand** je saisis un numéro qui n'a pas 8 chiffres, **alors** l'enregistrement est refusé avec le message « Le numéro doit contenir 8 chiffres ».

**US2 — Mettre à jour les coordonnées et réseaux (P1)**
1. **Quand** je modifie le téléphone principal, **alors** le lien « Écrire sur WhatsApp » du site utilise le nouveau numéro.
2. **Étant donné** le champ « Chaîne YouTube » vide, **alors** l'icône YouTube n'apparaît pas sur le site.

**US3 — Choisir qui reçoit les messages (P1)**
1. **Quand** je change l'adresse « Recevoir les messages du formulaire sur », **alors** les messages suivants sont copiés à cette adresse.

#### Edge Cases
- Numéro saisi avec espaces, tirets ou indicatif `+222` : normalisé (8 chiffres stockés, affichage groupé `XX XX XX XX`).
- URL de réseau social sans `https://` : complétée ; domaine incohérent (ex. lien Facebook dans le champ LinkedIn) : avertissement, pas de blocage.
- Le badge « N champs à compléter » compte les champs obligatoires vides ou contenant encore un repère `[…]`.

#### Requirements
- **FR-001** : Seul un administrateur DOIT pouvoir modifier les paramètres.
- **FR-002** : Le système DOIT gérer les groupes de paramètres suivants :
  - *Dons par mobile* : numéro Bankily, numéro Masrvi, nom du bénéficiaire ;
  - *Contact* : téléphone principal (utilisé pour WhatsApp), second téléphone, e-mail public, siège FR / AR ;
  - *Association* : nom FR / AR, récépissé, date de création, logo ;
  - *Réseaux et notifications* : Facebook, LinkedIn, YouTube (facultatif), e-mail destinataire des messages du formulaire.
- **FR-003** : Un paramètre vide DOIT produire sur le site le repère provisoire correspondant (ex. `[NUMÉRO MASRVI]`) ou masquer l'élément s'il est facultatif (réseaux).
- **FR-004** : Les modifications de paramètres DOIVENT être visibles sur le site sans étape de publication, au plus 60 s après l'enregistrement.
- **FR-005** : Le système DOIT afficher le nombre de champs obligatoires à compléter, en en-tête de page et sur le tableau de bord.
- **FR-006** : Chaque enregistrement DOIT être inscrit au journal (champ modifié, ancienne et nouvelle valeur, sauf pour les champs sensibles).

**Key Entities**
- **Paramètre** : clé, valeur, groupe, obligatoire (oui/non), repère provisoire, modifié par, modifié le. *(Ligne unique « paramètres du site » ou table clé/valeur — au choix du plan.)*

#### Success Criteria
- **SC-001** : Un administrateur renseigne les deux numéros de don au téléphone en moins de 2 minutes.
- **SC-002** : Après mise en ligne, le site ne contient plus aucun repère `[…]` lié aux paramètres (contrôle automatisé sur le HTML rendu).

#### Points ouverts
- `[NEEDS CLARIFICATION: nom exact du bénéficiaire affiché dans Bankily et Masrvi]`
- `[NEEDS CLARIFICATION: faut-il un numéro Sedad ou un RIB en plus de Bankily et Masrvi ?]`

#### Contexte technique (pour /speckit.plan)
- Endpoints : `GET /api/public/parametres?lang=` (sous-ensemble public), `GET|PUT /api/admin/parametres`.
- Validation Bean Validation ; numéros mauritaniens : 8 chiffres, premier chiffre 2, 3 ou 4.
- Éviction du cache public `parametres` à l'enregistrement.
- Écran : `/admin/parametres`, sections repliables sur mobile, un seul bouton « Enregistrer » collant en bas.

<!-- /SPEC -->

<!-- SPEC:003-gestion-medias -->
### SPEC 003 — Gestion des médias (photos et logos)

**Branche** `003-gestion-medias` · **Priorité** P1 · **Dépend de** 001

#### User Scenarios & Testing

**US1 — Ajouter une photo depuis le téléphone (P1)**
*Test indépendant* : depuis l'écran d'une action, choisir une photo de 6 Mo prise au téléphone ; elle s'affiche recadrée et légère sur le site.

1. **Quand** je choisis une photo JPEG, PNG, WebP ou HEIC de moins de 15 Mo, **alors** elle est téléversée avec une barre de progression, puis affichée en aperçu.
2. **Quand** le fichier dépasse 15 Mo ou n'est pas une image, **alors** il est refusé avec un message clair.
3. **Quand** la connexion coupe pendant l'envoi, **alors** un bouton « Réessayer » apparaît et le contenu en cours de modification n'est pas perdu.

**US2 — Recadrer (P2)**
1. **Quand** je clique « Recadrer », **alors** je choisis la zone visible au format imposé par l'emplacement (3:2 pour l'accroche et les actions, 1:1 pour les portraits et les logos).

**US3 — Décrire l'image (P1)**
1. Chaque photo de contenu a une description FR et AR (texte alternatif). Une photo sans description FR empêche la publication du contenu.

#### Edge Cases
- Photo prise en portrait avec orientation EXIF : redressée automatiquement.
- Métadonnées EXIF (dont la position GPS) : supprimées à l'enregistrement.
- Média encore utilisé par un contenu : non supprimable.
- Logo SVG : accepté uniquement pour les partenaires et le logo du club, nettoyé (aucun script).

#### Requirements
- **FR-001** : Le système DOIT accepter JPEG, PNG, WebP, HEIC (photos) et SVG (logos), 15 Mo maximum.
- **FR-002** : Le système DOIT produire des variantes de largeur 480, 960 et 1600 px en WebP et JPEG, et servir la plus adaptée (`srcset`).
- **FR-003** : Le système DOIT supprimer les métadonnées EXIF et corriger l'orientation.
- **FR-004** : Le système DOIT conserver le recadrage choisi (coordonnées) sans altérer l'original.
- **FR-005** : Les médias DOIVENT être servis avec un cache navigateur d'un an (noms de fichiers versionnés).
- **FR-006** : Les justificatifs financiers (SPEC 013) DOIVENT être stockés dans un espace privé, jamais servi publiquement.

**Key Entities**
- **Média** : identifiant, nom d'origine, type MIME, largeur, hauteur, poids, recadrage (x, y, l, h), variantes, téléversé par, le.

#### Success Criteria
- **SC-001** : Une photo de téléphone de 5 Mo est servie sur mobile en moins de 150 Ko.
- **SC-002** : Aucune image publiée ne contient de coordonnées GPS (test automatisé).

#### Contexte technique (pour /speckit.plan)
- Stockage : volume Docker `media`, chemin `/media/{aaaa}/{mm}/{uuid}-{largeur}.{ext}`, servi directement par Caddy.
- Traitement : `imgscalr` ou `Thumbnailator` + `TwelveMonkeys` (lecture HEIC à vérifier ; à défaut conversion HEIC côté navigateur avant envoi).
- Nettoyage SVG : bibliothèque d'assainissement (ex. OWASP Java HTML Sanitizer adapté au SVG) ou rastérisation en PNG.
- Endpoints : `POST /api/admin/medias` (multipart), `PATCH /api/admin/medias/{id}` (recadrage, textes alternatifs), `DELETE /api/admin/medias/{id}`.
- Composant Angular partagé `cjd-media-picker` (aperçu, progression, recadrage).
- Justificatifs financiers (SPEC 013) : enregistrés sous `prive/justificatifs/{aaaa}/{uuid}.{ext}`, jamais routés par Caddy ; lecture par `GET /api/admin/caisse/justificatifs/{id}` après contrôle du rôle (ADR-0003). Formats : images et PDF.
<!-- /SPEC -->

<!-- SPEC:004-page-accueil -->
### SPEC 004 — Page d'accueil : accroche

**Branche** `004-page-accueil` · **Priorité** P1 · **Dépend de** 001, 003

#### User Scenarios & Testing

**US1 — Modifier l'accroche en FR et AR (P1, administrateur)**
*Test indépendant* : changer le titre FR, publier, voir le nouveau titre en haut du site FR.

1. **Quand** je modifie le titre, le mot mis en valeur, le texte d'introduction ou les libellés des boutons et clique « Enregistrer », **alors** la version de travail est sauvegardée et le site ne change pas.
2. **Quand** je clique « Publier », **alors** le site affiche la nouvelle accroche dans la minute.
3. **Quand** je clique « Aperçu », **alors** j'ouvre la page d'accueil avec la version de travail, signalée par un bandeau « Aperçu — non publié ».

**US2 — Mettre un mot en valeur (P1)**
1. **Étant donné** le mot « réussir » saisi comme mot mis en valeur, **alors** il apparaît en or dans le titre du site.
2. **Étant donné** un mot absent du titre, **quand** j'enregistre, **alors** le message « Doit apparaître tel quel dans le titre » s'affiche et la publication est bloquée.

**US3 — Changer la photo principale (P1)**
1. **Quand** je remplace la photo, **alors** j'utilise le sélecteur de la SPEC 003 au format 3:2 avec description FR/AR obligatoire.

#### Edge Cases
- Texte d'introduction au-delà de 220 caractères : compteur rouge, enregistrement refusé.
- Version AR incomplète au moment de publier : avertissement listant les champs vides ; la publication reste possible et le site AR masque l'élément concerné `[NEEDS CLARIFICATION: masquer l'élément ou afficher un repère ?]`.
- Les liens des boutons (vers « Nous soutenir » et « Contact ») sont fixes : seuls les libellés se modifient.

#### Requirements
- **FR-001** : Seul un administrateur DOIT pouvoir modifier l'accroche.
- **FR-002** : L'accroche DOIT comporter, en FR et AR : titre (≤ 90 caractères), mot mis en valeur, texte d'introduction (≤ 220), libellé du bouton principal (≤ 24), libellé du bouton secondaire (≤ 24) ; plus une photo avec description FR/AR.
- **FR-003** : L'accroche DOIT suivre le cycle Enregistrer / Aperçu / Publier du §3.4.
- **FR-004** : L'écran DOIT afficher l'état « Publié », « Modifications non publiées » et la date et l'auteur de la dernière modification.

**Key Entities**
- **Accroche** (singleton) : champs FR/AR ci-dessus, photo, version publiée, version de travail, statut.

#### Success Criteria
- **SC-001** : Un administrateur modifie et publie l'accroche au téléphone en moins de 3 minutes.

#### Contexte technique (pour /speckit.plan)
- Endpoints : `GET /api/public/accroche?lang=`, `GET|PUT /api/admin/accroche`, `POST /api/admin/accroche/publier`, `GET /api/admin/accroche/apercu`.
- L'aperçu passe par le site SSR avec un jeton d'aperçu signé de courte durée (`?apercu=<jeton>`).
- Mise en valeur : le site découpe le titre autour de la première occurrence exacte du mot.
<!-- /SPEC -->

<!-- SPEC:005-constat-resultats -->
### SPEC 005 — Constat et résultats

**Branche** `005-constat-resultats` · **Priorité** P1 · **Dépend de** 001

#### User Scenarios & Testing

**US1 — Modifier les chiffres de départ (P1, administrateur)**
*Test indépendant* : passer « 14 % » à « 15 % », publier, le grand chiffre du site change.

1. **Quand** je modifie la valeur ou le libellé FR/AR d'un chiffre de départ et publie, **alors** le site affiche le nouveau chiffre en grand.
2. **Étant donné** 2 chiffres de départ, **quand** j'essaie d'en ajouter un troisième, **alors** le bouton est désactivé avec le message « 2 maximum ».

**US2 — Gérer les premiers résultats (P1)**
1. **Quand** j'ajoute un résultat « 11 admis sur 34 » avec libellés FR/AR, **alors** il apparaît sur le site avec une animation de comptage.
2. **Quand** je fais glisser un résultat (ou utilise les boutons Monter / Descendre au téléphone), **alors** l'ordre du site suit.
3. **Étant donné** un nombre d'admis supérieur au nombre de candidats, **quand** j'enregistre, **alors** l'erreur « Le nombre d'admis ne peut pas dépasser le total » s'affiche.

**US3 — Signaler un chiffre à confirmer (P1)**
1. **Quand** je coche « À confirmer » sur un résultat, **alors** le site l'affiche entre crochets (ex. `[57] / 73`), le backoffice le surligne en orange et le tableau de bord le compte.
2. **Quand** je publie avec un chiffre à confirmer, **alors** une confirmation m'avertit avant de publier.

#### Edge Cases
- Résultat sans libellé AR : la publication avertit ; sur le site AR, le résultat est masqué.
- Zéro résultat : la sous-section « Les premiers résultats » est masquée sur le site.
- Valeurs en pourcentage ou en nombre : champ « valeur » libre pour les chiffres de départ (ex. `0 %`), entiers pour les résultats.

#### Requirements
- **FR-001** : Seul un administrateur DOIT pouvoir modifier cette section.
- **FR-002** : La section DOIT comporter : un titre FR/AR, un texte d'explication FR/AR, 0 à 2 chiffres de départ (valeur, libellé FR/AR), 0 à 8 résultats (admis, total, libellé FR/AR, ordre, « à confirmer »).
- **FR-003** : Le système DOIT suivre le cycle Enregistrer / Aperçu / Publier.
- **FR-004** : Le système DOIT vérifier `0 ≤ admis ≤ total`.

**Key Entities**
- **Constat** (singleton) : titre, texte, statut, versions.
- **Chiffre de départ** : valeur, libellé FR/AR, ordre.
- **Résultat** : admis, total, libellé FR/AR, ordre, à confirmer.

#### Success Criteria
- **SC-001** : Les chiffres affichés sur le site correspondent à 100 % aux valeurs publiées (test E2E).

#### Contexte technique (pour /speckit.plan)
- Endpoints : `GET /api/public/constat?lang=`, `GET|PUT /api/admin/constat`, `POST /api/admin/constat/publier`.
- Réordonnancement : champ `ordre` entier, sauvegarde de la liste complète.
- Glisser-déposer : Angular CDK Drag & Drop, avec alternative clavier et boutons.
<!-- /SPEC -->

<!-- SPEC:006-actions -->
### SPEC 006 — Actions

**Branche** `006-actions` · **Priorité** P1 · **Dépend de** 001, 003

#### User Scenarios & Testing

**US1 — Créer une action au téléphone (P1, éditeur)**
*Pourquoi* : c'est le contenu le plus souvent mis à jour, après chaque activité.
*Test indépendant* : créer « Journée d'orientation », photo, titre FR/AR, publier ; elle apparaît dans l'onglet 2025-2026 du site.

1. **Quand** je touche « Nouvelle action », **alors** un formulaire s'ouvre avec : photo, date, année scolaire, lieu, titre, description, mention courte, résultats chiffrés, en onglets FR / AR.
2. **Quand** j'enregistre sans titre FR, **alors** l'erreur « Le titre est obligatoire » s'affiche sur le champ.
3. **Quand** je publie, **alors** l'action apparaît sur le site dans son année scolaire, à sa place dans l'ordre.

**US2 — Ordonner et mettre en avant (P2)**
1. **Quand** je coche « Mettre en avant », **alors** l'action s'affiche en premier dans son année, en grand format.
2. **Quand** je réordonne les actions d'une année, **alors** le site suit l'ordre.

**US3 — Résultats chiffrés d'une action (P2)**
1. **Quand** j'ajoute un résultat (admis / total + libellé FR/AR), **alors** il s'affiche sur la carte de l'action.
2. **Étant donné** aucun résultat, **alors** la mention courte s'affiche à la place.

**US4 — Suivre les traductions (P1)**
1. **Étant donné** une action dont la description AR est vide, **alors** la liste affiche la pastille « AR incomplet » et l'onglet AR « 3 / 4 champs ».

**US5 — Dépublier ou supprimer (P2)**
1. **Quand** je dépublie, **alors** l'action disparaît du site et redevient brouillon.
2. **Quand** un administrateur supprime une action, **alors** une confirmation est demandée ; un éditeur ne peut que dépublier.

#### Edge Cases
- Année scolaire sans action publiée : son onglet n'apparaît pas sur le site.
- Années scolaires : générées automatiquement (année en cours et précédentes depuis 2024-2025) ; changement d'année au 1er septembre `[NEEDS CLARIFICATION: date de bascule — 1er septembre ou 1er octobre ?]`.
- Deux personnes modifient la même action : la seconde à enregistrer reçoit « Cette action a été modifiée par Salou à 18:40. Recharger ? » (verrou optimiste).

#### Requirements
- **FR-001** : Les éditeurs et administrateurs DOIVENT pouvoir créer, modifier, publier et dépublier une action ; seuls les administrateurs DOIVENT pouvoir la supprimer.
- **FR-002** : Une action DOIT avoir : photo (3:2), date, année scolaire, lieu FR/AR, titre FR/AR, description FR/AR, mention courte FR/AR, 0 à 4 résultats chiffrés, « mise en avant », ordre.
- **FR-003** : Pour publier, le titre FR, le titre AR, la photo et sa description FR DOIVENT être renseignés.
- **FR-004** : Le système DOIT suivre le cycle Enregistrer / Aperçu / Publier et afficher « Modifications non publiées » quand la version de travail diffère.
- **FR-005** : La liste DOIT être groupée par année scolaire (avec compteur), filtrable par statut, et afficher statut, complétude AR, auteur et date de dernière modification.
- **FR-006** : Le système DOIT détecter les modifications concurrentes (verrou optimiste).

**Key Entities**
- **Action** : champs ci-dessus, statut, versions, `version` (verrou), créée/modifiée par/le.
- **Résultat d'action** : admis, total, libellé FR/AR, ordre.

#### Success Criteria
- **SC-001** : Un éditeur publie une action complète (photo, FR, AR) au téléphone en moins de 5 minutes.
- **SC-002** : Aucune action publiée n'a de titre AR vide (contrainte vérifiée par test).

#### Contexte technique (pour /speckit.plan)
- Endpoints : `GET /api/public/actions?lang=&annee=`, `GET|POST /api/admin/actions`, `GET|PUT|DELETE /api/admin/actions/{id}`, `POST /api/admin/actions/{id}/publier`, `POST /api/admin/actions/{id}/depublier`, `PUT /api/admin/actions/ordre`.
- JPA `@Version` pour le verrou optimiste ; réponse 409 avec auteur et date de la version concurrente.
- Écrans : liste + éditeur en deux colonnes FR | AR sur PC ; onglets FR / AR et barre d'actions collante sur mobile (maquettes « Modifier une action »).
<!-- /SPEC -->

<!-- SPEC:007-bureau-partenaires -->
### SPEC 007 — Bureau et partenaires

**Branche** `007-bureau-partenaires` · **Priorité** P1 · **Dépend de** 001, 003

#### User Scenarios & Testing

**US1 — Gérer les membres du bureau (P1)**
*Test indépendant* : ajouter un membre avec photo et fonction FR/AR ; il apparaît dans « L'équipe » du site.

1. **Quand** j'ajoute un membre (nom, fonction FR, fonction AR, portrait 1:1), **alors** il apparaît sur le site immédiatement.
2. **Quand** je réordonne les membres, **alors** l'ordre du site suit.
3. **Quand** je passe un membre en « Ancien », **alors** il disparaît du site mais reste listé dans « Anciens membres ».

**US2 — Gérer les partenaires (P1)**
1. **Quand** j'ajoute un partenaire (nom, logo, lien facultatif), **alors** son logo apparaît dans « Ils nous accompagnent ».
2. **Étant donné** un partenaire sans lien, **alors** le logo n'est pas cliquable.

**US3 — Textes « Devenir partenaire » (P2, administrateur)**
1. **Quand** je modifie le titre ou le texte FR/AR d'un des quatre publics (grand public et diaspora, ONG et bailleurs, entreprises privées, institutions publiques), **alors** la carte correspondante du site change.

#### Edge Cases
- Membre sans portrait : initiales sur fond bleu.
- Nom de membre identique dans les deux langues : saisi une seule fois (les noms propres ne sont pas traduits) `[NEEDS CLARIFICATION: faut-il une graphie arabe des noms ?]`.
- Suppression définitive d'un membre ou partenaire : administrateur seulement.

#### Requirements
- **FR-001** : Les éditeurs DOIVENT pouvoir ajouter, modifier, réordonner et archiver membres et partenaires ; seuls les administrateurs DOIVENT pouvoir les supprimer.
- **FR-002** : Les changements DOIVENT être publiés immédiatement (pas de brouillon), comme l'indique l'écran.
- **FR-003** : Un membre DOIT avoir : nom, fonction FR, fonction AR, portrait (facultatif), statut (`ACTIF`, `ANCIEN`), ordre.
- **FR-004** : Un partenaire DOIT avoir : nom, logo, lien (facultatif), ordre, visible (oui/non).
- **FR-005** : Les quatre textes « Devenir partenaire » (titre et texte FR/AR) DOIVENT être modifiables par un administrateur.

**Key Entities**
- **Membre du bureau**, **Partenaire**, **Public cible** (4 lignes fixes : clé, titre FR/AR, texte FR/AR).

#### Success Criteria
- **SC-001** : Lors d'un changement de bureau, l'administrateur met à jour l'équipe complète en moins de 10 minutes.

#### Contexte technique (pour /speckit.plan)
- Endpoints : `GET /api/public/equipe?lang=`, `GET /api/public/partenaires`, `GET /api/public/publics?lang=`, CRUD sous `/api/admin/membres`, `/api/admin/partenaires`, `/api/admin/publics`, plus `PUT …/ordre`.
- Éviction du cache public à chaque écriture.
<!-- /SPEC -->

<!-- SPEC:008-site-public -->
### SPEC 008 — Site public (landing page FR / AR)

**Branche** `008-site-public` · **Priorité** P1 · **Dépend de** 002 à 007 (la section transparence n'apparaît qu'une fois la SPEC 015 livrée : elle ne bloque pas le MVP)

#### User Scenarios & Testing

**US1 — Comprendre le club en 30 secondes (P1, visiteur mobile)**
*Test indépendant* : ouvrir le site sur un téléphone en 4G lente ; l'accroche, la photo et les deux boutons sont visibles en moins de 2,5 s.

1. **Quand** j'ouvre `/` depuis un navigateur en arabe, **alors** je suis redirigé vers `/ar`, sinon vers `/fr`.
2. **Quand** je fais défiler, **alors** je vois dans l'ordre : accroche, constat et résultats, actions par année, qui sommes-nous, l'équipe, nous soutenir (dons et partenariat), partenaires, contact, pied de page.
3. **Quand** j'arrive sur les résultats, **alors** les nombres s'animent de 0 à leur valeur, sauf si mon appareil demande de réduire les animations.

**US2 — Changer de langue (P1)**
1. **Quand** je touche « عربي », **alors** la même section s'affiche en arabe, de droite à gauche, et l'URL devient `/ar#…`.
2. **Étant donné** un contenu sans traduction AR publiée, **alors** il est masqué sur `/ar` (jamais affiché en FR au milieu de l'arabe).

**US3 — Faire un don (P1)**
1. **Quand** je touche « Faire un don », **alors** je descends au bloc des dons avec les numéros Bankily et Masrvi et le bénéficiaire.
2. **Quand** je touche « Copier » à côté d'un numéro, **alors** il est copié et le bouton affiche « Copié » pendant 2 s, avec annonce aux lecteurs d'écran.

**US4 — Parcourir les actions (P1)**
1. **Quand** je choisis l'onglet « 2024-2025 », **alors** seules les actions de cette année s'affichent, l'action mise en avant en premier.

**US5 — Contacter le club (P1)** — formulaire décrit en SPEC 009.
1. **Quand** je touche « Écrire sur WhatsApp », **alors** WhatsApp s'ouvre vers le téléphone principal avec un message prérempli dans la langue de la page.

**US6 — Partager le site (P2)**
1. **Quand** je partage le lien sur WhatsApp ou Facebook, **alors** l'aperçu montre le titre, la description et la photo de l'accroche dans la langue du lien.

#### Edge Cases
- JavaScript désactivé ou en échec : tout le contenu reste lisible (rendu serveur) ; seuls les onglets d'années deviennent une liste complète.
- API indisponible : le serveur SSR sert la dernière version mise en cache ; à défaut, une page « Site en maintenance » avec le lien WhatsApp.
- Repères provisoires `[…]` : affichés en l'état (constitution, principe 5).
- Écrans larges : mise en page « Desktop » des maquettes à partir de 1024 px.

#### Requirements
- **FR-001** : Le site DOIT exister en deux versions, `/fr` et `/ar`, avec `lang` et `dir` corrects, balises `hreflang` réciproques et un sélecteur de langue qui conserve la section en cours.
- **FR-002** : Le site DOIT afficher les sections : en-tête (logo, navigation, langue, « Faire un don »), accroche, constat, actions, qui sommes-nous (texte, vision, missions, fiche : création, siège, récépissé, zone d'action), équipe, nous soutenir (dons, publics cibles, « Proposer un partenariat »), transparence (si un bilan est publié, SPEC 015), partenaires, contact, pied de page (réseaux, liens, mentions).
- **FR-003** : Tous les contenus DOIVENT venir de l'API publique (SPEC 002 à 007, 010, 015) ; seuls les libellés d'interface (navigation, boutons fixes) sont dans les fichiers de traduction Angular.
- **FR-004** : Les animations d'apparition au défilement et les compteurs DOIVENT être désactivés si `prefers-reduced-motion: reduce`.
- **FR-005** : Le site DOIT fournir : titre et description par langue, balises Open Graph et Twitter, `sitemap.xml`, `robots.txt`, données structurées `NGO` (schema.org).
- **FR-006** : La section « Qui sommes-nous » `[NEEDS CLARIFICATION: texte, vision et missions modifiables dans le backoffice (nouvelle spec) ou fixes en V1 ? — hypothèse : modifiables, ajoutés à la SPEC 004 comme bloc « À propos »]`.
- **FR-007** : Le site NE DOIT déposer aucun cookie et ne charger aucun traceur tiers ; mesure d'audience `[NEEDS CLARIFICATION: aucune, ou un outil sans cookie type Plausible / Umami auto-hébergé ?]`.

#### Success Criteria
- **SC-001** : NFR-01 à NFR-03 et NFR-07 respectés sur `/fr` et `/ar`, en mobile et en desktop (Lighthouse et Playwright en intégration continue).
- **SC-002** : Un visiteur trouve un numéro de don en un geste depuis le haut de la page.
- **SC-003** : 0 erreur axe-core sur les deux langues.

#### Contexte technique (pour /speckit.plan)
- Angular SSR (`@angular/ssr`), routes `/:lang`, `/:lang/actualites/:slug` (SPEC 010).
- Données chargées côté serveur via `TransferState` pour éviter un second appel au navigateur.
- Animations : `IntersectionObserver` + CSS, pas de bibliothèque d'animation.
- Polices auto-hébergées (sous-ensembles latin et arabe), `font-display: swap`, préchargement de la police des titres.
- Images : `NgOptimizedImage` avec `srcset` (SPEC 003), photo d'accroche en `priority`.
- Cache : réponses SSR `Cache-Control: public, max-age=60, stale-while-revalidate=600`.
- Section « Transparence » : rendue seulement si `GET /api/public/transparence?lang=` renvoie un bilan publié (SPEC 015) ; absente du plan du site et du `sitemap.xml` sinon.
<!-- /SPEC -->

<!-- SPEC:009-contact-messagerie -->
### SPEC 009 — Formulaire de contact et messagerie

**Branche** `009-contact-messagerie` · **Priorité** P1 · **Dépend de** 001, 002, 008

#### User Scenarios & Testing

**US1 — Envoyer un message depuis le site (P1, visiteur)**
*Test indépendant* : remplir le formulaire sur `/ar`, envoyer ; le message apparaît dans le backoffice et une copie arrive par e-mail.

1. **Quand** je remplis nom complet, e-mail ou téléphone, profil (« Vous êtes »), message, et envoie, **alors** le bouton passe à « Envoi… » puis l'écran « Merci, votre message est envoyé » s'affiche avec le délai de réponse.
2. **Quand** un champ est vide ou invalide, **alors** l'erreur s'affiche sous le champ concerné, le focus y va, et rien n'est envoyé.
3. **Quand** l'envoi échoue (réseau), **alors** mon texte est conservé et le message « L'envoi a échoué. Réessayez ou écrivez-nous sur WhatsApp » s'affiche.

**US2 — Traiter les messages (P1, éditeur)**
1. **Quand** un message arrive, **alors** il apparaît en tête de liste, marqué « Nouveau », et le compteur de l'onglet Messages augmente.
2. **Quand** j'ouvre un message, **alors** je vois : nom, profil, date et heure, langue du site, contact, texte, et les boutons de réponse.
3. **Quand** je touche « Répondre », **alors** WhatsApp s'ouvre si le contact est un téléphone, sinon mon application e-mail, avec une formule d'accueil dans la langue du message.
4. **Quand** je touche « Marquer comme traité », **alors** le message passe en « Traité » ; je peux annuler.
5. **Quand** j'écris une note interne, **alors** elle est enregistrée et visible seulement par l'équipe.

**US3 — Copie par e-mail (P1)**
1. **Quand** un message arrive, **alors** une copie est envoyée à l'adresse définie dans les paramètres, avec un lien vers le message dans le backoffice.

**US4 — Filtrer et exporter (P2)**
1. **Quand** je filtre « Non lus » ou « Traités », **alors** la liste se restreint.
2. **Quand** un administrateur clique « Export CSV », **alors** il télécharge les messages filtrés (UTF-8 avec BOM, compatible Excel).

#### Edge Cases
- Spam : champ piège invisible + 3 envois maximum par IP et par heure ; au-delà, refus silencieux côté utilisateur, journal côté serveur.
- Contact au format ni e-mail ni téléphone : refusé.
- Message de plus de 2 000 caractères : refusé avec compteur.
- Échec d'envoi de la copie e-mail : le message est quand même enregistré ; nouvel essai automatique 3 fois.
- Suppression : administrateur seulement, après confirmation.

#### Requirements
- **FR-001** : Le formulaire DOIT comporter : nom complet (2 à 80 car.), e-mail ou téléphone, profil parmi *Parent ou élève, Futur bénévole, Donateur, ONG ou bailleur de fonds, Entreprise, Institution publique*, message (10 à 2 000 car.). Tous obligatoires.
- **FR-002** : Le système DOIT enregistrer la langue du site et la date de réception.
- **FR-003** : Le système DOIT envoyer une copie e-mail du message à l'adresse des paramètres (SPEC 002).
- **FR-004** : Les messages DOIVENT avoir les statuts `NOUVEAU`, `LU`, `TRAITE`, et une note interne.
- **FR-005** : Le système DOIT protéger le formulaire contre le spam sans CAPTCHA visible.
- **FR-006** : Le système DOIT proposer un export CSV aux administrateurs.
- **FR-007** : Le système DOIT supprimer automatiquement les messages traités au bout de `[NEEDS CLARIFICATION: durée de conservation — 12 mois ?]`.
- **FR-008** : Le formulaire DOIT afficher une mention d'information sur l'usage des données.

**Key Entities**
- **Message** : nom, contact, type de contact (`EMAIL`, `TELEPHONE`), profil, texte, langue, statut, note interne, reçu le, traité par/le, copie e-mail envoyée (oui/non, essais).

#### Success Criteria
- **SC-001** : 100 % des messages valides envoyés sont présents dans le backoffice (test E2E).
- **SC-002** : La copie e-mail arrive en moins de 2 minutes dans 95 % des cas.
- **SC-003** : Un éditeur répond à un message sur WhatsApp en 2 gestes depuis la notification e-mail.

#### Contexte technique (pour /speckit.plan)
- Endpoints : `POST /api/public/messages` ; `GET /api/admin/messages?statut=&page=`, `GET|PATCH|DELETE /api/admin/messages/{id}`, `GET /api/admin/messages/export.csv`.
- Envoi e-mail asynchrone (`@Async` + table d'envoi ou Spring Retry), modèles Thymeleaf FR.
- Lien WhatsApp : `https://wa.me/222XXXXXXXX?text=…` encodé.
- Compteur de non-lus : `GET /api/admin/compteurs` partagé avec le tableau de bord (SPEC 011).
<!-- /SPEC -->

<!-- SPEC:010-actualites -->
### SPEC 010 — Actualités

**Branche** `010-actualites` · **Priorité** P2 · **Dépend de** 001, 003, 008

#### User Scenarios & Testing

**US1 — Rédiger et publier une actualité (P1 de la spec, éditeur)**
*Test indépendant* : créer « Les cours de vacances ont démarré », publier ; elle apparaît sur le site et a sa propre page partageable.

1. **Quand** je crée une actualité avec image, date, titre, résumé et texte en FR et AR, puis publie, **alors** elle apparaît en tête de la section « Actualités » du site et a une page `/fr/actualites/<slug>`.
2. **Quand** je mets du gras, de l'italique, une liste ou un lien dans le texte, **alors** la mise en forme apparaît sur le site, rien d'autre (pas de HTML libre).

**US2 — Programmer une publication (P2)**
1. **Quand** je choisis « Programmé » avec une date et une heure, **alors** l'actualité se publie seule à ce moment.

**US3 — Partager sur WhatsApp (P1 de la spec)**
1. **Quand** je consulte l'aperçu de partage dans le backoffice, **alors** je vois l'image, le titre et le résumé tels qu'ils apparaîtront dans WhatsApp et Facebook.
2. **Quand** un visiteur partage la page, **alors** l'aperçu correspond.

#### Edge Cases
- Aucune actualité publiée : la section est masquée sur le site.
- Slug : généré depuis le titre FR, unique, figé après la première publication ; slug AR = même slug.
- Actualité dépubliée : sa page renvoie 404 `[NEEDS CLARIFICATION: ou 410 / redirection vers l'accueil ?]`.
- Date programmée dans le passé : refusée.

#### Requirements
- **FR-001** : Une actualité DOIT avoir : image de couverture (facultative), date affichée, titre FR/AR (≤ 100), résumé FR/AR (≤ 200), texte FR/AR (texte enrichi limité), statut `BROUILLON` / `PROGRAMME` / `PUBLIE`, auteur.
- **FR-002** : Le site DOIT afficher les 3 dernières actualités sur la page d'accueil et une page par actualité.
- **FR-003** : Le système DOIT publier les actualités programmées à la minute près.
- **FR-004** : Le texte enrichi DOIT être stocké dans un format structuré (Markdown restreint) et nettoyé à l'affichage.
- **FR-005** : Chaque page d'actualité DOIT avoir ses balises Open Graph (titre, résumé, image 1200 × 630).

**Key Entities**
- **Actualité** : champs ci-dessus, slug, publiée le, programmée pour.

#### Success Criteria
- **SC-001** : Un éditeur publie une actualité au téléphone en moins de 5 minutes.
- **SC-002** : L'aperçu WhatsApp affiche image et titre pour 100 % des actualités publiées avec image.

#### Contexte technique (pour /speckit.plan)
- Endpoints : `GET /api/public/actualites?lang=&limite=`, `GET /api/public/actualites/{slug}?lang=`, CRUD `/api/admin/actualites`, `POST …/{id}/publier`, `POST …/{id}/programmer`.
- Programmation : `@Scheduled(cron = "0 * * * * *")` qui publie les actualités dues.
- Rendu Markdown côté serveur SSR avec liste blanche (gras, italique, listes, liens `https`).
- Image OG générée en variante 1200 × 630 (SPEC 003).
<!-- /SPEC -->

<!-- SPEC:011-tableau-de-bord -->
### SPEC 011 — Tableau de bord et journal d'activité

**Branche** `011-tableau-de-bord` · **Priorité** P2 · **Dépend de** 001 à 010

#### User Scenarios & Testing

**US1 — Voir ce qui demande mon attention (P1 de la spec)**
*Test indépendant* : avec 3 messages nouveaux et 1 traduction manquante, le tableau de bord affiche « 4 choses demandent votre attention ».

1. **Quand** j'ouvre le backoffice, **alors** la liste « À faire » montre, chacun avec un lien direct :
   - les nouveaux messages ;
   - les contenus publiés avec traduction AR incomplète ;
   - les brouillons et modifications non publiées ;
   - les paramètres manquants (repères provisoires) ;
   - les chiffres « à confirmer » ;
   - pour l'administrateur : les dépenses à valider (SPEC 013) ;
   - pour le trésorier : les dépenses rejetées à corriger et les cotisations en retard (SPEC 014).
2. **Étant donné** que je suis Éditeur, **alors** je ne vois pas les éléments réservés à l'administrateur (paramètres) ni ceux de la finance.
   **Étant donné** que je suis Trésorier, **alors** je ne vois que les éléments de finance (SPEC 013 à 015).
3. **Étant donné** rien à faire, **alors** le message « Tout est à jour » s'affiche.

**US2 — Suivre l'activité de l'équipe (P2)**
1. **Quand** j'ouvre le tableau de bord, **alors** je vois les 10 dernières activités : « Dialla a publié « Soutien aux candidats au baccalauréat » · il y a 2 h ».

**US3 — Raccourcis (P2)**
1. **Quand** je touche « Nouvelle action » ou « Actualité », **alors** le formulaire de création s'ouvre.

#### Requirements
- **FR-001** : Le tableau de bord DOIT calculer la liste « À faire » à partir de l'état réel des données, filtrée selon le rôle.
- **FR-002** : Le tableau de bord PC DOIT afficher en plus : actions de l'année en cours (statut, langues, date de modification) et messages récents.
- **FR-003** : Le journal DOIT conserver toutes les activités 24 mois et être consultable par l'administrateur. Les activités financières (opérations, validations, exports) ne sont pas purgées à 24 mois `[NEEDS CLARIFICATION: durée de conservation des écritures financières — hypothèse : 10 ans, à confirmer par le bureau]`.
- **FR-004** : Les dates relatives DOIVENT être en français : « il y a 2 h », « hier à 18:40 », « lundi », puis date complète au-delà de 7 jours.

#### Success Criteria
- **SC-001** : Le tableau de bord se charge en moins de 1 s sur mobile (une seule requête API agrégée).

#### Contexte technique (pour /speckit.plan)
- Endpoint agrégé `GET /api/admin/tableau-de-bord` (à faire, compteurs, activité, actions récentes, messages récents).
- Écran mobile : barre d'onglets Accueil / Actions / Actualités / Messages / Plus (maquettes `BoTabbar`).
- Écran PC : menu latéral (maquette `BoSidebar`).
- Le tableau de bord filtre chaque rubrique « À faire » par rôle côté API (l'API reste la seule autorité) ; les compteurs financiers viennent des modules `caisse` et `membres` via leur interface publique Modulith.
<!-- /SPEC -->

<!-- SPEC:012-deploiement-exploitation -->
### SPEC 012 — Déploiement, sauvegarde et exploitation

**Branche** `012-deploiement-exploitation` · **Priorité** P1 · **Dépend de** — (à mener en parallèle dès la SPEC 001)

#### User Scenarios & Testing

**US1 — Mettre en ligne une nouvelle version (P1, développeur)**
1. **Quand** une étiquette `vX.Y.Z` est poussée, **alors** l'intégration continue construit et teste les images Docker, les publie, et le déploiement sur le VPS se fait par `docker compose pull && docker compose up -d`.
2. **Quand** une migration Flyway échoue, **alors** l'API ne démarre pas et l'ancienne version reste en ligne.

**US2 — Restaurer après incident (P1)**
1. **Étant donné** une sauvegarde de la nuit, **quand** j'exécute la procédure de restauration documentée, **alors** base et médias sont restaurés en moins de 30 minutes.

**US3 — Être alerté (P2)**
1. **Quand** le site ne répond plus pendant 5 minutes, **alors** j'en suis averti `[NEEDS CLARIFICATION: par e-mail, WhatsApp, Telegram ? Outil : Uptime Kuma auto-hébergé, UptimeRobot ?]`.

#### Requirements
- **FR-001** : Tous les services DOIVENT démarrer avec une seule commande `docker compose up -d` et un fichier `.env`.
- **FR-002** : HTTPS DOIT être automatique, HTTP redirigé vers HTTPS, en-têtes de sécurité (HSTS, CSP, `X-Content-Type-Options`, `Referrer-Policy`).
- **FR-003** : La base et les médias DOIVENT être sauvegardés chaque nuit, gardés 14 jours, et copiés hors du VPS `[NEEDS CLARIFICATION: destination — stockage objet, Google Drive, second serveur ?]`.
- **FR-004** : L'API DOIT exposer `/actuator/health` (non public) pour la supervision.
- **FR-005** : Un script DOIT créer le premier compte administrateur (`docker compose run api creer-admin <email>`).
- **FR-006** : Les journaux applicatifs DOIVENT être conservés 30 jours, sans données personnelles des messages.

#### Success Criteria
- **SC-001** : Une mise en production prend moins de 10 minutes, sans coupure de plus de 30 s.
- **SC-002** : Note A ou A+ sur securityheaders.com et SSL Labs.
- **SC-003** : Le test de restauration sur une machine vierge retrouve la base, une photo recadrable et un justificatif financier lisible (par un administrateur ou un trésorier uniquement).

#### Contexte technique (pour /speckit.plan)
- CI : GitHub Actions (build Maven + tests Testcontainers, build Angular + tests, Lighthouse CI, images vers GHCR).
- Images : `eclipse-temurin:25-jre` (API), `node:lts-alpine` (SSR), `caddy:2` (proxy + fichiers du backoffice).
- Le VPS héberge déjà d'autres services `[NEEDS CLARIFICATION: le VPS utilise-t-il déjà un reverse proxy (Traefik, Nginx) ou Kubernetes ? Le site doit-il s'y intégrer plutôt qu'avoir son propre Caddy ?]`.
<!-- /SPEC -->

<!-- SPEC:013-caisse -->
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

#### Contexte technique (pour /speckit.plan)
- Nouveau module Spring Modulith `caisse` (paquet `…caisse`) ; il dépend des modules `utilisateurs` (rôles), `parametres` (rappel des numéros) et `medias` (stockage privé) par leurs interfaces publiques. ADR-0007 : trésorerie, entiers MRU, opérations immuables, contre-passation.
- Montants : `long` en base (`BIGINT`) et en Java, jamais `double`/`BigDecimal` pour de l'ouguiya entière. Le solde d'un compte est **calculé** (somme des opérations validées), jamais stocké en dur, ou alors mis en cache et contrôlé par un test d'invariant.
- Tables (migration Flyway dédiée, ne jamais modifier une migration commitée) : `compte_tresorerie`, `categorie_operation`, `operation`, `justificatif`. Contraintes : `montant > 0`, source ≠ destination pour un transfert, pas de `UPDATE`/`DELETE` sur `operation` validée (déclencheur SQL en plus du contrôle Java).
- Rôle **Trésorier** : nouvelle migration sur la table `utilisateur` (valeur `TRESORIER` du rôle), mise à jour de la liste des utilisateurs et de l'invitation (SPEC 001), du `SecurityFilterChain` : `/api/admin/caisse/**` → `ADMIN` ou `TRESORIER` ; validation → `ADMIN` seulement. Le garde de route Angular par rôle est étendu ; l'API reste la seule autorité.
- Justificatifs : `POST /api/admin/caisse/operations/{id}/justificatif` (multipart), lecture `GET /api/admin/caisse/justificatifs/{id}` avec contrôle de rôle et `Cache-Control: private, no-store`, stockés sous `prive/justificatifs/` (SPEC 003, ADR-0003) ; jamais exposés par Caddy.
- Endpoints : `GET|POST /api/admin/caisse/comptes`, `PATCH /api/admin/caisse/comptes/{id}`, `GET|POST /api/admin/caisse/operations`, `GET /api/admin/caisse/operations/{id}`, `POST /api/admin/caisse/operations/{id}/valider`, `…/rejeter`, `…/annuler`, `GET /api/admin/caisse/operations/export.csv`, `GET|POST|PATCH /api/admin/caisse/categories`, `GET /api/admin/caisse/soldes`.
- Verrou optimiste `@Version` sur `operation` (validations concurrentes → 409).
- Export CSV : écrit en flux, UTF-8 avec BOM pour Excel, séparateur `;`, aucun nouveau paquet.
- Écrans (maquettes « BO Caisse », « Nouvelle opération », « Validation ») : liste des comptes et journal ; formulaire d'opération mobile en une colonne avec prise de photo (`<input type="file" accept="image/*,application/pdf" capture>`) ; file de validation avec aperçu du justificatif.
- Tests : invariants de solde (propriétés), immutabilité, 403 Éditeur / 401 anonyme sur toutes les routes, justificatif inaccessible sans rôle, double validation concurrente ; Playwright : saisie d'une dépense au format mobile 390 px puis validation.
<!-- /SPEC -->

<!-- SPEC:014-membres-cotisations -->
### SPEC 014 — Membres et cotisations

**Branche** `014-membres-cotisations` · **Priorité** P1 (Finances) · **Dépend de** 001, 013

Module Finances : le trésorier tient le registre des membres du club et suit le paiement de leur cotisation. Les membres **ne se connectent pas** (pas d'espace membre, pas de carte de membre en V1) : ce registre est un outil interne du bureau.

#### User Scenarios & Testing

**US1 — Tenir le registre des membres (P1, trésorier)**
*Test indépendant* : ajouter « Aminetou » avec son téléphone ; elle apparaît dans la liste des membres actifs.

1. **Quand** j'ajoute un membre (nom, téléphone, e-mail facultatif, date d'adhésion), **alors** il apparaît dans la liste avec le statut « Actif ».
2. **Étant donné** un téléphone ou un e-mail déjà utilisé par un autre membre, **quand** j'enregistre, **alors** un avertissement de doublon propose d'ouvrir la fiche existante.
3. **Quand** je recherche par nom ou par téléphone, **alors** la liste est filtrée sans recharger la page.
4. **Quand** je marque un membre « Ancien », **alors** il sort des cotisations à venir et reste dans l'historique.
5. **Étant donné** un membre qui a des paiements, **quand** je tente de le supprimer, **alors** c'est refusé (on le passe en « Ancien »).

**US2 — Fixer le barème de cotisation (P1, administrateur)**
1. **Quand** je définis, pour un exercice, le montant de la cotisation en MRU `[À CONFIRMER]`, **alors** il s'applique à tous les membres actifs de l'exercice.
2. **Étant donné** qu'aucun montant n'est défini pour l'exercice, **alors** l'écran Cotisations affiche le repère `[MONTANT DE LA COTISATION À CONFIRMER]` et aucun statut « en retard » n'est calculé.
3. **Étant donné** une cotisation différente pour un membre (réduction, exonération), **quand** je la saisis avec un motif, **alors** elle remplace le barème pour ce membre.

**US3 — Enregistrer le paiement d'une cotisation (P1, trésorier)**
*Test indépendant* : enregistrer un paiement complet pour un membre ; son statut passe à « À jour » et le solde du compte choisi augmente.

1. **Quand** j'enregistre un paiement (membre, exercice, montant, date, compte de trésorerie), **alors** une recette de catégorie « cotisation » est créée dans la caisse (SPEC 013) et rattachée au membre.
2. **Étant donné** un paiement inférieur au montant dû, **alors** le statut du membre est « Partiel » et le reste à payer est affiché.
3. **Étant donné** un paiement supérieur au montant dû, **alors** un avertissement propose de le lier à l'exercice suivant (paiement d'avance).
4. **Quand** j'annule un paiement, **alors** la contre-passation de la caisse est créée (SPEC 013, US7) et le statut du membre est recalculé.

**US4 — Suivre qui est à jour et relancer (P1, trésorier)**
*Test indépendant* : avec 10 membres actifs dont 3 sans paiement, l'écran affiche « 7 à jour · 3 en retard ».

1. **Quand** j'ouvre l'écran Cotisations, **alors** je vois pour l'exercice courant : le nombre de membres à jour, partiels et en retard, le total encaissé et le total attendu, et la liste filtrable.
2. **Quand** je touche « Relancer » à côté d'un membre en retard, **alors** WhatsApp s'ouvre vers son numéro avec un message prérempli (en français), sans envoi automatique.
3. **Quand** j'exporte, **alors** je télécharge un CSV (membre, statut, montant dû, payé, reste), et l'export est inscrit au journal d'activité.

**US5 — Consulter l'historique d'un membre (P2)**
1. **Quand** j'ouvre la fiche d'un membre, **alors** je vois ses paiements par exercice, avec leur lien vers l'opération de caisse.

#### Edge Cases
- Un membre qui rejoint en cours d'exercice : cotisation due en totalité `[NEEDS CLARIFICATION: ou au prorata ? — hypothèse : en totalité]`.
- Numéro de téléphone saisi avec espaces, tirets ou indicatif : normalisé (8 chiffres, comme la SPEC 002) ; pour un numéro étranger, saisie libre avec indicatif.
- Nom avec accents ou écriture arabe : accepté, recherche insensible à la casse et aux accents.
- Un membre ajouté, puis retiré par erreur : suppression possible tant qu'il n'a aucun paiement.
- Changement de barème après des paiements : les paiements déjà enregistrés ne changent pas, seul le reste à payer est recalculé.

#### Requirements
- **FR-001** : Le système DOIT gérer un registre de membres : nom, téléphone, e-mail (facultatif), date d'adhésion, statut (`ACTIF`, `ANCIEN`), notes internes (facultatif).
- **FR-002** : L'accès au registre et aux cotisations DOIT être réservé aux rôles Administrateur et Trésorier ; seul l'administrateur DOIT fixer le barème. Un Éditeur reçoit 403.
- **FR-003** : Le système DOIT gérer une cotisation par membre et par exercice, avec un montant par défaut (barème) et une exception motivée possible.
- **FR-004** : Tout paiement de cotisation DOIT créer une recette dans la caisse de la SPEC 013 ; il NE DOIT PAS exister de paiement de cotisation sans opération de caisse.
- **FR-005** : Le système DOIT calculer le statut de chaque membre pour chaque exercice : « À jour » (payé ≥ dû), « Partiel » (0 < payé < dû), « En retard » (payé = 0 après la date limite du barème) `[NEEDS CLARIFICATION: date limite de paiement de la cotisation — hypothèse : 30 jours après le début de l'exercice]`.
- **FR-006** : La relance DOIT passer par un lien WhatsApp prérempli ; le système NE DOIT PAS envoyer de message automatiquement.
- **FR-007** : Les données des membres sont des données personnelles : elles DOIVENT être limitées au strict nécessaire, ne jamais apparaître sur le site public ni dans les journaux applicatifs, et être exportables ou supprimables sur demande d'un membre `[NEEDS CLARIFICATION: durée de conservation d'un ancien membre — hypothèse : 3 ans après son départ]`.
- **FR-008** : Chaque ajout, modification, paiement, annulation et export DOIT être inscrit au journal d'activité.

**Key Entities**
- **Membre** : nom, téléphone, e-mail (facultatif), date d'adhésion, statut, notes, créé par, le.
- **Barème de cotisation** : exercice, montant (entier MRU), date limite.
- **Cotisation** : membre, exercice, montant dû (barème ou exception), motif d'exception.
- **Paiement de cotisation** : cotisation, opération de caisse (SPEC 013), montant, date.

#### Success Criteria
- **SC-001** : Un trésorier enregistre un paiement de cotisation au téléphone en moins de 1 minute.
- **SC-002** : Le total « encaissé » de l'écran Cotisations est égal à la somme des recettes de catégorie « cotisation » de l'exercice dans la caisse (contrôle automatisé).
- **SC-003** : 100 % des routes `/api/admin/membres/**` et `/api/admin/cotisations/**` refusent un Éditeur (403) ; aucune donnée de membre n'est présente dans `/api/public/**` (test automatisé).
- **SC-004** : Le registre de 200 membres se charge et se filtre en moins de 1 s sur mobile.

#### Points ouverts
- `[NEEDS CLARIFICATION: le club a-t-il plusieurs catégories de membres (étudiant, actif, bienfaiteur) avec des cotisations différentes ? — hypothèse : une seule cotisation par exercice, exceptions au cas par cas]`

#### Contexte technique (pour /speckit.plan)
- Nouveau module Spring Modulith `membres`, dépendant du module `caisse` par son interface publique : l'enregistrement d'un paiement appelle `caisse.enregistrerRecette(...)` dans la **même transaction** ; une opération de caisse de catégorie « cotisation » ne peut être créée que par ce module (SPEC 013, US2.4).
- Tables (nouvelle migration Flyway) : `membre`, `bareme_cotisation`, `cotisation`, `paiement_cotisation` (clé étrangère vers `operation`).
- Statut « À jour / Partiel / En retard » : calculé à la lecture par une requête agrégée (pas de colonne dénormalisée), un seul appel pour les compteurs de l'écran.
- Endpoints : `GET|POST /api/admin/membres`, `GET|PATCH /api/admin/membres/{id}`, `GET|PUT /api/admin/cotisations/bareme/{exercice}`, `GET /api/admin/cotisations?exercice=&statut=`, `POST /api/admin/cotisations/{id}/paiements`, `POST /api/admin/cotisations/paiements/{id}/annuler`, `GET /api/admin/cotisations/export.csv`.
- Recherche : normalisation sans accents (`unaccent` de PostgreSQL) ; index sur le nom et le téléphone normalisés.
- Lien WhatsApp : `https://wa.me/{numéro}?text=` encodé, message prérempli dans un fichier de traduction du backoffice (aucune chaîne en dur).
- Écran Cotisations (maquette « BO Cotisations ») : bandeau des compteurs, filtres en pastilles, liste en cartes sur mobile, tableau sur PC.
- Tests : statut recalculé après paiement partiel / complet / annulé, égalité total encaissé = recettes « cotisation », 403 Éditeur, absence de données membres dans l'API publique et les journaux.
<!-- /SPEC -->

<!-- SPEC:015-rapports-transparence -->
### SPEC 015 — Rapports, subventions et transparence

**Branche** `015-rapports-transparence` · **Priorité** P2 (Finances) · **Dépend de** 013, 014, 008 (006 pour le rattachement à une action)

Module Finances : produire les bilans demandés par l'assemblée générale et par les bailleurs, suivre les subventions, et publier si le bureau le souhaite une synthèse chiffrée sur le site. La publication est **toujours volontaire** et **agrégée**.

#### User Scenarios & Testing

**US1 — Suivre une subvention ou un don d'un bailleur (P2, trésorier)**
*Test indépendant* : créer la subvention « Bailleur X » de 500 000 MRU, y rattacher une recette de 250 000 MRU et une dépense de 80 000 MRU ; l'écran affiche reçu 250 000, utilisé 80 000.

1. **Quand** je crée une subvention (bailleur, intitulé, montant accordé, période, référence de la convention, action concernée facultative), **alors** elle apparaît dans la liste avec reçu, utilisé et reste.
2. **Quand** je saisis ou ouvre une opération de la caisse (SPEC 013), **alors** je peux la rattacher à une subvention et/ou à une action (SPEC 006) ; une opération validée peut être rattachée après coup sans être modifiée sur ses autres champs.
3. **Étant donné** des dépenses rattachées qui dépassent le montant accordé, **alors** un avertissement « Dépassement de N MRU » s'affiche.
4. **Quand** je joins la convention (PDF), **alors** elle est stockée dans l'espace privé (SPEC 003) et lisible seulement par l'administrateur et le trésorier.

**US2 — Produire le bilan de l'exercice (P2, trésorier et administrateur)**
*Test indépendant* : sur un jeu d'opérations connu, le total des recettes, des dépenses et le solde final correspondent à ceux calculés à la main.

1. **Quand** j'ouvre « Rapports › Bilan d'exercice » et choisis un exercice, **alors** je vois : soldes d'ouverture et de clôture par compte, recettes et dépenses par catégorie, résultat de l'exercice (recettes − dépenses), nombre d'opérations.
2. **Étant donné** des dépenses « À valider » dans l'exercice, **alors** elles sont signalées et exclues des totaux.
3. **Quand** j'exporte, **alors** je télécharge un CSV, et je peux imprimer une version mise en page (CSS d'impression) pour l'assemblée générale ; l'export est inscrit au journal d'activité.

**US3 — Produire un rapport pour un bailleur (P2)**
1. **Quand** je choisis une subvention, **alors** je vois la liste des opérations rattachées avec leurs justificatifs, les totaux par catégorie et le solde de la subvention.
2. **Quand** j'exporte, **alors** je télécharge un CSV et une version imprimable avec la liste des justificatifs référencés.

**US4 — État des cotisations de l'exercice (P2)**
1. **Quand** j'ouvre « Rapports › Cotisations », **alors** je vois le nombre de membres à jour / partiels / en retard, le total encaissé et attendu, sans les noms si je choisis « Version publique ».

**US5 — Publier une synthèse sur le site (P2, administrateur)**
*Test indépendant* : publier le bilan, ouvrir `/fr` et `/ar`, voir la section « Transparence » ; la dépublier, elle disparaît.

1. **Quand** je prépare la synthèse publique d'un exercice, **alors** elle reprend des chiffres **agrégés** (total des recettes et des dépenses, répartition par grande catégorie en pourcentage, nombre de membres) et un texte d'explication FR / AR modifiable.
2. **Quand** je clique « Aperçu », **alors** j'ouvre la section avec la version de travail, signalée par un bandeau « Aperçu — non publié ».
3. **Quand** je clique « Publier », **alors** la section « Transparence » apparaît dans la minute sur le site, sur le cycle Enregistrer / Aperçu / Publier du §3.4.
4. **Étant donné** que le site n'a aucune synthèse publiée, **alors** la section n'apparaît pas et aucun lien n'y mène.
5. **Étant donné** qu'une synthèse est publiée, **quand** les opérations de l'exercice changent ensuite, **alors** la synthèse publiée **ne change pas** tant qu'on ne la republie pas.
6. **Étant donné** une synthèse sans texte AR, **alors** elle est masquée sur le site arabe (comme le reste du site, SPEC 008).

#### Edge Cases
- Subvention en plusieurs versements : plusieurs recettes rattachées, le « reçu » est leur somme.
- Une opération annulée (SPEC 013, US7) et sa contre-passation se neutralisent dans tous les rapports ; l'originale reste listée avec la mention « Annulée ».
- Exercice en cours : le bilan est provisoire et le dit (« Exercice non clôturé »). `[NEEDS CLARIFICATION: la clôture d'un exercice est-elle un acte explicite qui verrouille la saisie ? — hypothèse : non en V1, bilan toujours recalculable]`
- Un montant en MRU très élevé : affichage avec séparateur de milliers (« 1 250 000 MRU »), en chiffres occidentaux sur les deux langues `[NEEDS CLARIFICATION: chiffres arabes orientaux ou occidentaux sur /ar ? — hypothèse : occidentaux, comme dans le reste du site]`.
- Le texte d'explication ne doit jamais contenir de nom de donateur ou de membre : un avertissement rappelle la règle à l'enregistrement.

#### Requirements
- **FR-001** : L'accès aux rapports et aux subventions DOIT être réservé aux rôles Administrateur et Trésorier ; seul l'administrateur DOIT publier ou dépublier la synthèse publique. Un Éditeur reçoit 403.
- **FR-002** : Le système DOIT gérer des subventions (bailleur, intitulé, montant accordé, période, référence, convention privée, action facultative) et calculer reçu, utilisé et reste à partir des opérations validées rattachées.
- **FR-003** : Le rattachement d'une opération à une subvention ou à une action DOIT pouvoir être ajouté ou changé sans modifier le montant, la date, le compte ni le justificatif d'une opération validée (la règle d'immuabilité de la SPEC 013 reste respectée) et DOIT être tracé.
- **FR-004** : Le système DOIT fournir : le bilan d'exercice, le rapport par subvention, l'état des cotisations ; chacun exportable en CSV (UTF-8 avec BOM, séparateur `;`) et imprimable.
- **FR-005** : Les totaux des rapports DOIVENT être calculés uniquement à partir des opérations validées et non annulées.
- **FR-006** : La synthèse publique DOIT suivre le cycle version de travail / version publiée du §3.4 ; son contenu publié est une copie figée (chiffres agrégés + texte FR / AR), indépendante des opérations ultérieures.
- **FR-007** : La synthèse publique NE DOIT contenir aucune donnée nominative (membres, donateurs, bénéficiaires de dépenses) ni aucun justificatif ; elle NE DOIT PAS exposer de montant individuel d'une opération.
- **FR-008** : L'API publique DOIT exposer la synthèse publiée par `GET /api/public/transparence?lang=` (cache 60 s) ; elle renvoie 404 lorsqu'aucune synthèse n'est publiée.
- **FR-009** : Chaque création, modification et rattachement de subvention, chaque export et chaque publication ou dépublication DOIT être inscrit au journal d'activité.

**Key Entities**
- **Subvention** : bailleur, intitulé, montant accordé (entier MRU), début, fin, référence de convention, convention (fichier privé), action (facultative), statut (`EN_COURS`, `CLOTUREE`).
- **Rattachement d'opération** : opération, subvention (facultative), action (facultative), modifié par, le.
- **Synthèse publique** : exercice, chiffres agrégés figés, texte FR / AR, version de travail, version publiée, statut.

#### Success Criteria
- **SC-001** : Le bilan d'un exercice de 500 opérations se génère en moins de 3 s et ses totaux sont égaux à la somme des opérations validées (contrôle automatisé).
- **SC-002** : Un administrateur publie la synthèse publique au téléphone en moins de 3 minutes une fois le texte rédigé.
- **SC-003** : Aucune réponse de `/api/public/**` ni aucune page publique ne contient de nom de membre, de donateur ou de justificatif (test automatisé sur le HTML rendu et le JSON).
- **SC-004** : Sans synthèse publiée, le site ne contient ni section « Transparence » ni entrée dans le `sitemap.xml` (test automatisé).

#### Points ouverts
- `[NEEDS CLARIFICATION: format du rapport pour les bailleurs — CSV + impression suffisent-ils, ou faut-il un PDF généré par le serveur (nouvelle dépendance à justifier) ? — hypothèse : CSV et impression en V1]`
- `[NEEDS CLARIFICATION: les bailleurs imposent-ils un modèle de rapport financier propre ? — hypothèse : non, rapport générique]`

#### Contexte technique (pour /speckit.plan)
- Nouveau module Spring Modulith `rapports`, en lecture seule sur `caisse` et `membres` (requêtes agrégées via leurs interfaces publiques), propriétaire des tables `subvention`, `rattachement_operation` et `synthese_publique`. Le rattachement est une table à part pour ne jamais modifier une ligne `operation` validée (ADR-0007).
- Migration Flyway dédiée ; `synthese_publique` suit le modèle publié / brouillon `jsonb` du §3.4 ; « Publier » fige les chiffres agrégés au moment du clic, dans une transaction.
- Endpoints : `GET|POST /api/admin/subventions`, `GET|PUT /api/admin/subventions/{id}`, `PUT /api/admin/operations/{id}/rattachement`, `GET /api/admin/rapports/bilan?exercice=`, `GET /api/admin/rapports/subvention/{id}`, `GET /api/admin/rapports/cotisations?exercice=`, `…/export.csv`, `GET|PUT /api/admin/transparence`, `POST /api/admin/transparence/publier`, `POST /api/admin/transparence/depublier`, `GET /api/public/transparence?lang=`.
- Agrégats : requêtes SQL `GROUP BY` sur les opérations validées et non annulées (ni contre-passation, ni originale annulée) ; index sur `(exercice, statut, categorie_id)`.
- Impression : feuille de style `@media print` dédiée aux écrans de rapport ; **aucune bibliothèque PDF** (toute dépendance serait à justifier dans `plan.md` et à valider avec le bureau).
- Site public : la SPEC 008 rend la section « Transparence » côté serveur uniquement si l'API répond 200 ; textes de chiffres via les fichiers de traduction `fr.json` / `ar.json`, jamais en dur.
- Écrans (maquettes « BO Rapports » et section « Transparence » du site) : sélecteur d'exercice, cartes de totaux, tableaux défilants horizontalement sur mobile avec propriétés CSS logiques.
- Tests : totaux = somme des opérations validées, neutralisation des annulations, synthèse figée après modification des opérations, aucune donnée nominative dans l'API publique ni le HTML rendu, section absente sans publication.
<!-- /SPEC -->

---

### SPEC 021 — Cartes de membre vérifiables

**Branche** `021-cartes-membre` · **Priorité** P2 (Finances) · **Dépend de** 001, 003, 014, 008

Cartes de membre générées par le bureau (sans compte membre), avec QR code vers une page publique de vérification. Numéro d'origine « 016 » dans la v1.3 en ligne, renuméroté 021 car 016 à 020 sont déjà pris dans le dépôt. Écrans : BO Cartes, Carte d'un membre (aperçu, envoi, révocation), carte recto-verso, page de vérification (site), en mobile 390 px et desktop 1440 px. Le corps détaillé (scénarios, FR, SC) est à rédiger : `docs/specs-input/021-cartes-membre/spec-input.md`.

---

## 6. Points ouverts consolidés

À trancher avant ou pendant `/speckit.clarify` :

> **Conflit à trancher avant `/speckit-specify` de la SPEC 013** (constaté le 2026-10-10) : la version en ligne de cette spécification (document Claude « Spécification fonctionnelle — Site et backoffice C.J.D. ») décrit un autre modèle de caisse pour les SPEC 013 à 015 : validation a posteriori des dépenses au-delà de 5 000 MRU, clôture mensuelle, reçus en français, dons en nature hors V1. Le présent document, l'ADR-0007 et `docs/specs-input/013` à `015` retiennent au contraire la validation de toute dépense par un administrateur, sans seuil (points 17 à 29 ci-dessous). Pour les SPEC 001 à 012, les deux versions concordent.

| # | Spec | Question | Hypothèse retenue en attendant |
|---|---|---|---|
| 1 | Socle | Nom de domaine du site | `[DOMAINE]` |
| 2 | Socle | Délivrabilité de l'e-mail auto-hébergé (port 25, PTR) | Stalwart + relais Brevo de secours (ADR-0004) |
| 3 | 001 | Lien magique ouvert sur un autre appareil que celui de la demande | Accepté |
| 4 | 002 | Nom exact du bénéficiaire Bankily / Masrvi | `[À CONFIRMER]` |
| 5 | 002 | Autres moyens de don (Sedad, RIB) | Non en V1 |
| 6 | 004 | Affichage d'un champ AR vide sur le site arabe | Élément masqué |
| 7 | 006 | Date de bascule de l'année scolaire | 1er septembre |
| 8 | 007 | Graphie arabe des noms des membres | Non, nom saisi une fois |
| 9 | 008 | « Qui sommes-nous » modifiable dans le backoffice | Oui, bloc « À propos » ajouté à la SPEC 004 |
| 10 | 008 | Mesure d'audience | Aucune en V1 |
| 11 | 009 | Durée de conservation des messages traités | 12 mois |
| 12 | 009 | Délai de réponse annoncé après envoi | `[DÉLAI À CONFIRMER]` |
| 13 | 010 | Réponse d'une actualité dépubliée | 404 |
| 14 | 012 | Canal d'alerte en cas de panne | E-mail |
| 15 | 012 | Destination de la copie hors VPS des sauvegardes | À définir |
| 16 | 012 | Intégration au reverse proxy existant du VPS | Caddy dédié |
| 17 | 013 | Exercice comptable | Année scolaire (bascule alignée sur la SPEC 006) |
| 18 | 013 | Validation de toute dépense ou au-dessus d'un seuil | Toute dépense, sans seuil |
| 19 | 013 | Solde négatif d'un compte | Avertissement, pas de blocage |
| 20 | 013 | Administrateur seul : valider ses propres saisies | Un second administrateur actif est requis |
| 21 | 013 | Liste initiale des catégories d'opérations | À fournir par le trésorier |
| 22 | 013 | Saisie ou import des dons Bankily / Masrvi | Saisie à la main en V1 |
| 23 | 011, 013 | Durée de conservation des écritures financières | 10 ans |
| 24 | 014 | Montant de la cotisation, date limite, prorata | `[À CONFIRMER]` ; 30 jours ; en totalité |
| 25 | 014 | Catégories de membres (étudiant, actif, bienfaiteur) | Une seule cotisation, exceptions motivées |
| 26 | 014 | Conservation des données d'un ancien membre | 3 ans après le départ |
| 27 | 015 | Rapport bailleur : PDF serveur ou CSV + impression | CSV + impression (aucune nouvelle dépendance) |
| 28 | 015 | Clôture explicite d'un exercice | Non en V1 |
| 29 | 015 | Chiffres arabes orientaux ou occidentaux sur `/ar` | Occidentaux |

---

## 7. Traçabilité maquettes → specs

| Maquette (artifact) | Spec |
|---|---|
| Mobile · Français, Mobile · العربية, Desktop · Français, Desktop · العربية | 008 (+ 009 pour le contact) |
| BO mobile · Connexion, BO PC · Connexion | 001 |
| BO mobile/PC · Paramètres et utilisateurs | 001, 002 |
| BO mobile/PC · Page d'accueil | 004 |
| BO mobile/PC · Constat et résultats | 005 |
| BO mobile · Modifier une action, BO PC · Actions | 006 |
| BO PC · Modifier une action (`BO-PC-Action`) — **planche à concevoir** | 006 |
| BO mobile/PC · Bureau et partenaires | 007 |
| BO mobile · Messages, Détail d'un message, BO PC · Messages | 009 |
| BO PC · Détail d'un message (`BO-PC-Message`) — **planche à concevoir** | 009 |
| BO mobile · Actualité, BO PC · Actualités | 010 |
| BO mobile · Accueil, BO PC · Tableau de bord, BO mobile · Plus | 011 |
| Composants Menu latéral PC, Barre d'onglets mobile | 011 (navigation commune) |
| BO · Caisse, Nouvelle opération, Validation | 013 |
| BO · Cotisations | 014 |
| BO · Rapports, section Transparence du site | 015 (+ 008 pour l'affichage) |
