# Spécification fonctionnelle — Site et backoffice du Club des Jeunes de Dafort (C.J.D.)

|  |  |
|---|---|
| Version | 1.9 — 27 décembre 2026 (les 5 derniers écrans PC passés au nouveau style ; point ouvert 30 dessiné sur PC) · 1.8 — 27 décembre 2026 (27 éléments disparus remis sur les écrans PC, specs de vues 2.1 ; points ouverts 37 et 38 réglés sur la maquette) · 1.7 — 27 décembre 2026 (les 48 specs de vues réécrites mot pour mot d'après les maquettes, règles parentes alignées) · 1.6 — 27 décembre 2026 (une spec enfant par vue du backoffice : 48 vues, dans deux documents) · 1.5 — 26 décembre 2026 (backoffice PC sans défilement : 9 specs enfants ajoutées, 31 au total) · 1.4 — décembre 2026 (22 specs enfants pour les écrans ajoutés aux maquettes) · 1.3 — octobre 2026 (cartes de membre vérifiables, SPEC 021 ; mobile et desktop à égalité ; module Finances : SPEC 013 à 021) |
| Auteur | Fodiye Camara |
| Statut | Brouillon à valider par le bureau |
| Méthode | Spec-driven development avec GitHub Spec Kit + Claude Code |
| Maquettes | Artifact « Landing page C.J.D. » (pages *Landing page* et *Backoffice*) |

## 0. Mode d'emploi du document

Ce fichier est le **document maître** ; les specs sont dans cinq fichiers à part (§5). L'ensemble se découpe en entrées pour GitHub Spec Kit :

| Partie du document | Commande Spec Kit | Fichier produit |
|---|---|---|
| §2 Constitution | /speckit.constitution | .specify/memory/constitution.md |
| §3 Socle technique | contexte de chaque `/speckit.plan` | specs/NNN-…/plan.md |
| Chaque bloc `SPEC NNN` (§5) | `/speckit.specify` puis `/speckit.clarify` | specs/NNN-…/spec.md |
| Sous-section « Contexte technique » d'une spec | /speckit.plan | `specs/NNN-…/plan.md`, `data-model.md`, `contracts/` |
| — | `/speckit.tasks`, `/speckit.analyze`, `/speckit.implement` | `tasks.md`, puis le code |

### 0.1 Utiliser Spec Kit avec Claude Code

Spec Kit prend en charge Claude Code nativement : l'initialisation installe les commandes `/speckit.*` dans `.claude/commands/`.

```
# Prérequis : uv (https://docs.astral.sh/uv/), git, Claude Code
uvx --from git+https://github.com/github/spec-kit.git specify init cjd-site --ai claude
cd cjd-site && claude
```

Puis, dans Claude Code, pour chaque spec dans l'ordre du §4 :

```
/speckit.constitution  <coller le §2>
/speckit.specify       <coller le bloc SPEC 001 sans sa sous-section « Contexte technique »>
/speckit.clarify       (répond aux [NEEDS CLARIFICATION])
/speckit.plan          <coller le §3 + la sous-section « Contexte technique » de la SPEC 001>
/speckit.tasks
/speckit.analyze       (contrôle de cohérence spec / plan / tâches)
/speckit.implement
```

### 0.2 Découper automatiquement

Chaque spec, enfant compris, est encadrée par des marqueurs `<!-- SPEC:NNN-slug -->` (ou `NNN.N-slug`) et `<!-- /SPEC -->` dans les fichiers du projet. Ce script crée un fichier par spec :

```
# à lancer une fois par fichier de specs (§5)
python3 - specs-parentes-001-005-cjd.md <<'EOF'
import re, sys, pathlib
src = pathlib.Path(sys.argv[1]).read_text(encoding="utf-8")
for slug, body in re.findall(r"<!-- SPEC:([\w.-]+) -->\n(.*?)<!-- /SPEC -->", src, re.S):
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
- **Maquettes de référence** : chaque spec liste ses écrans en version mobile (390 px) et desktop (1440 px) ; les deux ont la même priorité.
- **Scénarios** : format *Étant donné / Quand / Alors* (Given / When / Then).
- **`[NEEDS CLARIFICATION: …]`** : point à trancher par le bureau avant `/speckit.plan`. Liste consolidée au §6.
- **Langue** : FR = français, AR = arabe (écrit de droite à gauche, RTL).
- **Specs enfants** : chaque vue du backoffice a sa spec enfant `NNN.N`, mobile et PC ensemble. Elles sont dans deux documents : `specs-vues-contenu-reglages-cjd.md` (SPEC 001 à 011, noté [contenu] au §4) et `specs-vues-finances-cjd.md` (SPEC 013 à 021, noté [finances]). Les pages du site (004.1, 008.1 à 008.3, 010.1) et les modèles communs (003.1, 011.2, 011.3) suivent leur spec parente (§5). La maquette fait foi pour l'écran : la spec de vue la décrit mot pour mot. Sur une règle métier, la spec parente fait foi. Chaque spec de vue liste aussi ses « Différences » entre téléphone et ordinateur, et ce qui est « Non dessiné ». Une spec enfant garde le format Spec Kit et passe dans `/speckit.specify` juste après sa parente. Sa branche est `NNN.N-slug`.

## 1. Contexte et vision

### 1.1 L'association

Le Club des Jeunes de Dafort (C.J.D.) est une association d'étudiants créée le 13 mai 2025 (récépissé FA 0100003), avec un siège à Nouakchott et des actions à Dafort. Elle lutte contre l'échec scolaire : cours de soutien, test de niveau avant et évaluation après, orientation des bacheliers, sensibilisation des familles. Constat de départ : en 2024-2025, 0 % de réussite au brevet à Dafort.

### 1.2 Objectifs du produit

1. **Convaincre** : présenter le constat, les actions et les résultats chiffrés à quatre publics — grand public et diaspora, ONG et bailleurs de fonds, entreprises privées, institutions publiques.
2. **Faire agir** : don par mobile (Bankily, Masrvi), contact (WhatsApp, e-mail, formulaire), bénévolat, partenariat.
3. **Rendre le bureau autonome** : tous les contenus du site sont modifiables en FR et AR depuis un backoffice utilisable aussi bien au téléphone que sur ordinateur, sans développeur.
4. **Tenir les finances du club** : caisse multi-comptes, cotisations des membres, dons et subventions, dépenses justifiées et validées, bilans pour l'AG et les bailleurs, transparence publique, cartes de membre vérifiables par QR code.

### 1.3 Hors périmètre (version 1)

- Paiement en ligne : les dons sont **affichés** (numéros et bénéficiaire), jamais encaissés par le site.
- Traduction automatique : la saisie AR est **manuelle**.
- Espace membre en ligne (les membres ne se connectent pas), newsletter. Les cartes de membre sont générées par le bureau (SPEC 021), sans compte membre.
- Comptabilité générale en partie double et plan comptable normalisé : la caisse est une comptabilité de trésorerie ; ses exports permettent à un comptable de reprendre les données.
- Application mobile native.

### 1.4 Acteurs

| Acteur | Description | Accès |
|---|---|---|
| Visiteur | Toute personne qui consulte le site public, en FR ou AR, sur téléphone ou sur ordinateur | Site public |
| Administrateur | Membre du bureau responsable du site | Tout le backoffice, y compris paramètres, comptes et suppression |
| Éditeur | Membre du bureau qui publie des contenus | Accroche, constat, actions, actualités, bureau, partenaires, messages |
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

## 2. Constitution du projet

1. **Bilingue à égalité.** Chaque texte visible du site existe en FR et en AR. L'AR s'affiche de droite à gauche (`dir="rtl"`, mise en page miroir), avec une police adaptée (Readex Pro). Aucune chaîne n'est codée en dur dans l'interface publique : tout vient des contenus ou des fichiers de traduction.
2. **Mobile et desktop à égalité.** Chaque écran du site et du backoffice a une maquette mobile (390 px) et une maquette desktop (1440 px), livrées, testées et acceptées ensemble ; la mise en page bascule à 1024 px. Toute fonction est réalisable au téléphone comme sur ordinateur. Zones tactiles d'au moins 44 × 44 px sur mobile ; clavier, souris et glisser-déposer pris en charge sur desktop. Sur ordinateur, une page du backoffice tient dans l'écran sans défilement ; au téléphone, le défilement vertical est normal.
3. **Sobre en données.** Les visiteurs sont souvent sur réseau mobile lent. La page d'accueil pèse moins de 1 Mo au premier chargement, images comprises, et s'affiche sans JavaScript (rendu serveur).
4. **Accessible.** Niveau WCAG 2.2 AA : contrastes, libellés de champs, navigation au clavier, focus visible, `prefers-reduced-motion` respecté pour toutes les animations.
5. **Rien d'inventé.** Une donnée manquante s'affiche comme repère provisoire visible (`[À CONFIRMER]`), jamais comme une valeur plausible. Le backoffice signale chaque repère restant.
6. **Le bureau garde la main.** Un contenu publié ne change sur le site que lorsqu'un membre clique sur « Publier ». Toute modification est tracée (qui, quoi, quand).
7. **Sécurité par défaut.** Pas d'inscription publique au backoffice, comptes créés par invitation. Mots de passe hachés (Argon2id ou bcrypt), sessions en cookie `HttpOnly; Secure; SameSite=Lax`, protection CSRF, limitation de débit sur la connexion et le formulaire public. Les données personnelles des messages sont minimisées.
8. **Simple à exploiter.** Un seul VPS, `docker compose up -d` suffit à tout démarrer. Sauvegarde quotidienne automatique de la base et des médias.
9. **Testé avant d'être livré.** Chaque scénario d'acceptation devient un test automatisé (back : JUnit + Testcontainers ; front : tests de composants + un test E2E Playwright par parcours P1, exécuté en format mobile et en format desktop).
10. **Fidèle aux maquettes.** Palette (bleu nuit `#0A2A5E`, bleu `#1654A6`, or `#F5B400`, fond `#F4F2EC`), typographies (Bricolage Grotesque pour les titres, Readex Pro pour le texte), composants et libellés suivent l'artifact de maquettes.

## 3. Socle technique commun

### 3.1 Pile

| Couche | Choix |
|---|---|
| API | Java 25, Spring Boot 4.1 (Web, Security, Data JPA, Validation, Mail), Spring Modulith, Flyway |
| Base de données | PostgreSQL 18 |
| Site public | Angular 22 avec rendu serveur (SSR) et hydratation (ADR-0005) |
| Backoffice | Angular, application séparée (SPA) : barre d'onglets et écrans plein largeur sur mobile, menu latéral et colonnes sur desktop ; installable sur le téléphone |
| Organisation du code | *Proposition* : un dépôt avec `api/` (Maven) et `web/` (espace de travail Angular avec deux applications `site` et `admin`, plus une bibliothèque partagée `ui`) |
| Hébergement | VPS personnel, Docker Compose en V1 puis Kubernetes + ArgoCD en V2 (ADR-0006) |
| Reverse proxy | *Proposition* : Caddy (HTTPS Let's Encrypt automatique) |
| E-mail | Stalwart auto-hébergé, relais sortant de secours (ADR-0004) |

### 3.2 Services Docker Compose

| Service | Rôle | Exposé |
|---|---|---|
| proxy | Caddy : HTTPS, routage `/` → `site`, `/admin` → `admin`, `/api` → `api`, `/media` → fichiers | 80, 443 |
| site | Serveur Node du rendu SSR Angular | interne |
| admin | Fichiers statiques du backoffice | interne |
| api | Spring Boot | interne |
| db | PostgreSQL, volume `pgdata` | interne |
| mail | Stalwart : envoi des e-mails de l'application, boîtes du domaine | 25, 465, 993 |
| backup | `pg_dump` quotidien + archive des volumes `media` et `mail_data`, rotation 14 jours | — |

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

Le bureau et les partenaires sont publiés **immédiatement** (pas de brouillon), comme dans les maquettes.

**Complétude de la traduction.** Pour chaque contenu, l'API calcule `completude_ar = champs AR remplis / champs FR remplis`. Elle alimente les pastilles « Complet », « 3 / 4 champs », « AR incomplet ».

**Journal d'activité.** Table `journal` (`id, utilisateur_id, action, type_contenu, contenu_id, libelle, cree_le`). Écrit par l'API à chaque création, modification, publication, suppression et connexion.

**Médias.** Voir SPEC 003.

### 3.5 Exigences non fonctionnelles communes

| ID | Exigence |
|---|---|
| NFR-01 | LCP < 2,5 s sur la page d'accueil, en profils Lighthouse « mobile 4G lente » et « desktop » |
| NFR-02 | Poids de la page d'accueil < 1 Mo au premier chargement |
| NFR-03 | Score Lighthouse Accessibilité ≥ 95 sur les pages publiques et les écrans du backoffice |
| NFR-04 | Navigateurs : Chrome Android, Safari iOS, Samsung Internet, Firefox et Chrome desktop (deux dernières versions) |
| NFR-05 | Restauration complète depuis la sauvegarde en moins de 30 minutes, procédure écrite et testée |
| NFR-06 | Aucun secret dans le dépôt : configuration par fichier `.env` non versionné |
| NFR-07 | Chaque écran est conforme à ses deux maquettes (mobile et desktop) ; aucun défilement horizontal entre 360 et 1920 px de large |
| NFR-08 | Aucune page du backoffice PC ne défile entre 1180 × 760 et 1920 × 1080 ; les listes se parcourent par pagination (SPEC 011.2) |

## 4. Découpage et ordre de réalisation

| Spec | Titre | Priorité | Dépend de | Écrans (mobile + desktop) |
|---|---|---|---|---|
| 001 | Authentification et utilisateurs | P1 | — | BO Connexion (utilisateurs : SPEC 001.3) |
| 001.1 | Vue « Mot de passe oublié » | P1 | 001.5 | [contenu] |
| 001.2 | Vue « Mon compte » | P2 | 001.5 | [contenu] |
| 001.3 | Vue « Utilisateurs : comptes » | P1 | 001, 011.2, 011.3 | [contenu] |
| 001.4 | Vue « Rôles et permissions » | P2 | 001.3 | [contenu] |
| 001.5 | Vue « Connexion » | P1 | 001 | [contenu] |
| 002 | Paramètres du site | P1 | 001 | BO Paramètres |
| 002.1 | Vue « Paramètres du site » | P1 | 002, 011.3 | [contenu] |
| 003 | Gestion des médias | P1 | 001 | (transverse : photos, logos) |
| 003.1 | Recadrer une photo | P2 | 003, 004, 010 | Recadrage avec rendu du site : page d'accueil, bureau, action, actualité, carte de membre |
| 004 | Page d'accueil — accroche | P1 | 001, 003 | BO Page d'accueil |
| 004.1 | Aperçu de la version non publiée | P2 | 004, 008 | Site avec bandeau « Aperçu — non publié » |
| 004.2 | Vue « Page d'accueil » | P1 | 004, 011.3 | [contenu] |
| 004.3 | Vue « Recadrer la photo d'accueil » | P2 | 003.1 | [contenu] |
| 005 | Constat et résultats | P1 | 001 | BO Constat et résultats |
| 005.1 | Vue « Constat et résultats » | P1 | 005, 011.3 | [contenu] |
| 006 | Actions | P1 | 001, 003 | BO Actions (liste et éditeur) |
| 006.1 | Vue « Actions » | P1 | 006, 011.2 | [contenu] |
| 006.2 | Vue « Historique d'une action » | P2 | 006.3 | [contenu] |
| 006.3 | Vue « Modifier une action » | P1 | 006.1, 011.3 | [contenu] |
| 006.4 | Vue « Recadrer la photo d'une action ou d'une actualité » | P2 | 003.1 | [contenu] |
| 007 | Bureau et partenaires | P1 | 001, 003 | BO Bureau et partenaires |
| 007.1 | Vue « Membre du bureau » | P1 | 007.3, 011.3 | [contenu] |
| 007.2 | Vue « Partenaires » | P1 | 007, 011.2, 011.3 | [contenu] |
| 007.3 | Vue « Bureau » | P1 | 007, 011.2 | [contenu] |
| 007.4 | Vue « Anciens membres » | P2 | 007.1 | [contenu] |
| 007.5 | Vue « Recadrer un portrait » | P2 | 003.1 | [contenu] |
| 007.6 | Vue « Textes Devenir partenaire » | P2 | 007.3, 011.3 | [contenu] |
| 008 | Site public | P1 | 002 à 007 | Mobile FR/AR, Desktop FR/AR |
| 008.1 | Pages secondaires du site en arabe | P1 | 008, 010, 015, 021 | Section Actualités (AR) ; Page d'une actualité (AR) ; Section Transparence (AR) ; Vérification d'une carte (AR) |
| 008.2 | Page « Site en maintenance » | P2 | 008, 012 | Site en maintenance (FR + AR sur la même page) |
| 008.3 | Action à la une en grand format | P2 | 006, 008 | Section « Nos actions » (FR) ; Section « Nos actions » (AR) |
| 009 | Formulaire de contact et messagerie | P1 | 001, 002, 008 | Contact (site), BO Messages, Détail d'un message |
| 009.1 | Vue « Messages » | P1 | 009, 011.2 | [contenu] |
| 009.2 | Vue « Détail d'un message » | P1 | 009.1, 011.3 | [contenu] |
| 010 | Actualités | P2 | 001, 003, 008 | BO Actualités, section Actualités et page d'une actualité (site) |
| 010.1 | Page introuvable (404) | P2 | 010 | Page 404 |
| 010.2 | Vue « Modifier une actualité » | P2 | 010.3, 006.4, 011.3 | [contenu] |
| 010.3 | Vue « Actualités » | P2 | 010, 011.2 | [contenu] |
| 011 | Tableau de bord, navigation et journal d'activité | P2 | 001 à 010 | BO Accueil, Tableau de bord, menu latéral (déplié et réduit) |
| 011.1 | Vue « Journal d'activité » | P2 | 011, 011.2 | [contenu] |
| 011.2 | Modèle commun des listes sur ordinateur | P1 | 001 | Liste sans fiche ouverte ; Liste avec fiche ouverte à droite ; Menu réduit |
| 011.3 | Modèle commun de saisie, confirmation et annulation | P1 | 001 | Formulaire pleine page ; Saisie dans une fiche |
| 011.4 | Vue « Tableau de bord » | P1 | 011 | [contenu] |
| 011.5 | Vue « Menu et navigation » | P1 | 001 | [contenu] |
| 012 | Déploiement, sauvegarde et exploitation | P1 | — (en parallèle) | — |
| 013 | Caisse : comptes et opérations | P1 (Finances) | 001, 002, 003 | BO Caisse, Nouvelle dépense, recette ou transfert, Validation |
| 013.1 | Vue « Détail d'une opération » | P1 | 013.6 | [finances] |
| 013.2 | Vue « Justificatif » | P1 | 013.6 | [finances] |
| 013.3 | Vue « Contrôle et clôture » | P2 | 013.6, 011.3 | [finances] |
| 013.4 | Vue « Nouvelle recette » | P1 | 013.6, 011.3 | [finances] |
| 013.5 | Vue « Nouveau transfert » | P1 | 013.6, 011.3 | [finances] |
| 013.6 | Vue « Caisse » | P1 | 013, 011.2 | [finances] |
| 013.7 | Vue « Nouvelle dépense » | P1 | 013.6, 011.3 | [finances] |
| 013.8 | Vue « Valider une dépense » | P1 | 013.6, 013.2 | [finances] |
| 014 | Membres et cotisations | P1 (Finances) | 001, 013 | BO Cotisations, Encaisser une cotisation |
| 014.1 | Vue « Registre des membres » | P1 | 014, 011.2 | [finances] |
| 014.2 | Vue « Barème des cotisations » | P1 | 014, 011.3 | [finances] |
| 014.3 | Vue « Relancer les retards » | P2 | 014.5, 011.3 | [finances] |
| 014.4 | Vue « Fiche d'un membre » | P1 | 014.1, 011.3 | [finances] |
| 014.5 | Vue « Cotisations » | P1 | 014, 011.2 | [finances] |
| 014.6 | Vue « Encaisser une cotisation » | P1 | 014.5, 013, 011.3 | [finances] |
| 015 | Rapports, subventions et transparence | P2 (Finances) | 013, 014, 008 | BO Rapports, section Transparence du site |
| 015.1 | Vue « Fiche d'une subvention » | P1 | 015, 013 | [finances] |
| 015.2 | Vue « Publier la transparence » | P2 | 015, 011.3 | [finances] |
| 015.3 | Vue « Rapports : catégories, subventions, soldes » | P2 | 015.4, 011.2 | [finances] |
| 015.4 | Vue « Rapports : synthèse » | P2 | 015 | [finances] |
| 015.5 | Vue « Nouvelle subvention » | P1 | 015, 011.3 | [finances] |
| 021 | Cartes de membre vérifiables | P2 (Finances) | 001, 003, 014, 008 | BO Cartes, Carte d'un membre, carte recto-verso, page de vérification (site) |
| 021.1 | Vue « Carte d'un membre » | P1 | 021.3, 011.3 | [finances] |
| 021.2 | Vue « Photo de la carte » | P2 | 021.1, 003.1 | [finances] |
| 021.3 | Vue « Cartes de membre » | P1 | 021, 011.2 | [finances] |

**MVP mis en ligne** = 001 à 009 + 012, avec leurs specs de vues P1 et les deux specs transverses 011.2 et 011.3, à livrer juste après la 001 ; la 008.1 (pages secondaires en arabe) se livre au fil des specs 010, 015 et 021. Chaque spec enfant suit sa parente dans le même lot. Les specs 010 et 011 suivent.

**Module Finances** = 013 → 014 → 015 ; la 021 (cartes de membre) peut suivre dès que la 014 est livrée. Il peut démarrer dès que 001 à 003 sont livrées, en parallèle du site public : il sert au bureau même avant la mise en ligne du site.

## 5. Spécifications

Les specs parentes sont dans trois fichiers : `specs-parentes-001-005-cjd.md`, `specs-parentes-006-011-cjd.md` et `specs-parentes-012-021-cjd.md`. Les specs des vues du backoffice sont dans `specs-vues-contenu-reglages-cjd.md` et `specs-vues-finances-cjd.md`. Ils portent les mêmes marqueurs : le script du §0.2 fonctionne sur les cinq.

### SPEC 001 — Authentification et gestion des utilisateurs

**Branche** `001-auth-utilisateurs` · **Priorité** P1 · **Dépend de** —

### Maquettes de référence

Les deux versions ont la même priorité (constitution, principe 2). Sources : `docs/design/sources/<nom>.dc.html`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Connexion | BO-Mobile-Connexion | BO-PC-Connexion |
| Utilisateurs et rôles (page à part, SPEC 001.3) | BO-Mobile-Utilisateurs | BO-PC-Utilisateurs |

Specs enfants (une par vue) : SPEC 001.1 (Mot de passe oublié), SPEC 001.2 (Mon compte), SPEC 001.3 (Utilisateurs : comptes), SPEC 001.4 (Rôles et permissions), SPEC 001.5 (Connexion).

#### User Scenarios & Testing

**US1 — Se connecter par lien magique (P1)** Un membre du bureau saisit son e-mail et reçoit un lien de connexion, sans mot de passe à retenir. *Pourquoi* : la plupart des membres utilisent le backoffice au téléphone et oublient leurs mots de passe. *Test indépendant* : avec un compte existant, demander un lien, l'ouvrir, arriver sur le tableau de bord.

1. **Étant donné** un compte actif `dialla@…`, **quand** je saisis cette adresse et valide, **alors** l'écran « Vérifiez votre boîte e-mail » s'affiche et un e-mail contenant un lien est envoyé.
2. **Étant donné** une adresse inconnue, **quand** je la saisis, **alors** le même écran s'affiche (on ne révèle pas si le compte existe) et aucun e-mail n'est envoyé.
3. **Étant donné** un lien reçu il y a moins de 15 minutes et jamais utilisé, **quand** je l'ouvre, **alors** je suis connecté et redirigé vers le tableau de bord.
4. **Étant donné** un lien déjà utilisé ou vieux de plus de 15 minutes, **quand** je l'ouvre, **alors** un message m'invite à demander un nouveau lien.

**US2 — Se connecter par e-mail et mot de passe (P1)** Un membre qui a défini un mot de passe peut l'utiliser à la place du lien. *Test indépendant* : basculer sur « Utiliser un mot de passe », se connecter.

1. **Étant donné** un compte avec mot de passe, **quand** je saisis les bons identifiants, **alors** je suis connecté.
2. **Étant donné** de mauvais identifiants, **quand** je valide, **alors** le message « E-mail ou mot de passe incorrect » s'affiche, sans préciser lequel est faux.
3. **Étant donné** 5 échecs en 15 minutes pour une même adresse ou IP, **quand** je réessaie, **alors** la connexion est refusée pendant 15 minutes.
4. **Quand** je clique « Mot de passe oublié ? », **alors** je reçois un lien magique qui me connecte et m'amène au formulaire de changement de mot de passe.

**US3 — Inviter et gérer les membres (P1, administrateur)** L'administrateur invite un membre, choisit son rôle, peut le désactiver. *Test indépendant* : inviter `oumar@…` comme Éditeur, il reçoit un e-mail, se connecte, ne voit pas « Paramètres ».

1. **Quand** l'administrateur invite une adresse avec un nom et un rôle, **alors** un compte « Invité » est créé et un e-mail d'invitation (lien valable 7 jours) est envoyé.
2. **Étant donné** un Éditeur connecté, **quand** il ouvre une URL réservée à l'administrateur, **alors** l'API répond 403 et l'interface affiche « Accès réservé aux administrateurs ».
3. **Étant donné** un Trésorier connecté, **quand** il ouvre les actions ou les paramètres, **alors** l'accès est refusé ; **quand** un Éditeur ouvre la caisse, **alors** l'accès est refusé (403).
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
- **FR-005** : Le système DOIT gérer trois rôles : **Administrateur** (tout, y compris la validation des dépenses), **Éditeur** (accroche, constat, actions, actualités, bureau, partenaires, messages) et **Trésorier** (finances et cartes de membre : SPEC 013 à 021). Un compte a un seul rôle.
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

- **SC-001** : Un membre se connecte au téléphone comme sur ordinateur en moins de 1 minute, ouverture de l'e-mail comprise.
- **SC-002** : 100 % des routes `/api/admin/**` refusent une requête sans session valide (test automatisé sur toutes les routes).
- **SC-003** : Un Éditeur ne peut atteindre aucune fonction réservée à l'administrateur, ni par l'interface ni par l'API.

#### Points ouverts

- `[NEEDS CLARIFICATION: le lien magique doit-il ouvrir la session dans le navigateur où il est cliqué, même s'il diffère de celui de la demande ? — hypothèse retenue : oui]`

#### Contexte technique (pour /speckit.plan)

- Spring Security avec sessions serveur (Spring Session JDBC), cookie `SESSION` `HttpOnly; Secure; SameSite=Lax`, jeton CSRF en cookie lisible par Angular (`XSRF-TOKEN`).
- Jetons magiques : 32 octets aléatoires, encodés base64url, seul le hash SHA-256 est stocké.
- Mots de passe : `DelegatingPasswordEncoder` avec Argon2id.
- Limitation de débit : Bucket4j en mémoire (une seule instance d'API).
- Endpoints : `POST /api/auth/lien`, `GET /api/auth/lien/{jeton}`, `POST /api/auth/connexion`, `POST /api/auth/deconnexion`, `GET /api/auth/moi`, `PUT /api/auth/moi/mot-de-passe` ; `GET|POST /api/admin/utilisateurs`, `PATCH /api/admin/utilisateurs/{id}`.
- Tables : `utilisateur`, `jeton_connexion`, tables Spring Session.
- Écrans Angular : `/admin/connexion` (bascule lien ↔ mot de passe, état « Vérifiez votre boîte e-mail »), `/admin/utilisateurs` (SPEC 001.3).
- Garde de route Angular par rôle ; l'API reste la seule autorité.

### SPEC 002 — Paramètres du site

**Branche** `002-parametres-site` · **Priorité** P1 · **Dépend de** 001

### Maquettes de référence

Les deux versions ont la même priorité (constitution, principe 2). Sources : `docs/design/sources/<nom>.dc.html`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Paramètres du site | BO-Mobile-Parametres | BO-PC-Parametres |

Specs enfants (une par vue) : SPEC 002.1 (Paramètres du site).

#### User Scenarios & Testing

**US1 — Renseigner les numéros de don (P1, administrateur)** *Pourquoi* : sans numéros, le bloc « Faire un don » affiche des repères provisoires et ne collecte rien. *Test indépendant* : saisir un numéro Bankily, enregistrer, voir le numéro sur le site public.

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

- **SC-001** : Un administrateur renseigne les deux numéros de don au téléphone comme sur ordinateur en moins de 2 minutes.
- **SC-002** : Après mise en ligne, le site ne contient plus aucun repère `[…]` lié aux paramètres (contrôle automatisé sur le HTML rendu).

#### Points ouverts

- `[NEEDS CLARIFICATION: nom exact du bénéficiaire affiché dans Bankily et Masrvi]`
- `[NEEDS CLARIFICATION: faut-il un numéro Sedad ou un RIB en plus de Bankily et Masrvi ?]`

#### Contexte technique (pour /speckit.plan)

- Endpoints : `GET /api/public/parametres?lang=` (sous-ensemble public), `GET|PUT /api/admin/parametres`.
- Validation Bean Validation ; numéros mauritaniens : 8 chiffres, premier chiffre 2, 3 ou 4.
- Éviction du cache public `parametres` à l'enregistrement.
- Écran : `/admin/parametres`, sections repliables sur mobile, un seul bouton « Enregistrer » collant en bas.

### SPEC 003 — Gestion des médias (photos et logos)

**Branche** `003-gestion-medias` · **Priorité** P1 · **Dépend de** 001

### Maquettes de référence

Les deux versions ont la même priorité (constitution, principe 2). Sources : `docs/design/sources/<nom>.dc.html`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Sélecteur de média — photo d'une action | BO-Mobile-Action | BO-PC-Action |
| Sélecteur de média — couverture d'actualité | BO-Mobile-Actualite | BO-PC-Actualite |
| Sélecteur de média — photo de l'accroche | BO-Mobile-Page | BO-PC-Page |

Le sélecteur est un composant partagé (`ui/media-picker`) : sur mobile il ouvre l'appareil photo ou la galerie, sur desktop il accepte aussi le glisser-déposer.

Specs enfants (une par vue) : SPEC 003.1 (Recadrer une photo).

#### User Scenarios & Testing

**US1 — Ajouter une photo depuis le téléphone ou l'ordinateur (P1)** *Test indépendant* : depuis l'écran d'une action, choisir une photo de 6 Mo prise au téléphone ; elle s'affiche recadrée et légère sur le site.

1. **Quand** je choisis une photo JPEG, PNG, WebP ou HEIC de moins de 15 Mo, **alors** elle est téléversée avec une barre de progression, puis affichée en aperçu.
2. **Quand** le fichier dépasse 15 Mo ou n'est pas une image, **alors** il est refusé avec un message clair.
3. **Quand** la connexion coupe pendant l'envoi, **alors** un bouton « Réessayer » apparaît et le contenu en cours de modification n'est pas perdu.
4. **Étant donné** que je suis sur ordinateur, **quand** je glisse une image dans la zone du sélecteur, **alors** elle est téléversée comme si je l'avais choisie.

**US2 — Recadrer (P2)**

1. **Quand** je clique « Recadrer », **alors** je choisis la zone visible au format imposé par l'emplacement (formats par emplacement : SPEC 003.1).

**US3 — Décrire l'image (P1)**

1. Chaque photo de contenu a une description FR et AR (texte alternatif). `[NEEDS CLARIFICATION: point ouvert n° 42 — la maquette n'a ce champ que pour la page d'accueil sur ordinateur, et ne bloque pas la publication]`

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

### SPEC 003.1 — Recadrer une photo

**Spec parente** SPEC 003 (US2) · **Branche** `003.1-recadrage` · **Priorité** P2 · **Dépend de** 003, 004, 010

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Photo de la page d'accueil | BO-Mobile-Recadrage | BO-PC-Page-Recadrage |
| Portrait du bureau | BO-Mobile-Recadrage | BO-PC-Recadrage |
| Photo d'une action ou d'une actualité | BO-Mobile-Action-Recadrage | BO-PC-Action-Recadrage |
| Photo d'une carte de membre (SPEC 021.2) | PhotoMembre | BO-PC-Cartes |

#### User Scenarios & Testing

**US1 — Cadrer l'image comme elle s'affichera (P2)** *Test indépendant* : depuis la page d'accueil, toucher « Recadrer », zoomer, déplacer, appliquer ; le site affiche le nouveau cadrage.

1. **Quand** j'ouvre « Recadrer », **alors** le cadre suit le format de l'emplacement (FR-003).
2. **Quand** je zoome (100 à 300 %) ou déplace l'image (glisser ou flèches), **alors** l'aperçu montre le vrai rendu du site : la section entière et la photo en taille réelle.
3. **Quand** je change la langue (FR, AR) ou l'appareil (ordinateur, téléphone) de l'aperçu, **alors** le rendu suit.
4. **Quand** je clique « Utiliser ce cadrage », **alors** je reviens à la saisie ; rien ne change sur le site avant l'enregistrement ou la publication.
5. **Quand** je ferme sans appliquer un cadrage modifié, **alors** un avertissement propose « Continuer » ou « Abandonner ».
6. Seules les coordonnées sont enregistrées ; l'original est conservé (SPEC-003/FR-004).

#### Edge Cases

- Image trop petite pour le zoom choisi : message « Photo petite : à ce zoom, elle paraîtra floue sur le site ».
- « Recentrer » revient au cadrage centré par défaut.

#### Requirements

- **FR-001** : Le recadrage DOIT être accessible depuis chaque emplacement d'image : page d'accueil, actualité, action, portrait du bureau.
- **FR-002** : Les flèches DOIVENT permettre de recadrer sans geste de glisser (accessibilité).
- **FR-003** : Les formats DOIVENT être : page d'accueil 1,35:1 ; carte d'action et actualité 12:7 ; action à la une 16:9 ; portrait du bureau 1:1 (cercle) ; carte de membre 4:5.
- **FR-004** : Un seul cadrage DOIT être enregistré par photo ; chaque format du site s'en déduit.

#### Contexte technique (pour /speckit.plan)

- Réutilise `PATCH /api/admin/medias/{id}` (`recadrages: { format, x, y, zoom }`).
- Composant Angular partagé `cjd-recadrage` (écran à part sur PC, plein écran sur mobile), avec les sections du site rendues par la bibliothèque `ui`.

### SPEC 004 — Page d'accueil : accroche

**Branche** `004-page-accueil` · **Priorité** P1 · **Dépend de** 001, 003

### Maquettes de référence

Les deux versions ont la même priorité (constitution, principe 2). Sources : `docs/design/sources/<nom>.dc.html`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Édition de l'accroche | BO-Mobile-Page | BO-PC-Page |
| Accroche sur le site (FR / AR) | `Main`, `Mobile-AR` (#top) | `Desktop`, `Desktop-AR` (#top) |

Specs enfants (une par vue) : SPEC 004.1 (Aperçu de la version non publiée), SPEC 004.2 (Page d'accueil), SPEC 004.3 (Recadrer la photo d'accueil).

#### User Scenarios & Testing

**US1 — Modifier l'accroche en FR et AR (P1, administrateur ou éditeur)** *Test indépendant* : changer le titre FR, publier, voir le nouveau titre en haut du site FR.

1. **Quand** je modifie le titre, le mot mis en valeur, le texte d'introduction ou les libellés des boutons et clique « Enregistrer », **alors** la version de travail est sauvegardée et le site ne change pas.
2. **Quand** je clique « Publier », **alors** le site affiche la nouvelle accroche dans la minute.
3. **Quand** je clique « Aperçu », **alors** j'ouvre la page d'accueil avec la version de travail, signalée par un bandeau « Aperçu — non publié ».

**US2 — Mettre un mot en valeur (P1)**

1. **Étant donné** le mot « réussir » saisi comme mot mis en valeur, **alors** il apparaît en or dans le titre du site.
2. **Étant donné** un mot absent du titre, **alors** « Le mot mis en valeur ne se trouve pas dans le titre. Corrigez l'un des deux pour pouvoir publier. » s'affiche et la publication est bloquée.

**US3 — Changer la photo principale (P1)**

1. **Quand** je remplace la photo, **alors** j'utilise le sélecteur de la SPEC 003 et le recadrage de la SPEC 003.1, avec une description FR/AR.

#### Edge Cases

- Texte d'introduction au-delà de 220 caractères : « Le texte d'introduction dépasse 220 caractères. », publication bloquée.
- Version AR incomplète au moment de publier : avertissement listant les champs vides ; la publication reste possible et le site AR masque l'élément concerné `[NEEDS CLARIFICATION: masquer l'élément ou afficher un repère ?]`.
- Les liens des boutons (vers « Nous soutenir » et « Contact ») sont fixes : seuls les libellés se modifient.

#### Requirements

- **FR-001** : Un administrateur ou un éditeur DOIT pouvoir modifier l'accroche (matrice de la SPEC 001.4, point ouvert n° 36).
- **FR-002** : L'accroche DOIT comporter, en FR et AR : titre (≤ 90 caractères), mot mis en valeur, texte d'introduction (≤ 220), libellé du bouton principal (≤ 24), libellé du bouton secondaire (≤ 24) ; plus une photo avec description FR/AR.
- **FR-003** : L'accroche DOIT suivre le cycle Enregistrer / Aperçu / Publier du §3.4.
- **FR-004** : L'écran DOIT afficher l'état « Publié » ou « Non enregistré ». L'état d'un brouillon enregistré mais non publié reste à dessiner.

**Key Entities**

- **Accroche** (singleton) : champs FR/AR ci-dessus, photo, version publiée, version de travail, statut.

#### Success Criteria

- **SC-001** : Un administrateur modifie et publie l'accroche au téléphone comme sur ordinateur en moins de 3 minutes.

#### Contexte technique (pour /speckit.plan)

- Endpoints : `GET /api/public/accroche?lang=`, `GET|PUT /api/admin/accroche`, `POST /api/admin/accroche/publier`, `GET /api/admin/accroche/apercu`.
- L'aperçu passe par le site SSR avec un jeton d'aperçu signé de courte durée (`?apercu=<jeton>`).
- Mise en valeur : le site découpe le titre autour de la première occurrence exacte du mot.

### SPEC 004.1 — Aperçu de la version non publiée

**Spec parente** SPEC 004 (US3, scénario 3) · **Branche** `004.1-apercu-non-publie` · **Priorité** P2 · **Dépend de** 004, 008

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Site avec bandeau « Aperçu — non publié » | Site-Apercu | Site-Apercu-Desktop |

#### User Scenarios & Testing

**US1 — Voir avant de publier (P2)** *Test indépendant* : modifier l'accroche sans publier, toucher « Aperçu » ; le site s'affiche avec la version de travail et le bandeau.

1. **Quand** je touche « Aperçu » dans un écran de contenu, **alors** la page d'accueil s'ouvre avec la version de travail et un bandeau orange « Aperçu — non publié ».
2. **Quand** je touche « Retour », **alors** je reviens à l'écran d'édition ; sur ordinateur, « Publier » est aussi proposé dans le bandeau.

#### Requirements

- **FR-001** : L'aperçu NE DOIT être visible que par un utilisateur connecté et NE DOIT PAS être indexé (`noindex`).
- **FR-002** : Le bandeau DOIT rester visible pendant le défilement.

#### Contexte technique (pour /speckit.plan)

- Réutilise `GET /api/admin/accroche/apercu` ; route SSR `/:lang/apercu` protégée par la session, `Cache-Control: no-store`.

### SPEC 005 — Constat et résultats

**Branche** `005-constat-resultats` · **Priorité** P1 · **Dépend de** 001

### Maquettes de référence

Les deux versions ont la même priorité (constitution, principe 2). Sources : `docs/design/sources/<nom>.dc.html`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Édition du constat | BO-Mobile-Constat | BO-PC-Constat |
| Constat sur le site (FR / AR) | `Main`, `Mobile-AR` (#constat) | `Desktop`, `Desktop-AR` (#constat) |

Specs enfants (une par vue) : SPEC 005.1 (Constat et résultats).

#### User Scenarios & Testing

**US1 — Modifier les chiffres de départ (P1, administrateur ou éditeur)** *Test indépendant* : passer « 14 % » à « 15 % », publier, le grand chiffre du site change.

1. **Quand** je modifie la valeur ou le libellé FR/AR d'un chiffre de départ et publie, **alors** le site affiche le nouveau chiffre en grand.
2. **Étant donné** 2 chiffres de départ, **alors** « Ajouter un chiffre » disparaît.

**US2 — Gérer les premiers résultats (P1)**

1. **Quand** j'ajoute un résultat « 11 admis sur 34 » avec libellés FR/AR, **alors** il apparaît sur le site avec une animation de comptage.
2. **Quand** je fais glisser un résultat (ou utilise les boutons Monter / Descendre au téléphone), **alors** l'ordre du site suit.
3. **Étant donné** un nombre d'admis supérieur au nombre de candidats, **quand** j'enregistre, **alors** une erreur s'affiche sous le champ *(non dessinée)*.

**US3 — Signaler un chiffre à confirmer (P1)**

1. **Quand** je saisis un nombre d'admis entre crochets (ex. `[57]`), **alors** il compte comme « à confirmer » : le backoffice le surligne en orange et le tableau de bord le compte.
2. **Étant donné** un chiffre à confirmer, **alors** « Publier » est désactivé avec la raison « Un chiffre reste à confirmer » ; « Enregistrer » reste possible.

#### Edge Cases

- Résultat sans libellé AR : la publication avertit ; sur le site AR, le résultat est masqué.
- Zéro résultat : la sous-section « Les premiers résultats » est masquée sur le site.
- Valeurs en pourcentage ou en nombre : champ « valeur » libre pour les chiffres de départ (ex. `0 %`), entiers pour les résultats.

#### Requirements

- **FR-001** : Un administrateur ou un éditeur DOIT pouvoir modifier cette section (point ouvert n° 36).
- **FR-002** : La section DOIT comporter : un titre FR/AR, un texte d'explication FR/AR, 0 à 2 chiffres de départ (valeur, libellé FR/AR), 0 à 4 résultats (admis, total, libellé FR/AR, ordre, « à confirmer »).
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

### SPEC 006 — Actions

**Branche** `006-actions` · **Priorité** P1 · **Dépend de** 001, 003

### Maquettes de référence

Les deux versions ont la même priorité (constitution, principe 2). Sources : `docs/design/sources/<nom>.dc.html`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Liste des actions (SPEC 006.1) | BO-Mobile-Actions | BO-PC-Actions |
| Édition d'une action (SPEC 006.3) | BO-Mobile-Action | BO-PC-Action |
| Actions sur le site (FR / AR) | `Main`, `Mobile-AR` (#actions) | `Desktop`, `Desktop-AR` (#actions) |

Specs enfants (une par vue) : SPEC 006.1 (Actions), SPEC 006.2 (Historique d'une action), SPEC 006.3 (Modifier une action), SPEC 006.4 (Recadrer la photo d'une action ou d'une actualité).

#### User Scenarios & Testing

**US1 — Créer une action (P1, éditeur, au téléphone ou sur ordinateur)** *Pourquoi* : c'est le contenu le plus souvent mis à jour, après chaque activité. *Test indépendant* : créer « Journée d'orientation », photo, titre FR/AR, publier ; elle apparaît dans l'onglet 2025-2026 du site.

1. **Quand** je touche « Nouvelle action », **alors** un formulaire s'ouvre avec : photo, date, année scolaire, lieu, titre, description, mention courte, résultats chiffrés, en onglets FR / AR.
2. **Étant donné** un titre FR vide, **alors** le bouton principal est grisé avec la raison « Titre manquant ».
3. **Quand** je publie, **alors** l'action apparaît sur le site dans son année scolaire, à sa place dans l'ordre.

**US2 — Ordonner et mettre en avant (P2)**

1. **Quand** je coche « Mettre en avant », **alors** l'action s'affiche en premier dans son année, en grand format.
2. **Quand** je réordonne les actions d'une année, **alors** le site suit l'ordre.

**US3 — Résultats chiffrés d'une action (P2)**

1. **Quand** j'ajoute un chiffre (valeur + libellé FR/AR), **alors** il s'affiche sur la carte de l'action.
2. **Quand** je saisis une mention courte, **alors** elle s'affiche aussi sur la carte.

**US4 — Suivre les traductions (P1)**

1. **Étant donné** une action dont la description AR est vide, **alors** la liste affiche « AR incomplet » au téléphone et « À compléter » dans la colonne « Version arabe » sur ordinateur.

**US5 — Dépublier ou supprimer (P2)**

1. **Quand** je dépublie, **alors** l'action disparaît du site et redevient brouillon.
2. **Quand** un administrateur supprime une action, **alors** une confirmation est demandée ; un éditeur ne peut que dépublier.

#### Edge Cases

- Année scolaire sans action publiée : son onglet n'apparaît pas sur le site.
- Années scolaires : générées automatiquement (année en cours et précédentes depuis 2024-2025) ; changement d'année au 1er septembre `[NEEDS CLARIFICATION: date de bascule — 1er septembre ou 1er octobre ?]`.
- Deux personnes modifient la même action : la seconde à enregistrer reçoit « Cette action a été modifiée par Salou à 18:40. Recharger ? » (verrou optimiste).

#### Requirements

- **FR-001** : Les éditeurs et administrateurs DOIVENT pouvoir créer, modifier, publier et dépublier une action ; seuls les administrateurs DOIVENT pouvoir la supprimer.
- **FR-002** : Une action DOIT avoir : photo (formats : SPEC 003.1), date, année scolaire, lieu FR/AR, titre FR/AR, description FR/AR, mention courte FR/AR, 0 à 3 chiffres (valeur, libellé FR/AR), « mise en avant », ordre.
- **FR-003** : Pour publier, le titre FR, la description FR et la photo DOIVENT être renseignés. Une version arabe incomplète n'est pas publiée (point ouvert n° 35).
- **FR-004** : Le système DOIT suivre le cycle Enregistrer / Aperçu / Publier et afficher « Modifications non publiées » quand la version de travail diffère.
- **FR-005** : La liste DOIT être groupée par année scolaire (avec compteur), filtrable par statut et par version arabe, et afficher ordre, statut, complétude AR et date de l'action.
- **FR-006** : Le système DOIT détecter les modifications concurrentes (verrou optimiste).

**Key Entities**

- **Action** : champs ci-dessus, statut, versions, `version` (verrou), créée/modifiée par/le.
- **Chiffre d'action** : valeur, libellé FR/AR, ordre.

#### Success Criteria

- **SC-001** : Un éditeur publie une action complète (photo, FR, AR) au téléphone comme sur ordinateur en moins de 5 minutes.
- **SC-002** : Aucune action à la version arabe incomplète n'apparaît sur le site arabe (vérifié par test).

#### Contexte technique (pour /speckit.plan)

- Endpoints : `GET /api/public/actions?lang=&annee=`, `GET|POST /api/admin/actions`, `GET|PUT|DELETE /api/admin/actions/{id}`, `POST /api/admin/actions/{id}/publier`, `POST /api/admin/actions/{id}/depublier`, `PUT /api/admin/actions/ordre`.
- JPA `@Version` pour le verrou optimiste ; réponse 409 avec auteur et date de la version concurrente.
- Écrans : liste avec fiche (SPEC 011.2) puis éditeur avec aperçu sur PC (SPEC 006.3) ; onglets FR / AR et barre d'actions collante sur mobile.

### SPEC 007 — Bureau et partenaires

**Branche** `007-bureau-partenaires` · **Priorité** P1 · **Dépend de** 001, 003

### Maquettes de référence

Les deux versions ont la même priorité (constitution, principe 2). Sources : `docs/design/sources/<nom>.dc.html`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Bureau et partenaires | BO-Mobile-Bureau | BO-PC-Bureau |
| Équipe et partenaires sur le site (FR / AR) | `Main`, `Mobile-AR` (#equipe) | `Desktop`, `Desktop-AR` (#equipe) |

Specs enfants (une par vue) : SPEC 007.1 (Membre du bureau), SPEC 007.2 (Partenaires), SPEC 007.3 (Bureau), SPEC 007.4 (Anciens membres), SPEC 007.5 (Recadrer un portrait), SPEC 007.6 (Textes Devenir partenaire).

#### User Scenarios & Testing

**US1 — Gérer les membres du bureau (P1)** *Test indépendant* : ajouter un membre avec photo et fonction FR/AR ; il apparaît dans « L'équipe » du site.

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

- Endpoints : `GET /api/public/equipe?lang=`, `GET /api/public/partenaires`, `GET /api/public/publics?lang=`, CRUD sous `/api/admin/bureau`, `/api/admin/partenaires`, `/api/admin/publics`, plus `PUT …/ordre`.
- Éviction du cache public à chaque écriture.

### SPEC 008 — Site public (landing page FR / AR)

**Branche** `008-site-public` · **Priorité** P1 · **Dépend de** 002 à 007

### Maquettes de référence

Les deux versions ont la même priorité (constitution, principe 2). Sources : `docs/design/sources/<nom>.dc.html`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Site public en français | Main | Desktop |
| Site public en arabe | Mobile-AR | Desktop-AR |

Specs enfants (une par vue) : SPEC 008.1 (Pages secondaires du site en arabe), SPEC 008.2 (Page « Site en maintenance »), SPEC 008.3 (Action à la une en grand format).

#### User Scenarios & Testing

**US1 — Comprendre le club en 30 secondes (P1, visiteur sur téléphone ou ordinateur)** *Test indépendant* : ouvrir le site sur un téléphone en 4G lente puis sur un ordinateur ; dans les deux cas, l'accroche, la photo et les deux boutons sont visibles en moins de 2,5 s, sans défilement.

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

### SPEC 008.1 — Pages secondaires du site en arabe

**Spec parente** SPEC 008 · **Branche** `008.1-pages-secondaires-ar` · **Priorité** P1 · **Dépend de** 008, 010, 015, 021

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Section Actualités (AR) | Site-Actualites-AR | Site-Actualites-Desktop-AR |
| Page d'une actualité (AR) | Site-Article-AR | Site-Article-Desktop-AR |
| Section Transparence (AR) | Site-Transparence-AR | Site-Transparence-Desktop-AR |
| Vérification d'une carte (AR) | Site-Verification-AR | Site-Verification-Desktop-AR |

#### User Scenarios & Testing

**US1 — Lire tout le site en arabe (P1)** *Test indépendant* : depuis chaque page française, toucher « عربي » ; la même page s'ouvre en arabe, de droite à gauche.

1. **Quand** je touche « عربي » sur une page secondaire, **alors** j'arrive sur la même page en arabe, et non sur l'accueil.
2. **Quand** je touche « FR » sur une page arabe, **alors** je reviens à la même page en français.
3. **Étant donné** la page de vérification en arabe, **alors** le statut s'affiche d'abord en arabe, puis en français.

#### Edge Cases

- Contenu sans traduction AR : élément masqué (point ouvert n° 6).
- Montants : chiffres occidentaux et devise « أوقية » ; noms propres non traduits.

#### Requirements

- **FR-001** : Chaque page publique DOIT exister en FR et en AR, avec un sélecteur de langue qui garde la page courante.
- **FR-002** : Les textes arabes des maquettes DOIVENT être relus par un arabophone avant la mise en ligne `[NEEDS CLARIFICATION: qui relit ?]`.

#### Contexte technique (pour /speckit.plan)

- Routes SSR `/:lang/actualites`, `/:lang/actualites/:slug`, `/:lang/transparence`, `/:lang/verifier/:code` ; `hreflang` réciproques ; `dir="rtl"` sur `<html>` pour `ar`.

### SPEC 008.2 — Page « Site en maintenance »

**Spec parente** SPEC 008 (Edge Cases : API indisponible) · **Branche** `008.2-maintenance` · **Priorité** P2 · **Dépend de** 008, 012

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Site en maintenance (FR + AR sur la même page) | Site-Maintenance | Site-Maintenance-Desktop |

#### User Scenarios & Testing

**US1 — Garder un contact quand le site est indisponible (P2)**

1. **Étant donné** l'API indisponible et aucune page en cache, **quand** un visiteur ouvre le site, **alors** il voit « Le site revient dans quelques minutes » en FR et en AR, avec le bouton WhatsApp du club.

#### Requirements

- **FR-001** : La page DOIT être statique (servie par le reverse proxy, sans API) et répondre `503` avec `Retry-After`.

#### Contexte technique (pour /speckit.plan)

- Fichier `maintenance.html` servi par Caddy (`handle_errors` 502/503/504) ; numéro WhatsApp lu à la construction depuis les paramètres.

### SPEC 008.3 — Action à la une en grand format

**Spec parente** SPEC 008 (US4) et SPEC 006 (US2) · **Branche** `008.3-action-a-la-une` · **Priorité** P2 · **Dépend de** 006, 008

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Section « Nos actions » (FR) | `Main` (#actions) | `Desktop` (#actions) |
| Section « Nos actions » (AR) | `Mobile-AR` (#actions) | `Desktop-AR` (#actions) |

#### User Scenarios & Testing

**US1 — Repérer l'action la plus importante de l'année (P2, visiteur)** *Test indépendant* : mettre une action à la une dans le backoffice ; elle ouvre l'onglet de son année en grand format, en FR et en AR.

1. **Quand** j'ouvre une année scolaire, **alors** l'action à la une est en tête : sur ordinateur, la photo 16:9 et le texte sont côte à côte ; sur téléphone, la photo est au-dessus du texte.
2. **Quand** je passe en arabe, **alors** la photo et le texte échangent leur place.
3. **Étant donné** une année sans action à la une, **alors** toutes ses actions s'affichent en cartes de même taille.

#### Requirements

- **FR-001** : La mise en avant DOIT suivre l'ordre de lecture : elle reste la première dans le code de la page.
- **FR-002** : La photo DOIT utiliser le cadrage choisi dans le backoffice (SPEC 003.1).

#### Contexte technique (pour /speckit.plan)

- `GET /api/public/actions` renvoie `aLaUne` et le cadrage ; grille CSS avec propriétés logiques pour le miroir RTL.

### SPEC 009 — Formulaire de contact et messagerie

**Branche** `009-contact-messagerie` · **Priorité** P1 · **Dépend de** 001, 002, 008

### Maquettes de référence

Les deux versions ont la même priorité (constitution, principe 2). Sources : `docs/design/sources/<nom>.dc.html`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Formulaire de contact (FR / AR) | `Main`, `Mobile-AR` (#contact) | `Desktop`, `Desktop-AR` (#contact) |
| Liste des messages | BO-Mobile-Messages | BO-PC-Messages |
| Détail d'un message | BO-Mobile-Message | `BO-PC-Messages` (panneau de droite) |

Specs enfants (une par vue) : SPEC 009.1 (Messages), SPEC 009.2 (Détail d'un message).

#### User Scenarios & Testing

**US1 — Envoyer un message depuis le site (P1, visiteur)** *Test indépendant* : remplir le formulaire sur `/ar`, envoyer ; le message apparaît dans le backoffice et une copie arrive par e-mail.

1. **Quand** je remplis nom complet, e-mail ou téléphone, profil (« Vous êtes »), message, et envoie, **alors** le bouton passe à « Envoi… » puis l'écran « Merci, votre message est envoyé » s'affiche avec le délai de réponse.
2. **Quand** un champ est vide ou invalide, **alors** l'erreur s'affiche sous le champ concerné, le focus y va, et rien n'est envoyé.
3. **Quand** l'envoi échoue (réseau), **alors** mon texte est conservé et le message « L'envoi a échoué. Réessayez ou écrivez-nous sur WhatsApp » s'affiche.

**US2 — Traiter les messages (P1, éditeur)**

1. **Quand** un message arrive, **alors** il apparaît en tête de liste, marqué « Non lu », et le compteur de l'onglet Messages augmente.
2. **Quand** j'ouvre un message, **alors** je vois : nom, profil, date et heure, langue du site, contact, texte, et les boutons de réponse.
3. **Quand** je touche « Répondre », **alors** WhatsApp s'ouvre si le contact est un téléphone, sinon mon application e-mail, avec une formule d'accueil dans la langue du message.
4. **Quand** je touche « Marquer comme traité », **alors** le message passe en « Traité » ; je peux annuler.
5. **Quand** j'écris une note interne, **alors** elle est enregistrée et visible seulement par l'équipe.

**US3 — Copie par e-mail (P1)**

1. **Quand** un message arrive, **alors** une copie est envoyée à l'adresse définie dans les paramètres, avec un lien vers le message dans le backoffice.

**US4 — Filtrer et exporter (P2)**

1. **Quand** je choisis « Non lus », « À traiter » ou « Traités », **alors** la liste se restreint.
2. **Quand** un administrateur exporte, **alors** il télécharge les messages filtrés en Excel ou en PDF (SPEC 011.2).

#### Edge Cases

- Spam : champ piège invisible + 3 envois maximum par IP et par heure ; au-delà, refus silencieux côté utilisateur, journal côté serveur.
- Contact au format ni e-mail ni téléphone : refusé.
- Message de plus de 2 000 caractères : refusé avec compteur.
- Échec d'envoi de la copie e-mail : le message est quand même enregistré ; nouvel essai automatique 3 fois.
- Suppression : administrateur seulement, sans confirmation, annulable pendant 8 secondes (point ouvert n° 39).

#### Requirements

- **FR-001** : Le formulaire DOIT comporter : nom complet (2 à 80 car.), e-mail ou téléphone, profil parmi *Parent ou élève, Futur bénévole, Donateur, ONG ou bailleur de fonds, Entreprise, Institution publique*, message (10 à 2 000 car.). Tous obligatoires.
- **FR-002** : Le système DOIT enregistrer la langue du site et la date de réception.
- **FR-003** : Le système DOIT envoyer une copie e-mail du message à l'adresse des paramètres (SPEC 002).
- **FR-004** : Les messages DOIVENT avoir les statuts `NOUVEAU`, `LU`, `TRAITE`, et une note interne.
- **FR-005** : Le système DOIT protéger le formulaire contre le spam sans CAPTCHA visible.
- **FR-006** : Le système DOIT proposer un export Excel et PDF aux administrateurs.
- **FR-007** : Le système DOIT supprimer automatiquement les messages traités au bout de `[NEEDS CLARIFICATION: durée de conservation — 12 mois ?]`.
- **FR-008** : Le formulaire DOIT afficher une mention d'information sur l'usage des données.

**Key Entities**

- **Message** : nom, contact, type de contact (`EMAIL`, `TELEPHONE`), profil, texte, langue, statut, note interne, reçu le, traité par/le, copie e-mail envoyée (oui/non, essais).

#### Success Criteria

- **SC-001** : 100 % des messages valides envoyés sont présents dans le backoffice (test E2E).
- **SC-002** : La copie e-mail arrive en moins de 2 minutes dans 95 % des cas.
- **SC-003** : Un éditeur répond à un message sur WhatsApp en 2 gestes depuis la notification e-mail.

#### Contexte technique (pour /speckit.plan)

- Endpoints : `POST /api/public/messages` ; `GET /api/admin/messages?statut=&page=`, `GET|PATCH|DELETE /api/admin/messages/{id}`, `GET /api/admin/messages/export.xlsx` et `.pdf`.
- Envoi e-mail asynchrone (`@Async` + table d'envoi ou Spring Retry), modèles Thymeleaf FR.
- Lien WhatsApp : `https://wa.me/222XXXXXXXX?text=…` encodé.
- Compteur de non-lus : `GET /api/admin/compteurs` partagé avec le tableau de bord (SPEC 011).

### SPEC 010 — Actualités

**Branche** `010-actualites` · **Priorité** P2 · **Dépend de** 001, 003, 008

### Maquettes de référence

Les deux versions ont la même priorité (constitution, principe 2). Sources : `docs/design/sources/<nom>.dc.html`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Édition d'une actualité (SPEC 010.2) | BO-Mobile-Actualite | BO-PC-Actualite |
| Liste des actualités (backoffice) | BO-Mobile-Actualites | BO-PC-Actualites |
| Section « Actualités » du site | Site-Actualites | Site-Actualites-Desktop |
| Page d'une actualité | Site-Article | Site-Article-Desktop |

Specs enfants (une par vue) : SPEC 010.1 (Page introuvable (404)), SPEC 010.2 (Modifier une actualité), SPEC 010.3 (Actualités).

#### User Scenarios & Testing

**US1 — Rédiger et publier une actualité (P1 de la spec, éditeur)** *Test indépendant* : créer « Les cours de vacances ont démarré », publier ; elle apparaît sur le site et a sa propre page partageable.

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

- **FR-001** : Une actualité DOIT avoir : image de couverture (obligatoire pour publier, point ouvert n° 32), date affichée, titre FR/AR (≤ 100), résumé FR/AR (≤ 200), texte FR/AR (texte enrichi limité), statut `BROUILLON` / `PROGRAMME` / `PUBLIE`, auteur.
- **FR-002** : Le site DOIT afficher les 3 dernières actualités publiées dans une section « Actualités » de la page d'accueil, placée après « Nos actions », et une page par actualité : fil d'Ariane, date, titre, résumé, image, texte, boutons de partage (WhatsApp, Facebook, copier le lien) et deux autres actualités.
- **FR-003** : Le système DOIT publier les actualités programmées à la minute près.
- **FR-004** : Le texte enrichi DOIT être stocké dans un format structuré (Markdown restreint) et nettoyé à l'affichage.
- **FR-005** : Chaque page d'actualité DOIT avoir ses balises Open Graph (titre, résumé, image 1200 × 630).

**Key Entities**

- **Actualité** : champs ci-dessus, slug, publiée le, programmée pour.

#### Success Criteria

- **SC-001** : Un éditeur publie une actualité au téléphone comme sur ordinateur en moins de 5 minutes.
- **SC-002** : L'aperçu WhatsApp affiche image et titre pour 100 % des actualités publiées avec image.

#### Contexte technique (pour /speckit.plan)

- Endpoints : `GET /api/public/actualites?lang=&limite=`, `GET /api/public/actualites/{slug}?lang=`, CRUD `/api/admin/actualites`, `POST …/{id}/publier`, `POST …/{id}/programmer`.
- Programmation : `@Scheduled(cron = "0 * * * * *")` qui publie les actualités dues.
- Rendu Markdown côté serveur SSR avec liste blanche (gras, italique, listes, liens `https`).
- Image OG générée en variante 1200 × 630 (SPEC 003).

### SPEC 010.1 — Page introuvable (404)

**Spec parente** SPEC 010 (Edge Cases : actualité dépubliée) · **Branche** `010.1-page-404` · **Priorité** P2 · **Dépend de** 010

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Page 404 | Site-404 | Site-404-Desktop |

#### User Scenarios & Testing

**US1 — Ne pas laisser le visiteur sans issue (P2)**

1. **Quand** j'ouvre une actualité dépubliée ou un lien incomplet, **alors** je vois « Cette page n'existe plus » (FR, avec une ligne en AR) et deux boutons : « Voir les actualités » et « Page d'accueil ».

#### Requirements

- **FR-001** : La page DOIT répondre avec le code HTTP 404 (point ouvert n° 13) et suivre la langue de l'URL demandée.

#### Contexte technique (pour /speckit.plan)

- Route SSR `**` → composant `PageIntrouvable`, statut 404 posé via `RESPONSE` côté serveur.

### SPEC 011 — Tableau de bord et journal d'activité

**Branche** `011-tableau-de-bord` · **Priorité** P2 · **Dépend de** 001 à 010

### Maquettes de référence

Les deux versions ont la même priorité (constitution, principe 2). Sources : `docs/design/sources/<nom>.dc.html`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Tableau de bord | BO-Mobile-Accueil | BO-PC-Accueil |
| Navigation | `BoTabbar`, `BO-Mobile-Plus` | menu latéral de tous les écrans `BO-PC-*` |
| Menu latéral réduit (icônes seules) | — (sans objet : barre d'onglets) | `BoSidebar-Reduit`, `BO-PC-Caisse-Reduit` |

Specs enfants (une par vue) : SPEC 011.1 (Journal d'activité), SPEC 011.2 (Modèle commun des listes sur ordinateur), SPEC 011.3 (Modèle commun de saisie, confirmation et annulation), SPEC 011.4 (Tableau de bord), SPEC 011.5 (Menu et navigation).

#### User Scenarios & Testing

**US1 — Voir ce qui demande mon attention (P1 de la spec)** *Test indépendant* : avec 3 messages nouveaux et 1 traduction manquante, la liste « À faire » contient ces deux tâches, les messages en premier.

1. **Quand** j'ouvre le backoffice, **alors** la liste « À faire » montre, chacun avec un lien direct :
  - les nouveaux messages ;
  - les contenus publiés avec traduction AR incomplète ;
  - les brouillons et modifications non publiées ;
  - les paramètres manquants (repères provisoires) ;
  - les chiffres « à confirmer » ;
  - pour un administrateur : les dépenses à valider et le mois à clôturer (SPEC 013) ;
  - pour un trésorier : les dépenses refusées à corriger, le mois à clôturer, les cotisations en retard et les cartes à générer (SPEC 013, 014, 021). La liste va du plus urgent au moins urgent : l'argent d'abord, puis les messages, puis les contenus.
2. **Étant donné** que je suis Éditeur, **alors** je ne vois pas les éléments réservés à l'administrateur (paramètres).
3. **Étant donné** rien à faire, **alors** un message le dit *(non dessiné)*.

**US2 — Suivre l'activité de l'équipe (P2)**

1. **Quand** j'ouvre le tableau de bord, **alors** je vois les dernières activités (10 au téléphone, 4 sur ordinateur) : « Fatoumata a publié « Soutien aux candidats au baccalauréat » · il y a 2 h ».

**US3 — Raccourcis (P2)**

1. **Quand** je touche « Nouvelle action » ou « Actualité » au téléphone, ou « Dépense » ou « Encaisser une cotisation » sur ordinateur, **alors** le formulaire de création s'ouvre.

**US4 — Naviguer avec le menu latéral sur ordinateur (P1 de la spec)** *Test indépendant* : sur l'écran Caisse, le menu « Finances » est ouvert ; réduire le menu, ouvrir une autre page : il reste réduit.

1. **Quand** j'ouvre une page du backoffice sur ordinateur, **alors** le menu latéral montre « Tableau de bord » puis quatre menus principaux avec une icône chacun : Contenu du site, Échanges, Finances, Réglages ; seul le menu de la page affichée est ouvert.
2. **Quand** je clique sur un autre menu principal, **alors** il s'ouvre et le précédent se ferme (accordéon) ; les sous-menus n'ont pas d'icône.
3. **Étant donné** un menu fermé qui contient des éléments à traiter (messages nouveaux, dépenses à valider), **alors** son titre affiche leur total (ex. « Finances 2 »).
4. **Quand** je clique sur le bouton à côté du logo, **alors** le menu se réduit à une colonne de 72 px avec le logo et les icônes seules ; le nom de chaque menu apparaît au survol et au focus clavier, et les totaux restent visibles en pastille sur l'icône.
5. **Étant donné** le menu réduit, **quand** je survole l'icône d'un menu principal ou l'atteins au clavier, **alors** un panneau flottant s'ouvre à côté avec ses sous-menus ; un clic sur l'icône ouvre sa première page.
6. **Quand** je change de page ou reviens plus tard sur le même navigateur, **alors** le menu garde l'état choisi (réduit ou déplié).
7. **Étant donné** une fenêtre de 1300 px de large ou moins, **alors** le menu est réduit d'office.

#### Requirements

- **FR-001** : Le tableau de bord DOIT calculer la liste « À faire » à partir de l'état réel des données, filtrée selon le rôle.
- **FR-002** : Le tableau de bord PC DOIT afficher en plus : argent disponible et solde de chaque compte, cotisations encaissées sur l'attendu, nombre de membres actifs, nombre d'actions sur le site.
- **FR-003** : Le journal DOIT conserver toutes les activités 24 mois et être consultable par l'administrateur.
- **FR-004** : Les dates relatives DOIVENT être en français : « il y a 2 h », « hier à 18:40 », « lundi », puis date complète au-delà de 7 jours.
- **FR-005** : Le menu latéral desktop DOIT regrouper les écrans en menus principaux repliables (un seul ouvert à la fois), chacun avec une icône, et afficher sur un menu fermé le total des éléments à traiter qu'il contient.
- **FR-006** : Le menu latéral desktop DOIT pouvoir se réduire aux icônes (72 px), avec infobulle, panneau flottant des sous-menus et pastilles ; l'état réduit / déplié DOIT être mémorisé sur l'appareil. La zone de contenu s'élargit d'autant.

#### Success Criteria

- **SC-001** : Le tableau de bord se charge en moins de 1 s sur mobile (une seule requête API agrégée).

#### Contexte technique (pour /speckit.plan)

- Endpoint agrégé `GET /api/admin/tableau-de-bord` (à faire, compteurs, activité, actions récentes, messages récents).
- Écran mobile : barre d'onglets Accueil / Actions / Actualités / Messages / Plus ; pour un trésorier, Accueil / Caisse / Cotisations / Rapports / Plus (maquette `BoTabbar`).
- Écran PC : menu latéral (replié ou déplié) ; état réduit gardé dans `localStorage` (`cjd-bo-menu-reduit`), accordéon et panneau flottant en signals ; boutons `aria-expanded` / `aria-controls`, infobulles accessibles au focus.

### SPEC 011.2 — Modèle commun des listes sur ordinateur

**Spec parente** SPEC 011 (US4) · **Branche** `011.2-modele-listes-pc` · **Priorité** P1 · **Dépend de** 001

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Liste sans fiche ouverte | listes en cartes, défilement vertical (`BO-Mobile-Registre`, `BO-Mobile-Caisse`…) | `BO-PC-Registre`, `BO-PC-Caisse`, `BO-PC-Journal` |
| Liste avec fiche ouverte à droite | la fiche est un écran à part | `BO-PC-Validation`, `BO-PC-Cartes`, `BO-PC-Bureau-Membre` |
| Menu réduit | — | BO-PC-Caisse-Reduit |

#### User Scenarios & Testing

**US1 — Trouver une ligne sans faire défiler la page (P1)** *Test indépendant* : sur un écran de 1366 × 768, ouvrir la caisse (52 opérations) ; la page ne défile pas, le tableau affiche autant de lignes que la hauteur le permet et la pagination mène aux autres.

1. **Quand** j'ouvre une liste, **alors** je vois des onglets rapides avec leur nombre, une recherche, des filtres, le tableau et la pagination, toujours à la même place.
2. **Étant donné** « Lignes : Auto », **alors** le nombre de lignes s'adapte à la hauteur de l'écran ; je peux aussi choisir un nombre fixe.
3. **Quand** je clique sur un titre de colonne, **alors** la liste est triée ; un second clic inverse l'ordre.
4. **Quand** aucun résultat ne correspond, **alors** « Aucun résultat pour ces filtres » s'affiche, avec « Modifiez la recherche ou effacez les filtres pour revoir la liste. » et « Effacer les filtres ».
5. La recherche ignore les accents et les majuscules. Le pied du tableau indique « 1 à 10 sur 52 » et propose « Auto », 10, 25 ou 50 lignes.

**US2 — Consulter et agir dans la fiche (P1)**

1. **Quand** je clique sur une ligne, **alors** sa fiche s'ouvre à droite ; la ligne reste repérée et des flèches mènent à la précédente ou à la suivante.
2. **Quand** je ferme la fiche, **alors** le focus clavier revient sur la ligne.

**US3 — Agir sur plusieurs lignes (P2)**

1. **Quand** je coche des lignes, **alors** une barre remplace les filtres : « {n} lignes sélectionnées », « Sélectionner les {n} » pour tout le résultat, les actions possibles et « Annuler la sélection ».
2. **Quand** aucune ligne cochée n'est concernée par l'action, **alors** un message l'explique et rien ne change.

**US4 — Exporter (P2)**

1. **Quand** je choisis « Excel (.xlsx) » ou « PDF à imprimer », **alors** l'export contient la sélection, ou à défaut les lignes filtrées, et le menu l'annonce avant le clic.

#### Edge Cases

- Liste courte : la carte s'ajuste au nombre de lignes, sans grand vide.
- Fenêtre de moins de 1000 px de large : la fiche passe au-dessus du tableau ; à 1300 px ou moins, le menu latéral se réduit seul.
- Colonnes secondaires masquées quand la place manque ; leur contenu reste dans la fiche.

#### Requirements

- **FR-001** : Toutes les listes du backoffice PC DOIVENT utiliser le même composant de tableau.
- **FR-002** : Aucune page PC du backoffice NE DOIT défiler entre 1180 × 760 et 1920 × 1080 (NFR-08).
- **FR-003** : Le tri, les filtres, la recherche et la page DOIVENT être appliqués par l'API, pas sur les seules lignes affichées.
- **FR-004** : Un écran DOIT avoir un seul bouton principal doré : dans l'en-tête, ou dans la fiche quand elle est ouverte.
- **FR-005** : Tout export DOIT être inscrit au journal (SPEC 011.1).

#### Success Criteria

- **SC-001** : Les 11 listes passent le même jeu de tests (tri, filtre, pagination, sélection, clavier).
- **SC-002** : Une page de liste répond en moins de 500 ms pour 5 000 lignes.

#### Contexte technique (pour /speckit.plan)

- Composant `cjd-liste` dans la bibliothèque `ui` : colonnes, filtres, onglets, actions groupées et fiche en configuration.
- Lignes « Auto » : `ResizeObserver` sur la zone de travail (ligne de 44 px) ; container queries pour la largeur.
- API : `?q=&page=&size=&sort=` + filtres ; compteurs des onglets dans la même réponse ; exports `…/export.xlsx` et `…/export.pdf`.

### SPEC 011.3 — Modèle commun de saisie, confirmation et annulation

**Spec parente** SPEC 011 · **Branche** `011.3-modele-saisie` · **Priorité** P1 · **Dépend de** 001

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Formulaire pleine page | `BO-Mobile-Page`, `BO-Mobile-Parametres` | `BO-PC-Page`, `BO-PC-Parametres`, `BO-PC-Bareme` |
| Saisie dans une fiche | BO-Mobile-Bureau-Membre | `BO-PC-Bureau-Membre`, `BO-PC-Bureau-Partenaire` |

#### User Scenarios & Testing

**US1 — Ne pas perdre une saisie (P1)** *Test indépendant* : modifier un nom dans une fiche, cliquer sur une autre ligne ; un avertissement propose « Continuer » ou « Abandonner ».

1. **Quand** je quitte une saisie modifiée (fermeture, autre ligne, touche Échap), **alors** « Des modifications ne sont pas enregistrées. » s'affiche avec « Continuer » et « Abandonner ».
2. **Quand** je clique « Annuler », **alors** les valeurs enregistrées reviennent, avec « Modifications annulées » dans un formulaire pleine page.
3. **Quand** j'enregistre, **alors** la ligne de la liste est à jour tout de suite.

**US2 — Comprendre pourquoi un bouton est grisé (P1)**

1. **Étant donné** un bouton principal désactivé, **alors** la raison est écrite à côté : « Aucune modification », « Justificatif manquant », « E-mail à corriger »…

**US3 — Se tromper sans conséquence (P1)**

1. **Quand** je fais une action réversible (valider une dépense, supprimer un message, dépublier, passer en « Ancien »), **alors** un message propose « Annuler » pendant 8 secondes.
2. **Quand** je fais une action à fort effet (refuser une dépense, désactiver un compte, supprimer du contenu, révoquer une carte), **alors** une confirmation nomme l'élément et la conséquence ; le motif est obligatoire pour un refus et une révocation.

**US4 — Travailler au clavier (P2)**

1. **Quand** j'appuie sur Échap, **alors** je ferme dans l'ordre : recadrage, éditeur, menu d'export, confirmation, avertissement, étape de la fiche, fiche.
2. **Quand** j'utilise les flèches sur des onglets, **alors** l'onglet change.

#### Edge Cases

- Deux personnes modifient le même élément : verrou optimiste (SPEC-006/FR-006), étendu à toutes les fiches.
- Annulation demandée après 8 secondes : l'action se défait par le parcours normal (ex. « Remettre à traiter »).

#### Requirements

- **FR-001** : Les boutons DOIVENT nommer leur action (« Encaisser 1 000 MRU », « Refuser la dépense »), jamais « OK » ou « Oui ».
- **FR-002** : Un message NE DOIT PAS annoncer un envoi que l'utilisateur fait lui-même (WhatsApp, e-mail) : il dit « Message prêt ».
- **FR-003** : L'annulation d'une action financière DOIT laisser une trace au journal.
- **FR-004** : Les transitions DOIVENT être désactivées avec `prefers-reduced-motion`.

#### Contexte technique (pour /speckit.plan)

- Bibliothèque `ui` : `cjd-fiche`, `cjd-confirmation`, `cjd-annuler` ; garde de route `canDeactivate` pour les saisies non enregistrées.
- Annulation : appel de l'opération inverse de l'API (ex. `POST …/depublier`), jamais un envoi différé.
- Une dépense validée puis annulée dans les 8 secondes repasse `A_VALIDER` ; au-delà, contre-opération (SPEC-013/US5).

### SPEC 012 — Déploiement, sauvegarde et exploitation

**Branche** `012-deploiement-exploitation` · **Priorité** P1 · **Dépend de** — (à mener en parallèle dès la SPEC 001)

### Maquettes de référence

Aucun écran : spec d'infrastructure. Les critères mobile et desktop des autres specs s'y testent (Lighthouse et Playwright dans les deux formats).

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
- **FR-003** : La base, les médias et les boîtes e-mail DOIVENT être sauvegardés chaque nuit, gardés 14 jours, et copiés hors du VPS `[NEEDS CLARIFICATION: destination — stockage objet, Google Drive, second serveur ?]`.
- **FR-004** : L'API DOIT exposer `/actuator/health` (non public) pour la supervision.
- **FR-005** : Un script DOIT créer le premier compte administrateur (`docker compose run api creer-admin <email>`).
- **FR-006** : Les journaux applicatifs DOIVENT être conservés 30 jours, sans données personnelles des messages.

#### Success Criteria

- **SC-001** : Une mise en production prend moins de 10 minutes, sans coupure de plus de 30 s.
- **SC-002** : Note A ou A+ sur securityheaders.com et SSL Labs.

#### Contexte technique (pour /speckit.plan)

- CI : GitHub Actions (build Maven + tests Testcontainers, build Angular + tests, Lighthouse CI, images vers GHCR).
- Images : `eclipse-temurin:25-jre` (API), `node:lts-alpine` (SSR), `caddy:2` (proxy + fichiers du backoffice).
- Le VPS héberge déjà d'autres services `[NEEDS CLARIFICATION: le VPS utilise-t-il déjà un reverse proxy (Traefik, Nginx) ou Kubernetes ? Le site doit-il s'y intégrer plutôt qu'avoir son propre Caddy ?]`.

### SPEC 013 — Caisse : comptes et opérations

**Branche** `013-caisse` · **Priorité** P1 du module Finances · **Dépend de** 001, 002, 003

### Maquettes de référence

Les deux versions ont la même priorité (constitution, principe 2). Sources : `docs/design/sources/<nom>.dc.html`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Caisse | BO-Mobile-Caisse | BO-PC-Caisse |
| Nouvelle opération (SPEC 013.4, 013.5 et 013.7) | BO-Mobile-Operation | `BO-PC-Operation`, `BO-PC-Recette`, `BO-PC-Transfert` |
| Dépense à valider | BO-Mobile-Validation | `BO-PC-Validation` (fiche de la caisse) |

Specs enfants (une par vue) : SPEC 013.1 (Détail d'une opération), SPEC 013.2 (Justificatif), SPEC 013.3 (Contrôle et clôture), SPEC 013.4 (Nouvelle recette), SPEC 013.5 (Nouveau transfert), SPEC 013.6 (Caisse), SPEC 013.7 (Nouvelle dépense), SPEC 013.8 (Valider une dépense).

#### User Scenarios & Testing

**US1 — Voir l'argent du club en un coup d'œil (P1, trésorier)** *Pourquoi* : le bureau doit savoir à tout moment combien il y a, et où. *Test indépendant* : avec trois comptes approvisionnés, l'écran Caisse affiche le solde de chacun et le total.

1. **Quand** j'ouvre « Caisse », **alors** je vois le solde de chaque compte (Espèces, Bankily, Masrvi, banque…), le total, les recettes et dépenses du mois, et le nombre d'opérations à valider.
2. **Étant donné** un compte dont le solde deviendrait négatif, **quand** je saisis une dépense ou un transfert, **alors** l'enregistrement est bloqué avec « Le solde du compte deviendrait négatif. » (point ouvert n° 31).

**US2 — Enregistrer une recette ou une dépense (P1, trésorier, au téléphone ou sur ordinateur)** *Test indépendant* : saisir un don de 10 000 MRU reçu sur Bankily ; le solde Bankily augmente de 10 000.

1. **Quand** je touche « Recette » ou « Dépense », **alors** je saisis : date, montant, compte, catégorie, libellé, tiers (donateur, fournisseur, membre…), et je joins un justificatif (photo du reçu ou capture du transfert).
2. **Étant donné** une **dépense sans justificatif**, **alors** l'enregistrement est bloqué avec « Ajoutez un justificatif pour enregistrer la dépense. » (point ouvert n° 41).
3. **Quand** une recette est un **don**, **alors** je peux indiquer le donateur ou « anonyme », et s'il accepte que son nom figure dans le bilan public.
4. **Quand** une recette est une **subvention**, **alors** je la rattache à une subvention existante (SPEC 015) ou j'en crée une *(choix non dessiné)*.
5. **Quand** une recette est une **cotisation**, **alors** je choisis le membre et les périodes payées (SPEC 014) *(renvoi non dessiné)*.

**US3 — Faire valider les dépenses importantes (P1, validation à deux)** *Pourquoi* : aucune grosse dépense ne dépend d'une seule personne. *Test indépendant* : avec un seuil de 5 000 MRU, une dépense de 8 000 MRU saisie par le trésorier apparaît « À valider » chez l'administrateur ; le trésorier ne peut pas la valider lui-même.

1. **Étant donné** une dépense d'un montant supérieur au seuil de validation, **quand** je l'enregistre, **alors** son statut est « À valider » et les administrateurs reçoivent une notification (tableau de bord + e-mail).
2. **Quand** un administrateur **autre que l'auteur** ouvre la dépense, **alors** il voit le justificatif et peut **Valider** ou **Refuser** avec un motif obligatoire.
3. **Étant donné** que je suis l'auteur, **alors** le bouton Valider n'apparaît pas et l'API refuse (403).
4. **Quand** une dépense est refusée, **alors** le trésorier est notifié et doit la corriger ou l'annuler ; elle reste visible dans l'historique.

**US4 — Transférer entre comptes (P1)**

1. **Quand** je fais un transfert de 20 000 MRU de Bankily vers Espèces (retrait), **alors** Bankily baisse et Espèces monte de 20 000 ; le total ne change pas et le transfert n'apparaît ni en recette ni en dépense.
2. **Quand** le transfert a des frais (ex. 100 MRU de frais de retrait), **alors** ils sont saisis dans le même écran et enregistrés comme dépense « Frais financiers ».

**US5 — Corriger une erreur sans effacer l'historique (P1)**

1. **Étant donné** une opération enregistrée il y a moins de 7 jours, non validée et dans un mois non clôturé, **quand** son auteur la modifie, **alors** la modification est acceptée et tracée (ancienne et nouvelle valeur).
2. **Étant donné** une opération validée, ancienne ou d'un mois clôturé, **quand** je veux la corriger, **alors** je ne peux que l'**annuler** : le système crée une opération inverse liée, avec un motif obligatoire ; l'originale reste visible, barrée.
3. Aucune opération ne peut être supprimée définitivement, par personne.

**US6 — Contrôler la caisse et clôturer le mois (P2)**

1. **Quand** je fais un « contrôle de caisse » sur le compte Espèces en saisissant le montant compté, **alors** le système affiche l'écart avec le solde théorique ; un écart non nul crée une opération « Écart de caisse » à valider par un administrateur.
2. **Quand** un administrateur clôture un mois, **alors** plus aucune opération de ce mois ne peut être modifiée (seulement annulée par une opération du mois en cours).

**US7 — Remettre un reçu (P2)**

1. **Quand** je touche « Reçu » sur un don ou une cotisation, **alors** un reçu PDF numéroté (FR, avec logo, montant en chiffres et en lettres) est généré et je peux le partager sur WhatsApp.

**US8 — Retrouver une opération (P2)**

1. **Quand** je filtre par période, compte, catégorie ou statut, ou que je cherche un libellé ou un tiers, **alors** la liste et son nombre de lignes se mettent à jour.

#### Edge Cases

- Saisie hors ligne (réseau coupé) : le formulaire est conservé sur l'appareil et envoyé au retour du réseau, sans doublon (identifiant généré côté client).
- Deux saisies identiques (même date, montant, compte, tiers) en moins de 10 minutes : avertissement de doublon possible *(non dessiné)*.
- Date future : refusée ; date dans un mois clôturé : refusée.
- Montant nul ou négatif : refusé (le sens vient du type recette/dépense).
- Désactivation d'un compte : possible seulement à solde nul ; il reste dans l'historique.
- Changement du seuil de validation : ne s'applique qu'aux nouvelles opérations.
- Justificatifs : jamais accessibles publiquement, même par URL directe.

#### Requirements

- **FR-001** : Le système DOIT gérer plusieurs **comptes de trésorerie** (nom, type : espèces / mobile money / banque, solde d'ouverture, actif oui/non), créés par un administrateur.
- **FR-002** : Le système DOIT enregistrer des **opérations** de type recette, dépense ou transfert, avec : date, montant (MRU), compte(s), catégorie, libellé, tiers, justificatif(s), auteur, statut.
- **FR-003** : Le solde d'un compte DOIT être calculé : solde d'ouverture + recettes − dépenses ± transferts, opérations annulées comprises avec leur contre-opération.
- **FR-004** : Les catégories DOIVENT être paramétrables par un administrateur, avec ce jeu initial :
  - recettes : Cotisations, Dons, Subventions, Autres recettes ;
  - dépenses : Cours et fournitures, Transport, Restauration, Communication, Frais financiers, Fonctionnement, Autres dépenses.
- **FR-005** : Une dépense DOIT avoir un justificatif (image ou PDF, 10 Mo max) `[NEEDS CLARIFICATION: point ouvert n° 41 — accepter un motif d'absence ?]`.
- **FR-006** : Toute dépense d'un montant strictement supérieur au **seuil de validation** (paramètre, défaut `[NEEDS CLARIFICATION: 5 000 MRU ?]`) et tout écart de caisse DOIVENT être validés par un administrateur différent de l'auteur.
- **FR-007** : Le système NE DOIT PAS permettre de supprimer une opération ; la correction se fait par modification limitée (US5.1) ou par annulation avec contre-opération.
- **FR-008** : Toute création, modification, validation, refus et annulation DOIT être inscrite au journal (SPEC 011) avec les valeurs avant/après.
- **FR-009** : Le système DOIT permettre la clôture mensuelle par un administrateur et le contrôle de caisse sur les comptes Espèces.
- **FR-010** : Le système DOIT générer des reçus PDF numérotés en continu par exercice (`CJD-2026-0001`) pour les dons et cotisations.
- **FR-011** : Seuls les rôles **Trésorier** et **Administrateur** DOIVENT accéder aux finances ; un Éditeur reçoit 403.
- **FR-012** : Les justificatifs DOIVENT être stockés hors de l'espace public des médias et servis uniquement à un utilisateur autorisé.

**Key Entities**

- **Compte de trésorerie** : nom, type, solde d'ouverture, date d'ouverture, actif.
- **Catégorie** : nom, sens (recette/dépense), active, ordre.
- **Opération** : type, date, montant, compte (ou comptes source/destination pour un transfert), catégorie, libellé, tiers, don anonyme / nom publiable, subvention liée, membre et périodes liés, statut (`ENREGISTREE`, `A_VALIDER`, `VALIDEE`, `REFUSEE`, `ANNULEE`), opération d'annulation liée, auteur, validateur, dates.
- **Justificatif** : fichier privé, type, taille, opération.
- **Clôture** : mois, clôturé par, le ; **Contrôle de caisse** : compte, date, montant compté, écart.
- **Reçu** : numéro, opération, généré le.

#### Success Criteria

- **SC-001** : Le trésorier enregistre une dépense avec photo du reçu au téléphone comme sur ordinateur en moins de 1 minute.
- **SC-002** : Pour tout compte, solde affiché = solde d'ouverture + somme des opérations (test automatisé sur un jeu de 1 000 opérations aléatoires, annulations et transferts compris).
- **SC-003** : 0 opération supprimée ou modifiée sans trace (vérifié par test sur le journal).
- **SC-004** : 100 % des dépenses au-dessus du seuil sont validées par une personne différente de l'auteur.

#### Points ouverts

- `[NEEDS CLARIFICATION: validation a posteriori (la dépense est déjà payée, le président contrôle) ou a priori (demande avant de payer) ? — hypothèse : a posteriori, la dépense compte dans le solde dès sa saisie]`
- `[NEEDS CLARIFICATION: dons en nature (fournitures, repas) à enregistrer avec une valeur estimée ? — hypothèse : hors V1]`
- `[NEEDS CLARIFICATION: le reçu doit-il aussi exister en arabe ?]`

#### Contexte technique (pour /speckit.plan)

- Module API `caisse` ; voir ADR-0007 (montants, immutabilité, soldes calculés) et ADR-0003 (stockage privé des justificatifs).
- Montants : `BigDecimal` / `NUMERIC(14,2)`, devise unique MRU, jamais de `double`.
- Endpoints : `GET|POST /api/admin/caisse/comptes`, `GET /api/admin/caisse/soldes`, `GET|POST /api/admin/caisse/operations`, `PATCH /api/admin/caisse/operations/{id}`, `POST …/{id}/valider`, `POST …/{id}/refuser`, `POST …/{id}/annuler`, `POST /api/admin/caisse/transferts`, `POST /api/admin/caisse/controles`, `POST /api/admin/caisse/clotures/{aaaa-mm}`, `GET /api/admin/caisse/justificatifs/{id}`, `GET …/operations/{id}/recu.pdf`.
- Autorisations : `hasAnyRole('TRESORIER','ADMIN')` ; validation : `hasRole('ADMIN')` + contrôle `validateur ≠ auteur` dans le domaine.
- Saisie hors ligne : identifiant `UUID` généré par le client (`Idempotency-Key`), file d'attente dans IndexedDB côté backoffice.
- PDF : modèle Thymeleaf → OpenHTMLtoPDF (police Readex Pro embarquée).

### SPEC 014 — Membres et cotisations

**Branche** `014-membres-cotisations` · **Priorité** P1 du module Finances · **Dépend de** 001, 013

### Maquettes de référence

Les deux versions ont la même priorité (constitution, principe 2). Sources : `docs/design/sources/<nom>.dc.html`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Cotisations et registre | BO-Mobile-Cotisations | BO-PC-Cotisations |
| Encaisser une cotisation (bouton « Encaisser ») | BO-Mobile-Encaissement | BO-PC-Encaissement |

Specs enfants (une par vue) : SPEC 014.1 (Registre des membres), SPEC 014.2 (Barème des cotisations), SPEC 014.3 (Relancer les retards), SPEC 014.4 (Fiche d'un membre), SPEC 014.5 (Cotisations), SPEC 014.6 (Encaisser une cotisation).

#### User Scenarios & Testing

**US1 — Tenir le registre des membres (P1, trésorier)** *Test indépendant* : ajouter un membre avec son téléphone ; il apparaît « En retard » s'il n'a pas payé la période en cours.

1. **Quand** j'ajoute un membre (nom, téléphone, e-mail facultatif, date d'adhésion, catégorie), **alors** il apparaît dans le registre avec son statut de cotisation.
2. **Quand** un membre quitte le club, **alors** je le passe « Ancien » : il ne doit plus de cotisation mais son historique reste.
3. **Quand** un membre est exempté (ex. cas social décidé par le bureau), **alors** je mets « Exempté·e de cotisation » sur « Oui », avec un motif *(champ du motif non dessiné)* ; il n'est jamais compté en retard.

**US2 — Encaisser une cotisation (P1)**

1. **Quand** j'encaisse une cotisation pour un membre, **alors** je choisis les périodes couvertes (ex. octobre et novembre 2026), le montant est proposé selon le barème, et une recette « Cotisations » est créée dans la caisse (SPEC 013) sur le compte choisi.
2. **Quand** le montant versé est inférieur au barème, **alors** la période est marquée « Partielle » avec le reste dû.
3. **Quand** l'encaissement est enregistré, **alors** je peux générer le reçu et l'envoyer au membre sur WhatsApp.
4. **Quand** j'ouvre « Encaisser », **alors** je choisis le membre (les membres en retard sont proposés), les mois couverts (les mois dus sont présélectionnés, un mois à venir peut être payé d'avance), le montant reçu, le compte et la date ; un récapitulatif affiche le dû et le montant, puis l'écran confirme la recette créée dans la caisse et le numéro du reçu.
5. **Quand** le montant saisi dépasse le dû des mois choisis, **alors** l'encaissement est bloqué avec un message qui invite à ajouter un mois ou corriger le montant.

**US3 — Savoir qui est à jour (P1)**

1. **Quand** j'ouvre « Cotisations », **alors** je vois : nombre de membres à jour, en retard, exemptés ; montant encaissé et montant attendu de l'exercice ; la liste filtrable par statut.
2. **Quand** je touche « Relancer » sur un membre en retard, **alors** WhatsApp s'ouvre avec un message prérempli poli (FR ou AR selon la préférence du membre) indiquant les périodes dues.

**US4 — Définir le barème (P1, administrateur)**

1. **Quand** je définis le barème d'un exercice (périodicité, montant par catégorie de membre), **alors** les montants attendus sont recalculés pour cet exercice uniquement.

#### Edge Cases

- Membre arrivé en cours d'exercice : ne doit que les périodes à partir de son adhésion.
- Changement de barème en cours d'exercice : les périodes déjà payées gardent leur montant.
- Annulation de la recette dans la caisse : les périodes liées redeviennent dues.
- Doublon de membre (même téléphone) : avertissement à la création.
- Un membre du bureau (SPEC 007) peut être lié à sa fiche membre, sans obligation.

#### Requirements

- **FR-001** : Le système DOIT gérer un registre des membres : nom, téléphone, e-mail, langue préférée (FR/AR), date d'adhésion, catégorie (ex. étudiant, membre actif, sympathisant), statut (`ACTIF`, `ANCIEN`), exemption et motif.
- **FR-002** : Le système DOIT gérer un barème par exercice : périodicité `[NEEDS CLARIFICATION: mensuelle ou annuelle ?]` et montant par catégorie `[NEEDS CLARIFICATION: montants]`.
- **FR-003** : Le système DOIT calculer pour chaque membre et chaque période : dû, payé, reste, statut (`A_JOUR`, `PARTIEL`, `EN_RETARD`, `EXEMPTE`).
- **FR-004** : Tout encaissement de cotisation DOIT créer l'opération de caisse correspondante ; il n'existe pas de cotisation payée sans opération.
- **FR-005** : Les coordonnées des membres DOIVENT être visibles seulement par les trésoriers et administrateurs, et exportables par un administrateur.
- **FR-006** : Le système DOIT proposer la relance WhatsApp et le reçu PDF.

**Key Entities**

- **Membre**, **Catégorie de membre**, **Barème** (exercice, périodicité, montant par catégorie), **Échéance** (membre, période, dû, payé), **Paiement de cotisation** (opération de caisse ↔ échéances).

#### Success Criteria

- **SC-001** : Le trésorier sait en moins de 10 secondes combien de membres sont en retard.
- **SC-002** : Somme des cotisations du registre = somme des opérations de catégorie « Cotisations » de la caisse, pour tout exercice (test automatisé).

#### Contexte technique (pour /speckit.plan)

- Module API `membres` ; il s'abonne à l'événement `OperationAnnulee` de `caisse` pour rouvrir les échéances.
- Échéances générées à la demande (pas de tâche planifiée) : pour un exercice, `périodes × membres actifs non exemptés`.
- Endpoints : CRUD `/api/admin/membres`, `GET /api/admin/cotisations?exercice=&statut=`, `POST /api/admin/cotisations/encaissements`, `GET|PUT /api/admin/cotisations/baremes/{exercice}`.

### SPEC 015 — Rapports financiers, subventions et transparence

**Branche** `015-rapports-transparence` · **Priorité** P2 du module Finances · **Dépend de** 013, 014, 008

### Maquettes de référence

Les deux versions ont la même priorité (constitution, principe 2). Sources : `docs/design/sources/<nom>.dc.html`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Rapports financiers | BO-Mobile-Rapports | BO-PC-Rapports |
| Transparence sur le site | Site-Transparence | Site-Transparence-Desktop |

Specs enfants (une par vue) : SPEC 015.1 (Fiche d'une subvention), SPEC 015.2 (Publier la transparence), SPEC 015.3 (Rapports : catégories, subventions, soldes), SPEC 015.4 (Rapports : synthèse), SPEC 015.5 (Nouvelle subvention).

#### User Scenarios & Testing

**US1 — Préparer le bilan de l'assemblée générale (P1 de la spec, trésorier)** *Test indépendant* : pour l'exercice 2025-2026, générer le bilan PDF et l'export Excel ; les totaux correspondent à la caisse.

1. **Quand** j'ouvre « Rapports » et choisis un exercice, **alors** je vois :
  - les soldes de début et de fin par compte ;
  - les recettes et les dépenses par catégorie ;
  - le résultat (recettes − dépenses) ;
  - l'évolution mois par mois.
2. **Quand** je touche « Exporter », **alors** je télécharge :
  - le bilan en PDF, prêt à imprimer pour l'AG, avec les lignes de signature du trésorier et du président ;
  - le journal des opérations en Excel, avec la référence de chaque justificatif.
3. Seules les opérations **validées ou non soumises à validation** entrent dans les rapports ; les opérations « À valider » sont signalées à part.

**US2 — Suivre une subvention (P1 de la spec)** *Pourquoi* : les bailleurs demandent ce qui a été fait de leur argent.

1. **Quand** je crée une subvention (bailleur, objet, montant accordé, dates), **alors** je peux y rattacher les recettes reçues et les dépenses financées.
2. **Quand** j'ouvre la subvention, **alors** je vois :
  - le montant accordé et le montant reçu ;
  - le montant dépensé et ce qu'il reste ;
  - la liste des dépenses avec leurs justificatifs.
3. **Quand** j'exporte le rapport de subvention, **alors** j'obtiens un PDF et un Excel avec les justificatifs numérotés, prêts à envoyer au bailleur.
4. **Étant donné** des dépenses rattachées supérieures au montant reçu, **alors** un avertissement s'affiche.

**US3 — Publier la transparence financière sur le site (P2, administrateur)** *Pourquoi* : montrer aux donateurs et bailleurs que l'argent sert aux élèves.

1. **Quand** un administrateur publie le bilan d'un exercice, **alors** une section « Transparence » apparaît sur le site FR/AR avec :
  - le total des ressources, réparti entre dons, cotisations et subventions ;
  - le total des dépenses par grande catégorie ;
  - une phrase de résultat ;
  - la liste des bailleurs et des donateurs qui ont accepté d'être cités.
2. Le site **ne montre jamais** : montant individuel d'un don, nom d'un donateur non consentant, coordonnées, justificatifs, soldes de comptes.
3. **Quand** des opérations de l'exercice sont modifiées après publication, **alors** le site garde l'instantané publié ; le backoffice signale que le bilan publié n'est plus à jour *(signal non dessiné)*.

#### Edge Cases

- Exercice en cours : publication impossible, « Seul un exercice clôturé peut être publié. » (point ouvert n° 40).
- Exercice sans opération : rapport vide, publication impossible.
- Catégories renommées : les rapports utilisent le nom en vigueur à la génération, le bilan publié garde ses libellés.
- Libellés publics : chaque catégorie a un libellé public FR/AR (ex. « Cours et fournitures » → « Soutien scolaire »).

#### Requirements

- **FR-001** : Le système DOIT fournir un tableau de bord financier : soldes, recettes et dépenses du mois et de l'exercice, répartition par catégorie, courbe sur 12 mois, opérations à valider, cotisations en retard.
- **FR-002** : Le système DOIT produire le bilan d'exercice (PDF + Excel), le journal des opérations (Excel) et le rapport de subvention (PDF + Excel).
- **FR-003** : L'exercice DOIT être `[NEEDS CLARIFICATION: l'année scolaire (1er sept. – 31 août) ou l'année civile ?]` — hypothèse : année scolaire, alignée sur les actions.
- **FR-004** : Le système DOIT gérer les **subventions** : bailleur (lien facultatif vers un partenaire, SPEC 007), objet FR/AR, montant accordé, période, statut, recettes et dépenses rattachées.
- **FR-005** : La publication de la transparence DOIT être un instantané figé, déclenché par un administrateur, bilingue, sans aucune donnée personnelle non consentie.
- **FR-006** : Tout export DOIT être inscrit au journal (qui, quoi, quand).

**Key Entities**

- **Exercice** : libellé, début, fin, statut (ouvert, clôturé).
- **Subvention** : bailleur, objet, montant accordé, dates, statut ; liens vers opérations.
- **Bilan publié** : exercice, données agrégées (JSON figé FR/AR), publié par, le.

#### Success Criteria

- **SC-001** : Le bilan de l'AG est produit en moins de 5 minutes, sans tableur à côté.
- **SC-002** : Totaux du bilan = totaux de la caisse sur la période (test automatisé).
- **SC-003** : Le HTML public de la section Transparence ne contient aucun nom de donateur non consentant (test automatisé).

#### Contexte technique (pour /speckit.plan)

- Module API `rapports` (lecture seule sur `caisse` et `membres` via leurs `api/`), requêtes d'agrégation SQL.
- Excel : Apache POI (`XSSFWorkbook`) ; PDF : Thymeleaf + OpenHTMLtoPDF, en français pour la V1.
- Transparence : `GET /api/public/transparence?lang=` lit la table `bilan_publie` (jamais les opérations).
- Site : nouvelle section `transparence` dans la page d'accueil (SPEC 008), affichée seulement si un bilan est publié.

### SPEC 021 — Cartes de membre vérifiables

**Branche** `021-cartes-membre` · **Priorité** P2 du module Finances · **Dépend de** 001, 003, 014, 008

### Maquettes de référence

Les deux versions ont la même priorité (constitution, principe 2). Sources : `docs/design/sources/<nom>.dc.html`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Carte d'un membre (aperçu, envoi, révocation) | BO-Mobile-Carte | `BO-PC-Cartes` (panneau de droite) |
| Liste des cartes et impression par lot | BO-Mobile-Cartes | BO-PC-Cartes |
| Carte imprimée et image (recto, verso) | Carte-Membre | Carte-Membre |
| Page publique de vérification | Site-Verification | Site-Verification-Desktop |

La carte a un format unique (85,6 × 54 mm, format carte bancaire) : la même maquette `Carte-Membre` sert au PDF et à l'image.

Specs enfants (une par vue) : SPEC 021.1 (Carte d'un membre), SPEC 021.2 (Photo de la carte), SPEC 021.3 (Cartes de membre).

#### User Scenarios & Testing

**US1 — Générer la carte d'un membre à jour (P1 de la spec, trésorier)** *Test indépendant* : pour un membre à jour de sa cotisation 2026-2027, générer la carte ; le PDF contient le recto et le verso, et le QR code ouvre une page « Carte valide ».

1. **Quand** j'ouvre la fiche d'un membre à jour (ou exempté) pour l'exercice en cours, **alors** je vois l'aperçu de sa carte et le bouton « Générer la carte ». J'y accède par « Cartes de membre » (menu Finances) ou depuis le registre des cotisations.
2. **Quand** je génère la carte, **alors** elle reçoit un numéro de membre permanent (`CJD-0042`), un code de vérification unique (`K7QF-3M9P-X2TA`), une date de fin de validité (fin de l'exercice, 31 août), et je peux la télécharger en PDF ou en image.
3. **Quand** le membre est en retard ou partiel, **alors** « Générer la carte » est absent ; la fiche dit « Carte bloquée : la cotisation n'est pas à jour. Encaissez-la pour pouvoir générer la carte. » et propose « Encaisser la cotisation » (SPEC 014).
4. **Quand** le membre n'a pas de photo, **alors** la carte affiche ses initiales ; je peux ajouter une photo (recadrage 4:5) en cliquant sur la carte (SPEC 021.2).

**US2 — Remettre la carte (P1 de la spec)**

1. **Quand** je touche « Envoyer sur WhatsApp » au téléphone, **alors** le partage du téléphone s'ouvre avec l'image de la carte (recto et verso) et un message prérempli dans la langue du membre.
2. **Quand** je clique « Envoyer sur WhatsApp » sur ordinateur, **alors** l'image est téléchargée et WhatsApp Web s'ouvre sur la conversation du membre avec le message prérempli.
3. **Quand** je sélectionne plusieurs membres et choisis « Planche A4 », **alors** un PDF A4 de 10 cartes par page est produit (rectos, puis versos dans l'ordre miroir pour l'impression recto-verso), avec traits de coupe.

**US3 — Vérifier une carte (P1 de la spec, toute personne)** *Test indépendant* : scanner le QR d'une carte valide, d'une carte expirée et d'une carte révoquée avec l'appareil photo d'un téléphone ; chaque cas affiche le bon statut.

1. **Quand** je scanne le QR code d'une carte valide, **alors** la page de vérification du site affiche « Carte valide », la photo, le nom tel qu'il figure sur la carte, le numéro de membre, la catégorie et « valable jusqu'au 31 août 2027 ».
2. **Quand** la carte est expirée, révoquée ou remplacée, **alors** la page affiche clairement « Carte expirée », « Carte révoquée » ou « Carte remplacée par une carte plus récente », sans photo.
3. **Quand** je n'ai pas de QR lisible, **alors** je saisis le code imprimé au verso sur la page `/verifier` et j'obtiens le même résultat.
4. **Quand** le code n'existe pas, **alors** la page affiche « Carte introuvable » et invite à contacter le club.

**US4 — Révoquer ou remplacer une carte (P1, administrateur)**

1. **Quand** je révoque une carte avec un motif (« Carte perdue ou volée », « Membre exclu ou démissionnaire », « Erreur sur la carte »), **alors** le prochain scan affiche « Carte révoquée ».
2. **Quand** je réémets la carte d'un membre (carte perdue), **alors** une nouvelle carte avec un nouveau code est créée et l'ancienne passe « Remplacée ».
3. **Quand** un membre passe « Ancien » (SPEC 014), **alors** sa carte active est révoquée automatiquement avec le motif « Membre exclu ou démissionnaire » *(non dessiné)*.

#### Edge Cases

- Nouvel exercice : les cartes de l'exercice précédent expirent le 31 août à 23:59 (heure de Nouakchott) ; une nouvelle carte se génère après la première cotisation de l'exercice.
- Membre qui tombe en retard après la génération : la carte reste valide jusqu'à sa fin de validité `[NEEDS CLARIFICATION: invalider la carte en cas de retard ? — hypothèse : non, le trésorier voit une alerte « carte active, cotisation en retard »]`.
- Recette de cotisation annulée dans la caisse (SPEC 013) : même traitement que le retard (alerte, pas de révocation automatique).
- Nom long : deux lignes au maximum, puis réduction de la taille du texte ; jamais coupé au milieu d'un mot.
- Photo absente : initiales sur fond bleu ; la page de vérification n'affiche alors pas de photo.
- Code saisi en minuscules, avec ou sans tirets, avec `O` au lieu de `0` : accepté (alphabet Crockford).
- Essais répétés de codes : limités à 20 vérifications par minute et par adresse IP ; au-delà, message « Réessayez dans une minute ».
- Une seule carte active par membre et par exercice.

#### Requirements

- **FR-001** : Le système DOIT attribuer à chaque membre un **numéro de membre** permanent `CJD-NNNN`, jamais réutilisé.
- **FR-002** : Le système DOIT permettre de générer une carte seulement pour un membre `ACTIF` dont la cotisation de l'exercice en cours est `A_JOUR` ou `EXEMPTE` (SPEC 014).
- **FR-003** : Une carte DOIT contenir : logo et nom du club en français et en arabe, « Carte de membre / بطاقة عضو », photo ou initiales, nom, catégorie, numéro de membre, exercice, date de fin de validité, QR code, code de vérification lisible ; au verso : texte d'attestation FR/AR, mode de vérification, numéro de récépissé, contact du club.
- **FR-004** : Le QR code DOIT contenir uniquement l'URL de vérification `https://[DOMAINE]/v/<code>` ; aucune donnée personnelle n'est encodée dans le QR.
- **FR-005** : Le code de vérification DOIT être aléatoire, non devinable (60 bits, 12 caractères Crockford base 32, affiché `XXXX-XXXX-XXXX`) et unique.
- **FR-006** : La page publique de vérification DOIT afficher le statut en temps réel (`VALIDE`, `EXPIREE`, `REVOQUEE`, `REMPLACEE`, `INTROUVABLE`) et, seulement pour une carte valide : photo, nom tel qu'imprimé, numéro, catégorie, date de fin de validité. Elle n'affiche jamais téléphone, e-mail ni montants. Elle est en FR et en AR et n'est pas indexée (`noindex`).
- **FR-007** : Le système DOIT produire la carte en **PDF** (une carte, recto et verso, 85,6 × 54 mm avec fond perdu de 2 mm), en **planche A4** de 10 cartes, et en **image PNG** (recto au-dessus du verso) pour WhatsApp.
- **FR-008** : Un administrateur DOIT pouvoir révoquer une carte (motif obligatoire) ; un trésorier ou un administrateur DOIT pouvoir réémettre une carte.
- **FR-009** : Chaque génération, réémission, révocation et impression par lot DOIT être inscrite au journal d'activité (SPEC 011). Les vérifications publiques sont comptées par carte (nombre et date de la dernière), sans enregistrer l'adresse IP.
- **FR-010** : La photo du membre DOIT être stockée dans l'espace privé des médias (SPEC 003) et n'être servie publiquement que via la page de vérification d'une carte valide.

**Key Entities**

- **Carte de membre** : membre, exercice, code, émise le, valable jusqu'au, statut, motif et date de révocation, carte qui la remplace, nombre de vérifications, dernière vérification.
- **Membre** (SPEC 014) : ajout du numéro de membre et de la photo (facultative).

#### Success Criteria

- **SC-001** : Le trésorier génère et envoie la carte d'un membre à jour en moins d'une minute, au téléphone comme sur ordinateur.
- **SC-002** : Le QR code imprimé (au moins 18 mm de côté) est lu du premier coup par l'appareil photo natif d'au moins 3 téléphones Android et iOS d'entrée de gamme.
- **SC-003** : La page de vérification s'affiche en moins de 2 secondes sur une connexion 3G.
- **SC-004** : Une carte révoquée affiche « Carte révoquée » dès le scan suivant la révocation.

#### Contexte technique (pour /speckit.plan)

- Module API `cartes` (dépend de `membres`, `medias`, `parametres`, `commun`) ; le module `publique` l'appelle pour la vérification. Voir ADR-0008.
- QR : ZXing (`com.google.zxing:core`) en SVG, correction d'erreur niveau M, zone de silence de 4 modules.
- PDF et PNG : gabarit Thymeleaf + OpenHTMLtoPDF (déjà utilisé par la SPEC 015) avec l'extension RTL pour l'arabe ; PNG via le rendu Java2D d'OpenHTMLtoPDF. Polices Readex Pro et Bricolage Grotesque embarquées.
- Code : `SecureRandom`, 60 bits, Crockford base 32 ; index unique sur le code ; normalisation à la saisie (majuscules, sans tirets, `O`→`0`, `I`/`L`→`1`).
- Endpoints : `POST /api/admin/membres/{id}/cartes`, `GET /api/admin/cartes?exercice=&statut=`, `GET /api/admin/cartes/{id}/carte.pdf`, `GET …/{id}/carte.png`, `POST /api/admin/cartes/planche.pdf` (liste d'identifiants), `POST …/{id}/revoquer`, `POST …/{id}/reemettre`, `GET /api/public/cartes/{code}`.
- Site : routes SSR `/v/:code` (redirige vers `/fr/verifier/:code` ou `/ar/verifier/:code` selon `Accept-Language`) et `/:lang/verifier` (saisie du code) ; en-têtes `X-Robots-Tag: noindex` et `Cache-Control: no-store`.
- Limitation : Bucket4j, 20 requêtes / minute / IP sur `/api/public/cartes/**`.
- Événement `MembreDevenuAncien` (module `membres`) → révocation automatique.

## 6. Points ouverts consolidés

À trancher avant ou pendant `/speckit.clarify` :

| # | Spec | Question | Hypothèse retenue en attendant |
|---|---|---|---|
| 1 | Socle | Nom de domaine du site | [DOMAINE] |
| 2 | Socle | Délivrabilité de l'e-mail auto-hébergé (port 25, PTR) | Stalwart + relais Brevo de secours (ADR-0004) |
| 3 | 001 | Lien magique ouvert sur un autre appareil que celui de la demande | Accepté |
| 4 | 002 | Nom exact du bénéficiaire Bankily / Masrvi | [À CONFIRMER] |
| 5 | 002 | Autres moyens de don (Sedad, RIB) | Non en V1 |
| 6 | 004 | Affichage d'un champ AR vide sur le site arabe | Élément masqué |
| 7 | 006 | Date de bascule de l'année scolaire | 1er septembre |
| 8 | 007 | Graphie arabe des noms des membres | Non, nom saisi une fois |
| 9 | 008 | « Qui sommes-nous » modifiable dans le backoffice | Oui, bloc « À propos » ajouté à la SPEC 004 |
| 10 | 008 | Mesure d'audience | Aucune en V1 |
| 11 | 009 | Durée de conservation des messages traités | 12 mois |
| 12 | 009 | Délai de réponse annoncé après envoi | [DÉLAI À CONFIRMER] |
| 13 | 010 | Réponse d'une actualité dépubliée | 404 |
| 14 | 012 | Canal d'alerte en cas de panne | E-mail |
| 15 | 012 | Destination de la copie hors VPS des sauvegardes | À définir |
| 16 | 012 | Intégration au reverse proxy existant du VPS | Caddy dédié |
| 17 | 013 | Seuil de validation des dépenses | 5 000 MRU |
| 18 | 013 | Validation a priori ou a posteriori | A posteriori |
| 19 | 013 | Dons en nature | Hors V1 |
| 20 | 013 | Reçu en arabe | Français seulement en V1 |
| 21 | 014 | Périodicité et montants des cotisations | `[À CONFIRMER]` par le bureau |
| 22 | 015 | Exercice : année scolaire ou civile | Année scolaire |
| 23 | 021 | Carte invalidée si la cotisation n'est plus à jour après la génération | Non : alerte au trésorier, la carte reste valide jusqu'au 31 août |
| 24 | 021 | Carte dans Google Wallet / Apple Wallet | Hors V1 : PDF, planche A4 et image WhatsApp |
| 25 | 021 | Contact du club imprimé au verso | [TÉLÉPHONE DU CLUB] |
| 26 | 001.4 | Rôles personnalisables plus tard | Non : trois rôles fixes en V1 |
| 27 | 007.1 / 014.1 | `/api/admin/membres` sert au bureau et au registre | Renommer celui du bureau en `/api/admin/bureau` |
| 28 | 008.1 | Qui relit les textes arabes du site | [À DÉSIGNER] |
| 29 | 013.3 | Bloquer la clôture tant qu'une opération du mois est « À valider » | Non : avertissement seulement |
| 30 | 015.1 | Écran de sélection pour « Rattacher » des opérations à une subvention | Liste filtrable avec cases à cocher, dessinée sur PC, à dessiner au téléphone |
| 31 | 013.5, 013.7 | Dépense qui rendrait un compte négatif : bloquer ou demander confirmation | Bloquer, comme dans la maquette |
| 32 | 010.2 | Photo obligatoire pour publier une actualité | Oui |
| 33 | 021.2 | Changer la photo oblige-t-il à réémettre la carte | Non : même code, carte à retélécharger |
| 34 | 005, 006 | Limites des maquettes : 4 résultats dans le constat, 3 chiffres par action | Retenues |
| 35 | 006, 006.3 | Publier une action dont l'arabe est incomplet (l'ordinateur ne publie pas l'arabe, le téléphone le publie sans description) | Autorisé : l'action est masquée sur le site arabe |
| 36 | 004.2, 005.1 | Accroche et constat : modifiables par l'éditeur ou par l'administrateur seul | Les deux, comme dans la matrice des rôles de la maquette |
| 37 | 007.1 | Garder le lien entre un membre du bureau et sa fiche du registre | Oui, présent sur les deux maquettes |
| 38 | 007.4 | Enregistrer les années de mandat des anciens membres | Oui, ajouté sur la maquette PC ; saisie à ajouter au téléphone |
| 39 | 009.2 | Supprimer un message : confirmation, ou annulation pendant 8 secondes (maquette) | Annulation pendant 8 secondes |
| 40 | 015.2 | Publier un exercice en cours avec des chiffres provisoires, ou seulement un exercice clôturé (maquette) | Exercice clôturé seulement |
| 41 | 013, 013.7 | Accepter une dépense sans justificatif, avec un motif | Non : justificatif toujours obligatoire, comme dans la maquette |
| 42 | 003, 006.3, 010.2 | Description de l'image pour les lecteurs d'écran : absente des éditeurs d'action et d'actualité, et de la page d'accueil au téléphone | À ajouter aux maquettes |
| 43 | 021.1 | Motifs de révocation d'une carte : différents au téléphone et sur ordinateur | Ceux de l'ordinateur |
| 44 | Toutes les vues | Écarts entre téléphone et ordinateur, listés dans « Différences » de chaque spec de vue | L'ordinateur sert de référence, sauf mention contraire |

## 7. Traçabilité maquettes → specs

Chaque spec, enfant compris, a ses écrans mobile et desktop (détail dans sa section « Maquettes de référence »).

| Spec | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| 001 | BO-Mobile-Connexion | BO-PC-Connexion |
| 001.1 | BO-Mobile-MotDePasse | BO-PC-MotDePasse |
| 001.2 | `BO-Mobile-Compte` (depuis « Plus ») | `BO-PC-Compte` (menu Réglages) |
| 001.3 | `BO-Mobile-Utilisateurs` (onglet Comptes) | BO-PC-Utilisateurs |
| 001.4 | `BO-Mobile-Utilisateurs` (onglet Rôles et permissions) | BO-PC-Utilisateurs-Roles |
| 001.5 | BO-Mobile-Connexion | BO-PC-Connexion |
| 002 | BO-Mobile-Parametres | BO-PC-Parametres |
| 002.1 | BO-Mobile-Parametres | BO-PC-Parametres |
| 003 | Sélecteur dans `BO-Mobile-Action`, `BO-Mobile-Actualite`, `BO-Mobile-Page` | Sélecteur dans `BO-PC-Action`, `BO-PC-Actualite`, `BO-PC-Page` |
| 003.1 | `BO-Mobile-Recadrage`, `BO-Mobile-Action-Recadrage`, `PhotoMembre` | `BO-PC-Recadrage`, `BO-PC-Page-Recadrage`, `BO-PC-Action-Recadrage` |
| 004 | `BO-Mobile-Page`, `Main` / `Mobile-AR` | `BO-PC-Page`, `Desktop` / `Desktop-AR` |
| 004.1 | Site-Apercu | Site-Apercu-Desktop |
| 004.2 | BO-Mobile-Page | BO-PC-Page |
| 004.3 | BO-Mobile-Recadrage | BO-PC-Page-Recadrage |
| 005 | `BO-Mobile-Constat`, `Main` / `Mobile-AR` | `BO-PC-Constat`, `Desktop` / `Desktop-AR` |
| 005.1 | BO-Mobile-Constat | BO-PC-Constat |
| 006 | `BO-Mobile-Actions`, `BO-Mobile-Action`, `Main` / `Mobile-AR` | `BO-PC-Actions`, `BO-PC-Action`, `Desktop` / `Desktop-AR` |
| 006.1 | BO-Mobile-Actions | BO-PC-Actions |
| 006.2 | BO-Mobile-Action-Historique | BO-PC-Action-Historique |
| 006.3 | BO-Mobile-Action | BO-PC-Action |
| 006.4 | `BO-Mobile-Action-Recadrage`, `BO-Mobile-Recadrage` (actualité) | BO-PC-Action-Recadrage |
| 007 | `BO-Mobile-Bureau`, `Main` / `Mobile-AR` | `BO-PC-Bureau`, `Desktop` / `Desktop-AR` |
| 007.1 | BO-Mobile-Bureau-Membre | `BO-PC-Bureau-Membre` (fiche à droite de la liste) |
| 007.2 | `BO-Mobile-Bureau` (onglet Partenaires), `BO-Mobile-Bureau-Partenaire` | BO-PC-Bureau-Partenaire |
| 007.3 | `BO-Mobile-Bureau` (onglet Bureau) | BO-PC-Bureau |
| 007.4 | BO-Mobile-Anciens | `BO-PC-Anciens` (onglet « Anciens ») |
| 007.5 | `BO-Mobile-Recadrage` (à adapter au portrait) | BO-PC-Recadrage |
| 007.6 | `BO-Mobile-Bureau` (onglet Partenaires, feuille d'édition) | `BO-PC-Bureau` (section Textes) |
| 008 | `Main`, `Mobile-AR` | `Desktop`, `Desktop-AR` |
| 008.1 | `Site-Actualites-AR`; `Site-Article-AR`; `Site-Transparence-AR`; `Site-Verification-AR` | `Site-Actualites-Desktop-AR`; `Site-Article-Desktop-AR`; `Site-Transparence-Desktop-AR`; `Site-Verification-Desktop-AR` |
| 008.2 | Site-Maintenance | Site-Maintenance-Desktop |
| 008.3 | `Main` (#actions); `Mobile-AR` (#actions) | `Desktop` (#actions); `Desktop-AR` (#actions) |
| 009 | `BO-Mobile-Messages`, `BO-Mobile-Message`, contact dans `Main` | `BO-PC-Messages`, contact dans `Desktop` |
| 009.1 | BO-Mobile-Messages | `BO-PC-Messages` (liste) |
| 009.2 | BO-Mobile-Message | fiche de `BO-PC-Messages` |
| 010 | `BO-Mobile-Actualites`, `BO-Mobile-Actualite`, `Site-Actualites`, `Site-Article` | `BO-PC-Actualites`, `BO-PC-Actualite`, `Site-Actualites-Desktop`, `Site-Article-Desktop` |
| 010.1 | Site-404 | Site-404-Desktop |
| 010.2 | BO-Mobile-Actualite | BO-PC-Actualite |
| 010.3 | BO-Mobile-Actualites | BO-PC-Actualites |
| 011 | `BO-Mobile-Accueil`, `BO-Mobile-Plus`, `BoTabbar` | `BO-PC-Accueil`, `BoSidebar`, `BoSidebar-Reduit`, `BO-PC-Caisse-Reduit` |
| 011.1 | BO-Mobile-Journal | BO-PC-Journal |
| 011.2 | listes en cartes, défilement vertical (`BO-Mobile-Registre`, `BO-Mobile-Caisse`…); la fiche est un écran à part; — | `BO-PC-Registre`, `BO-PC-Caisse`, `BO-PC-Journal`; `BO-PC-Validation`, `BO-PC-Cartes`, `BO-PC-Bureau-Membre`; `BO-PC-Caisse-Reduit` |
| 011.3 | `BO-Mobile-Page`, `BO-Mobile-Parametres`; `BO-Mobile-Bureau-Membre` | `BO-PC-Page`, `BO-PC-Parametres`, `BO-PC-Bareme`; `BO-PC-Bureau-Membre`, `BO-PC-Bureau-Partenaire` |
| 011.4 | BO-Mobile-Accueil | BO-PC-Accueil |
| 011.5 | `BoTabbar`, `BO-Mobile-Plus` | `BoSidebar`, `BoSidebar-Reduit`, `BO-PC-Caisse-Reduit` |
| 012 | — | — |
| 013 | `BO-Mobile-Caisse`, `BO-Mobile-Operation`, `BO-Mobile-Validation` | `BO-PC-Caisse`, `BO-PC-Operation`, `BO-PC-Recette`, `BO-PC-Transfert`, `BO-PC-Validation` |
| 013.1 | BO-Mobile-Operation-Detail | fiche de `BO-PC-Caisse`, `BO-PC-Operation-Detail` |
| 013.2 | `BO-Mobile-Justificatif` (plein écran) | `BO-PC-Justificatif` (dans la fiche) |
| 013.3 | BO-Mobile-Cloture | BO-PC-Cloture |
| 013.4 | `BO-Mobile-Operation` (type Recette) | BO-PC-Recette |
| 013.5 | `BO-Mobile-Operation` (type Transfert) | BO-PC-Transfert |
| 013.6 | BO-Mobile-Caisse | BO-PC-Caisse |
| 013.7 | `BO-Mobile-Operation` (type Dépense) | BO-PC-Operation |
| 013.8 | BO-Mobile-Validation | `BO-PC-Validation` (onglet « À valider », fiche ouverte) |
| 014 | `BO-Mobile-Cotisations`, `BO-Mobile-Encaissement` | `BO-PC-Cotisations`, `BO-PC-Encaissement` |
| 014.1 | BO-Mobile-Registre | BO-PC-Registre |
| 014.2 | BO-Mobile-Bareme | BO-PC-Bareme |
| 014.3 | `BO-Mobile-Relance` (un membre) | `BO-PC-Relance` (plusieurs membres) |
| 014.4 | BO-Mobile-Membre | fiche de `BO-PC-Registre` et de `BO-PC-Cotisations` |
| 014.5 | BO-Mobile-Cotisations | BO-PC-Cotisations |
| 014.6 | BO-Mobile-Encaissement | BO-PC-Encaissement |
| 015 | `BO-Mobile-Rapports`, `Site-Transparence` | `BO-PC-Rapports`, `Site-Transparence-Desktop` |
| 015.1 | BO-Mobile-Subvention | BO-PC-Subvention |
| 015.2 | BO-Mobile-Transparence | BO-PC-Transparence |
| 015.3 | sections de `BO-Mobile-Rapports` | `BO-PC-Rapports-Categories` (trois onglets) |
| 015.4 | BO-Mobile-Rapports | BO-PC-Rapports |
| 015.5 | BO-Mobile-Subvention-Form | BO-PC-Subvention-Form |
| 021 | `BO-Mobile-Cartes`, `BO-Mobile-Carte`, `Carte-Membre`, `Site-Verification` | `BO-PC-Cartes`, `Carte-Membre`, `Site-Verification-Desktop` |
| 021.1 | BO-Mobile-Carte | fiche de `BO-PC-Cartes` |
| 021.2 | `PhotoMembre`, ouvert depuis `BO-Mobile-Carte` | recadrage ouvert depuis la fiche de `BO-PC-Cartes` |
| 021.3 | BO-Mobile-Cartes | `BO-PC-Cartes` (liste) |
