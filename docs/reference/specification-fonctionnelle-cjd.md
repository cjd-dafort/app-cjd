
# Spécification fonctionnelle — Site et backoffice du C.J.D.

2026-10-09 · Fodiye Camara

Version 1.5 : 16 specs et 31 specs enfants prêtes pour GitHub Spec Kit, mobile et desktop à égalité, couvrant le site public bilingue FR/AR, le backoffice du bureau et le module Finances (caisse, cotisations, rapports, cartes de membre vérifiables). La spécification technique fait foi pour les choix techniques.

## Mode d'emploi

Chaque SPEC de ce document devient une spec GitHub Spec Kit ; la version Markdown du dépôt (`docs/reference/specification-fonctionnelle-cjd.md`) porte les marqueurs de découpage, et `docs/specs-input/` contient déjà les entrées prêtes.

| Partie | Commande Spec Kit | Fichier produit |
|---|---|---|
| Constitution | `/speckit.constitution` | `.specify/memory/constitution.md` |
| Chaque SPEC, sans son « Contexte technique » | `/speckit.specify` puis `/speckit.clarify` | `specs/NNN-…/spec.md` |
| Socle technique + « Contexte technique » de la SPEC | `/speckit.plan` | `plan.md`, `data-model.md`, `contracts/` |
| — | `/speckit.tasks`, `/speckit.analyze`, `/speckit.implement` | `tasks.md`, puis le code |

Conventions :

- **Exigences** : `FR-xxx` (fonctionnelle), `SC-xxx` (critère de succès mesurable), numérotées par spec ; on cite `SPEC-006/FR-004`.
- **Priorités** : P1 indispensable, P2 importante, P3 confort.
- **Scénarios** : Étant donné / Quand / Alors.
- **`[NEEDS CLARIFICATION: …]`** : point à trancher par le bureau, repris dans les points ouverts.
- **Langues** : FR = français, AR = arabe (de droite à gauche).

**Maquettes de référence** : chaque spec liste ses écrans en version mobile (390 px) et desktop (1440 px) ; les deux ont la même priorité et sont acceptées ensemble.

**Specs enfants** : un écran ajouté à une spec existante devient une spec enfant `NNN.N` (ex. SPEC 007.1), placée juste après sa spec parente. Elle garde le format Spec Kit, cite les user stories et exigences de la parente qu'elle détaille, et passe dans `/speckit.specify` juste après sa parente. Sa branche est `NNN.N-slug`.

```
uvx --from git+https://github.com/github/spec-kit.git specify init cjd-site --ai claude
```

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

## 2. Constitution du projet

Ces principes s'imposent à toutes les specs, plans et tâches (à coller dans `/speckit.constitution`).

1. **Bilingue à égalité.** Chaque texte visible du site existe en FR et en AR. L'AR s'affiche de droite à gauche (`dir="rtl"`, mise en page miroir), avec une police adaptée (Readex Pro). Aucune chaîne n'est codée en dur dans l'interface publique : tout vient des contenus ou des fichiers de traduction.
2. **Mobile et desktop à égalité.** Chaque écran du site et du backoffice a une maquette mobile (390 px) et une maquette desktop (1440 px), livrées, testées et acceptées ensemble ; la mise en page bascule à 1024 px. Toute fonction est réalisable au téléphone comme sur ordinateur. Zones tactiles d'au moins 44 × 44 px sur mobile ; clavier, souris et glisser-déposer pris en charge sur desktop. Sur ordinateur, une page du backoffice tient dans l’écran sans défilement ; au téléphone, le défilement vertical est normal.
3. **Sobre en données.** Les visiteurs sont souvent sur réseau mobile lent. La page d'accueil pèse moins de 1 Mo au premier chargement, images comprises, et s'affiche sans JavaScript (rendu serveur).
4. **Accessible.** Niveau WCAG 2.2 AA : contrastes, libellés de champs, navigation au clavier, focus visible, `prefers-reduced-motion` respecté pour toutes les animations.
5. **Rien d'inventé.** Une donnée manquante s'affiche comme repère provisoire visible (`[À CONFIRMER]`), jamais comme une valeur plausible. Le backoffice signale chaque repère restant.
6. **Le bureau garde la main.** Un contenu publié ne change sur le site que lorsqu'un membre clique sur « Publier ». Toute modification est tracée (qui, quoi, quand).
7. **Sécurité par défaut.** Pas d'inscription publique au backoffice, comptes créés par invitation. Mots de passe hachés (Argon2id ou bcrypt), sessions en cookie `HttpOnly; Secure; SameSite=Lax`, protection CSRF, limitation de débit sur la connexion et le formulaire public. Les données personnelles des messages sont minimisées.
8. **Simple à exploiter.** Un seul VPS, `docker compose up -d` suffit à tout démarrer. Sauvegarde quotidienne automatique de la base et des médias.
9. **Testé avant d'être livré.** Chaque scénario d'acceptation devient un test automatisé (back : JUnit + Testcontainers ; front : tests de composants + un test E2E Playwright par parcours P1, exécuté en format mobile et en format desktop).
10. **Fidèle aux maquettes.** Palette (bleu nuit `#0A2A5E`, bleu `#1654A6`, or `#F5B400`, fond `#F4F2EC`), typographies (Bricolage Grotesque pour les titres, Readex Pro pour le texte), composants et libellés suivent l'artifact de maquettes, dans ses versions mobile et desktop.

## 3. Socle technique commun

Résumé : la **spécification technique** fait foi pour les choix techniques (versions, ADR, déploiement) ; c'est elle qu'on fournit à `/speckit.plan`.

### 3.1 Pile

| Couche | Choix |
|---|---|
| API | Java 25, Spring Boot 4.1 (Web, Security, Data JPA, Validation, Mail), Spring Modulith, Flyway |
| Base de données | PostgreSQL 18 |
| Site public | Angular 22 avec rendu serveur (SSR) et hydratation (ADR-0005) |
| Backoffice | Angular, application séparée (SPA) : barre d'onglets sur mobile, menu latéral et colonnes sur desktop ; installable sur le téléphone |
| Organisation du code | Un dépôt : `api/` (Maven) et `web/` (applications `site` et `admin`, bibliothèque `ui`) |
| Hébergement | VPS personnel, Docker Compose en V1 puis Kubernetes + ArgoCD en V2 (ADR-0006) |
| Reverse proxy | Caddy (HTTPS Let's Encrypt automatique) |
| E-mail | Stalwart auto-hébergé, relais sortant de secours (ADR-0004) |

### 3.2 Services Docker Compose

| Service | Rôle | Exposé |
|---|---|---|
| `proxy` | Caddy : HTTPS, routage `/` → `site`, `/admin` → backoffice, `/api` → `api`, `/media` → fichiers | 80, 443 |
| `site` | Serveur Node du rendu SSR Angular | interne |
| `api` | Spring Boot | interne |
| `db` | PostgreSQL, volume `pgdata` | interne |
| `mail` | Stalwart : e-mails de l'application, boîtes du domaine | 25, 465, 993 |
| `backup` | `pg_dump` quotidien + archives `media` et `mail_data`, rotation 14 jours | — |

Domaine : `[NEEDS CLARIFICATION: nom de domaine du site]`.

### 3.3 Conventions de l'API

- REST JSON. Préfixes : `/api/public/**` (lecture seule, sans authentification, cache 60 s) et `/api/admin/**` (authentifié).
- Erreurs au format RFC 9457 (`application/problem+json`) avec libellés FR.
- Dates en ISO 8601, fuseau `Africa/Nouakchott` (UTC+0).
- Pagination `?page=&size=` sur les listes.
- Documentation OpenAPI générée (springdoc), servie seulement hors production.

### 3.4 Modèle transverse

**Champs bilingues.** Chaque texte traduisible est stocké en paire `xxx_fr` / `xxx_ar`. L'API publique renvoie la langue demandée (`lang=fr|ar`).

**Publication.** Les contenus éditoriaux (page d'accueil, constat, actions, actualités) ont :

- une **version de travail** (modifiable, enregistrée par « Enregistrer ») ;
- une **version publiée** (lue par le site, remplacée par « Publier ») ;
- un statut : `BROUILLON`, `PROGRAMME` (actualités seulement), `PUBLIE`, `PUBLIE_MODIFIE`.

Le bureau et les partenaires sont publiés **immédiatement** (pas de brouillon). Les opérations de caisse suivent leurs propres règles (SPEC 013, ADR-0007).

**Complétude de la traduction.** L'API calcule `completude_ar = champs AR remplis / champs FR remplis` ; elle alimente les pastilles « Complet », « 3 / 4 champs », « AR incomplet ».

**Journal d'activité.** Table `journal` écrite par l'API à chaque création, modification, publication, suppression, connexion et export.

### 3.5 Exigences non fonctionnelles communes

| ID | Exigence |
|---|---|
| NFR-01 | LCP < 2,5 s sur la page d'accueil, profils Lighthouse « mobile 4G lente » et « desktop » |
| NFR-02 | Page d'accueil < 1 Mo au premier chargement |
| NFR-03 | Lighthouse Accessibilité ≥ 95 sur le site et le backoffice |
| NFR-04 | Chrome Android, Safari iOS, Samsung Internet, Firefox et Chrome desktop (deux dernières versions) |
| NFR-05 | Restauration complète depuis la sauvegarde en moins de 30 minutes, procédure testée |
| NFR-06 | Aucun secret dans le dépôt : configuration par `.env` non versionné |
| NFR-07 | Chaque écran est conforme à ses deux maquettes (mobile et desktop) ; aucun défilement horizontal entre 360 et 1920 px de large |
| NFR-08 | Aucune page du backoffice PC ne défile entre 1180 × 760 et 1920 × 1080 ; les listes se parcourent par pagination (SPEC 011.2) |

## 4. Découpage et ordre de réalisation

Le MVP mis en ligne = SPEC 001 à 009 + 012, avec leurs specs enfants P1 et les deux specs transverses 011.2 et 011.3, à livrer juste après la 001 ; 010 et 011 suivent. Le module Finances (013 → 014 → 015, puis 021 dès que la 014 est livrée) peut démarrer dès que 001 à 003 sont livrées : il sert au bureau même avant la mise en ligne du site.

| Spec | Titre | Priorité | Dépend de | Écrans (mobile + desktop) |
|---|---|---|---|---|
| 001 | Authentification et utilisateurs | P1 | — | BO Connexion (utilisateurs : SPEC 001.3) |
| 001.1 | Mot de passe oublié | P1 | 001 | Mot de passe oublié (3 étapes : demande, lien envoyé, nouveau mot de passe) |
| 001.2 | Mon compte | P2 | 001 | Mon compte (identité, mot de passe, sessions) |
| 001.3 | Utilisateurs et rôles | P1 | 001 | Utilisateurs et rôles (onglets Comptes, Rôles et permissions) |
| 002 | Paramètres du site | P1 | 001 | BO Paramètres |
| 003 | Gestion des médias | P1 | 001 | Transverse : photos, logos |
| 003.1 | Recadrer une photo | P2 | 003, 004, 010 | Recadrage avec rendu du site : page d'accueil, bureau, action, actualité, carte de membre |
| 004 | Page d'accueil — accroche | P1 | 001, 003 | BO Page d'accueil |
| 004.1 | Aperçu de la version non publiée | P2 | 004, 008 | Site avec bandeau « Aperçu — non publié » |
| 005 | Constat et résultats | P1 | 001 | BO Constat et résultats |
| 006 | Actions | P1 | 001, 003 | BO Actions |
| 006.1 | Liste des actions | P1 | 006 | Liste des actions par année scolaire |
| 006.2 | Historique et suppression d'une action | P2 | 006, 011 | Historique des versions ; Confirmation de suppression |
| 006.3 | Modifier une action avec aperçu en direct | P1 | 006, 003.1, 011.3 | Éditeur d’une action ; Fiche d’une action |
| 007 | Bureau et partenaires | P1 | 001, 003 | BO Bureau et partenaires |
| 007.1 | Ajouter ou modifier un membre du bureau | P1 | 007 | Formulaire membre du bureau (avec aperçu sur PC) ; Anciens membres |
| 007.2 | Ajouter ou modifier un partenaire | P1 | 007 | Formulaire partenaire ; Textes « Devenir partenaire » |
| 008 | Site public | P1 | 002 à 007 | Mobile FR/AR, Desktop FR/AR |
| 008.1 | Pages secondaires du site en arabe | P1 | 008, 010, 015, 021 | Section Actualités (AR) ; Page d'une actualité (AR) ; Section Transparence (AR) ; Vérification d'une carte (AR) |
| 008.2 | Page « Site en maintenance » | P2 | 008, 012 | Site en maintenance (FR + AR sur la même page) |
| 008.3 | Action à la une en grand format | P2 | 006, 008 | Section « Nos actions » (FR et AR) |
| 009 | Formulaire de contact et messagerie | P1 | 001, 002, 008 | Contact (site), BO Messages, Détail d'un message |
| 010 | Actualités | P2 | 001, 003, 008 | BO Actualités, section Actualités et page d'une actualité (site) |
| 010.1 | Page introuvable (404) | P2 | 010 | Page 404 |
| 010.2 | Modifier une actualité avec aperçu en direct | P2 | 010, 003.1, 011.3 | Éditeur d’une actualité ; Liste et fiche |
| 011 | Tableau de bord, navigation et journal d'activité | P2 | 001 à 010 | BO Accueil, Tableau de bord, menu latéral (déplié et réduit) |
| 011.1 | Journal d'activité | P2 | 011 | Journal d'activité |
| 011.2 | Modèle commun des listes sur ordinateur | P1 | 001 | Liste sans fiche ; Liste avec fiche à droite ; Menu réduit |
| 011.3 | Modèle commun de saisie, confirmation et annulation | P1 | 001 | Formulaire pleine page ; Saisie dans une fiche |
| 012 | Déploiement, sauvegarde et exploitation | P1 | — (en parallèle) | — |
| 013 | Caisse : comptes et opérations | P1 (Finances) | 001, 002, 003 | BO Caisse, Nouvelle dépense, recette ou transfert, Validation |
| 013.1 | Détail d'une opération et annulation | P1 | 013 | Détail d'une opération, avec annulation |
| 013.2 | Visionneuse de justificatif | P1 | 013 | Justificatif en plein écran |
| 013.3 | Contrôle de caisse et clôture du mois | P2 | 013 | Contrôle des espèces puis clôture du mois |
| 013.4 | Nouvelle recette et nouveau transfert | P1 | 013 | Nouvelle recette ; Nouveau transfert ; Nouvelle dépense |
| 014 | Membres et cotisations | P1 (Finances) | 001, 013 | BO Cotisations, Encaisser une cotisation |
| 014.1 | Registre des membres et fiche | P1 | 014 | Registre (liste, recherche, filtres) ; Fiche d'un membre |
| 014.2 | Barème des cotisations | P1 | 014 | Barème par exercice |
| 014.3 | Relance WhatsApp | P2 | 014.1 | Relance d'un membre (message FR / AR) |
| 014.4 | Encaisser et relancer depuis la fiche | P1 | 014, 014.1, 014.3, 011.2 | Encaisser dans la fiche ; Relancer dans la fiche ; Formulaires complets |
| 015 | Rapports, subventions et transparence | P2 (Finances) | 013, 014, 008 | BO Rapports, section Transparence du site |
| 015.1 | Créer et suivre une subvention | P1 | 015, 007 | Nouvelle subvention ; Fiche d'une subvention |
| 015.2 | Publier la transparence | P2 | 015, 008.1 | Publier ou republier le bilan |
| 015.3 | Vues détaillées des rapports | P2 | 015, 011.2 | Synthèse ; Catégories, Subventions, Soldes par compte |
| 021 | Cartes de membre vérifiables | P2 (Finances) | 001, 003, 014, 008 | BO Cartes, Carte d'un membre, carte recto-verso, page de vérification (site) |
| 021.1 | Révoquer ou réémettre une carte | P1 | 021 | Révoquer (motif obligatoire) ; Réémettre |
| 021.2 | Photo de la carte de membre | P2 | 021, 003.1 | Ajouter ou modifier la photo |

## SPEC 001 — Authentification et gestion des utilisateurs

**Branche** `001-auth-utilisateurs` · **Priorité** P1 · **Dépend de** —

### Maquettes de référence

Les deux versions ont la même priorité (constitution, principe 2). Sources : `docs/design/sources/<nom>.dc.html`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Connexion | `BO-Mobile-Connexion` | `BO-PC-Connexion` |
| Utilisateurs et rôles | `BO-Mobile-Parametres` (section Utilisateurs) | `BO-PC-Parametres` (section Utilisateurs) |

Specs enfants (écrans détaillés à part) : SPEC 001.1 (Mot de passe oublié), SPEC 001.2 (Mon compte), SPEC 001.3 (Utilisateurs et rôles, page à part : `BO-Mobile-Utilisateurs`, `BO-PC-Utilisateurs`).

### User Scenarios & Testing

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

### Edge Cases

- Plusieurs liens demandés à la suite : seul le dernier est valable.
- Lien ouvert sur un autre appareil que celui qui l'a demandé : accepté (demande sur PC, ouverture au téléphone).
- Session inactive depuis 30 jours : expirée.
- E-mail saisi avec majuscules ou espaces : normalisé avant comparaison.

### Requirements

- **FR-001** : Le système DOIT permettre la connexion par lien magique à usage unique, valable 15 minutes.
- **FR-002** : Le système DOIT permettre la connexion par e-mail + mot de passe pour les comptes qui en ont défini un.
- **FR-003** : Le système NE DOIT PAS révéler si une adresse correspond à un compte.
- **FR-004** : Le système DOIT limiter les tentatives : 5 échecs / 15 min par adresse et par IP ; 3 demandes de lien / 15 min par adresse.
- **FR-005** : Le système DOIT gérer trois rôles : **Administrateur** (tout, y compris la validation des dépenses), **Éditeur** (actions, actualités, bureau, partenaires, messages) et **Trésorier** (finances et cartes de membre : SPEC 013 à 021). Un compte a un seul rôle.
- **FR-006** : Seul un administrateur DOIT pouvoir inviter, modifier le rôle, désactiver ou réactiver un compte.
- **FR-007** : Le système DOIT garantir qu'il reste au moins un administrateur actif.
- **FR-008** : La liste des utilisateurs DOIT afficher : nom, e-mail, rôle, méthode de connexion (lien / mot de passe), dernière activité.
- **FR-009** : Les sessions DOIVENT expirer après 30 jours d'inactivité et être révocables.
- **FR-010** : Chaque connexion, invitation, changement de rôle et désactivation DOIT être inscrit au journal d'activité.

**Key Entities**

- **Utilisateur** : nom, e-mail (unique), rôle, statut (`INVITE`, `ACTIF`, `DESACTIVE`), hash du mot de passe (facultatif), dernière activité.
- **Jeton de connexion** : hash du jeton, utilisateur, type (`CONNEXION`, `INVITATION`, `REINITIALISATION`), expiration, utilisé le.
- **Session** : utilisateur, créée le, dernière activité, appareil.

### Success Criteria

- **SC-001** : Un membre se connecte au téléphone comme sur ordinateur en moins de 1 minute, ouverture de l'e-mail comprise.
- **SC-002** : 100 % des routes `/api/admin/**` refusent une requête sans session valide (test automatisé).
- **SC-003** : Un Éditeur ne peut atteindre aucune fonction réservée à l'administrateur, ni par l'interface ni par l'API.

### Points ouverts

- `[NEEDS CLARIFICATION: le lien magique ouvre-t-il la session dans le navigateur où il est cliqué, même s'il diffère de celui de la demande ? — hypothèse : oui]`

### Contexte technique (pour /speckit.plan)

- Spring Security avec sessions serveur (Spring Session JDBC), cookie `SESSION` `HttpOnly; Secure; SameSite=Lax`, jeton CSRF en cookie lisible par Angular (`XSRF-TOKEN`).
- Jetons magiques : 32 octets aléatoires, base64url, seul le hash SHA-256 est stocké.
- Mots de passe : `DelegatingPasswordEncoder` avec Argon2id.
- Limitation de débit : Bucket4j en mémoire (une seule instance d'API).
- Endpoints : `POST /api/auth/lien`, `GET /api/auth/lien/{jeton}`, `POST /api/auth/connexion`, `POST /api/auth/deconnexion`, `GET /api/auth/moi`, `PUT /api/auth/moi/mot-de-passe` ; `GET|POST /api/admin/utilisateurs`, `PATCH /api/admin/utilisateurs/{id}`.
- Tables : `utilisateur`, `jeton_connexion`, tables Spring Session.
- Écrans Angular : `/admin/connexion` (bascule lien ↔ mot de passe), `/admin/parametres#utilisateurs`.
- Garde de route Angular par rôle ; l'API reste la seule autorité.

## SPEC 001.1 — Mot de passe oublié

**Spec parente** SPEC 001 (US2, scénario 4) · **Branche** `001.1-mot-de-passe-oublie` · **Priorité** P1 · **Dépend de** 001

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Mot de passe oublié (3 étapes : demande, lien envoyé, nouveau mot de passe) | `BO-Mobile-MotDePasse` | `BO-PC-MotDePasse` |

### User Scenarios & Testing

**US1 — Retrouver l'accès sans aide (P1)**<br>*Test indépendant* : depuis « Mot de passe oublié ? », demander un lien, l'ouvrir, choisir un nouveau mot de passe, arriver sur le tableau de bord.

1. **Quand** je saisis mon e-mail et touche « Recevoir le lien », **alors** l'écran « Vérifiez votre boîte e-mail » s'affiche, que l'adresse ait un compte ou non.
2. **Quand** j'ouvre le lien (valable 15 minutes), **alors** je suis connecté et j'arrive sur « Nouveau mot de passe ».
3. **Quand** j'enregistre un mot de passe d'au moins 10 caractères, confirmé à l'identique, **alors** mes autres sessions sont fermées et j'arrive sur le tableau de bord.

### Edge Cases

- Plus de 3 demandes en 15 minutes pour la même adresse : même écran « lien envoyé », aucun e-mail de plus (SPEC-001/FR-004).
- Lien expiré ou déjà utilisé : message « Ce lien n'est plus valable » et bouton « Recevoir un nouveau lien ».
- Les deux champs diffèrent : message sous le second champ, rien n'est enregistré.

### Requirements

- **FR-001** : L'écran DOIT afficher le même message de confirmation, qu'un compte existe ou non (SPEC-001/FR-003).
- **FR-002** : Le nouveau mot de passe DOIT faire au moins 10 caractères ; un indicateur de solidité DOIT l'accompagner.
- **FR-003** : L'enregistrement DOIT fermer toutes les autres sessions et être inscrit au journal d'activité.

### Contexte technique (pour /speckit.plan)

- Réutilise `POST /api/auth/lien` (paramètre `but=reinitialisation`) et `PUT /api/auth/moi/mot-de-passe`.
- Écrans Angular : `/admin/mot-de-passe-oublie`, `/admin/nouveau-mot-de-passe` (atteint seulement après le lien).

## SPEC 001.2 — Mon compte

**Spec parente** SPEC 001 (US4) · **Branche** `001.2-mon-compte` · **Priorité** P2 · **Dépend de** 001

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Mon compte (identité, mot de passe, sessions) | `BO-Mobile-Compte` (depuis Plus) | `BO-PC-Compte` (menu Réglages) |

### User Scenarios & Testing

**US1 — Gérer mon mot de passe et mes sessions (P2)**<br>*Test indépendant* : définir un mot de passe, voir les sessions ouvertes, en fermer une, se déconnecter.

1. **Quand** j'ouvre « Mon compte », **alors** je vois mon nom, mon e-mail, mon rôle (lecture seule) et mes sessions ouvertes.
2. **Quand** je définis ou change mon mot de passe, **alors** il fait au moins 10 caractères et mes autres sessions sont fermées.
3. **Quand** je ferme une session ou « Fermer les autres », **alors** l'appareil concerné est déconnecté à sa prochaine requête.
4. **Quand** je touche « Se déconnecter », **alors** je reviens à la connexion.

### Edge Cases

- Changer d'adresse e-mail : impossible soi-même ; un autre administrateur le fait (SPEC-001/FR-006).
- Le rôle n'est pas modifiable ici.

### Requirements

- **FR-001** : L'écran DOIT lister les sessions actives (appareil, navigateur, dernière activité) et marquer la session courante.
- **FR-002** : Le nom affiché DOIT être modifiable par l'utilisateur ; l'e-mail et le rôle NE DOIVENT PAS l'être.

### Contexte technique (pour /speckit.plan)

- Endpoints : `GET|PATCH /api/auth/moi`, `GET /api/auth/moi/sessions`, `DELETE /api/auth/moi/sessions/{id}`, `DELETE /api/auth/moi/sessions?autres=true`.
- Écran Angular : `/admin/compte`.

## SPEC 001.3 — Utilisateurs et rôles

**Spec parente** SPEC 001 (US3, FR-005 à FR-008) · **Branche** `001.3-utilisateurs-roles` · **Priorité** P1 · **Dépend de** 001

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Utilisateurs et rôles (onglets Comptes, Rôles et permissions) | `BO-Mobile-Utilisateurs` | `BO-PC-Utilisateurs`, `BO-PC-Utilisateurs-Roles` |

### User Scenarios & Testing

**US1 — Inviter et gérer les comptes (P1, administrateur)**<br>*Test indépendant* : inviter un éditeur, changer son rôle, le désactiver puis le réactiver ; essayer de retirer le dernier administrateur.

1. **Quand** j'ouvre « Utilisateurs et rôles », **alors** je vois chaque compte : nom, e-mail, rôle, statut (Actif, Invitation envoyée, Désactivé), méthode de connexion, dernière activité ; je peux filtrer par rôle ou par invitation.
2. **Quand** j'invite un membre (nom, e-mail, rôle), **alors** il reçoit un lien valable 7 jours ; il n'y a pas d'inscription libre.
3. **Quand** je touche « Gérer » sur un compte, **alors** je peux changer son rôle, renvoyer l'invitation, fermer toutes ses sessions, le désactiver (avec confirmation) ou le réactiver.
4. **Étant donné** le seul administrateur actif, **alors** son rôle ne peut pas changer et son compte ne peut pas être désactivé ; un message explique pourquoi.
5. **Quand** j'ouvre l'onglet « Rôles et permissions », **alors** je vois la matrice des trois rôles par fonction.

### Requirements

- **FR-001** : L'écran DOIT être une page à part entière, accessible depuis le menu Réglages (PC) et l'écran Plus (mobile) ; les Paramètres du site n'affichent plus qu'un lien vers elle.
- **FR-002** : Les rôles DOIVENT rester fixes en V1 (Administrateur, Éditeur, Trésorier) : on choisit le rôle d'une personne, pas ses permissions une à une `[NEEDS CLARIFICATION: des rôles personnalisables sont-ils voulus plus tard ?]`.

### Contexte technique (pour /speckit.plan)

- Réutilise `GET|POST /api/admin/utilisateurs`, `PATCH /api/admin/utilisateurs/{id}` ; ajoute `POST …/{id}/invitation`, `DELETE …/{id}/sessions`.
- Écran Angular `/admin/utilisateurs` (remplace `/admin/parametres#utilisateurs`).

## SPEC 002 — Paramètres du site

**Branche** `002-parametres-site` · **Priorité** P1 · **Dépend de** 001

### Maquettes de référence

Les deux versions ont la même priorité (constitution, principe 2). Sources : `docs/design/sources/<nom>.dc.html`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Paramètres du site | `BO-Mobile-Parametres` | `BO-PC-Parametres` |

### User Scenarios & Testing

**US1 — Renseigner les numéros de don (P1, administrateur)** *Pourquoi* : sans numéros, le bloc « Faire un don » affiche des repères provisoires et ne collecte rien. *Test indépendant* : saisir un numéro Bankily, enregistrer, voir le numéro sur le site public.

1. **Étant donné** le champ « Numéro Bankily » vide, **quand** j'ouvre le site, **alors** il affiche `[NUMÉRO BANKILY]`.
2. **Quand** je saisis `22 XX XX XX` et enregistre, **alors** le site affiche ce numéro dans la minute.
3. **Quand** je saisis un numéro qui n'a pas 8 chiffres, **alors** l'enregistrement est refusé avec le message « Le numéro doit contenir 8 chiffres ».

**US2 — Mettre à jour les coordonnées et réseaux (P1)**

1. **Quand** je modifie le téléphone principal, **alors** le lien « Écrire sur WhatsApp » du site utilise le nouveau numéro.
2. **Étant donné** le champ « Chaîne YouTube » vide, **alors** l'icône YouTube n'apparaît pas sur le site.

**US3 — Choisir qui reçoit les messages (P1)**

1. **Quand** je change l'adresse « Recevoir les messages du formulaire sur », **alors** les messages suivants sont copiés à cette adresse.

### Edge Cases

- Numéro saisi avec espaces, tirets ou indicatif `+222` : normalisé (8 chiffres stockés, affichage `XX XX XX XX`).
- URL de réseau social sans `https://` : complétée ; domaine incohérent : avertissement, pas de blocage.
- Le badge « N champs à compléter » compte les champs obligatoires vides ou contenant encore un repère `[…]`.

### Requirements

- **FR-001** : Seul un administrateur DOIT pouvoir modifier les paramètres.
- **FR-002** : Le système DOIT gérer les groupes de paramètres suivants :
  - *Dons par mobile* : numéro Bankily, numéro Masrvi, nom du bénéficiaire ;
  - *Contact* : téléphone principal (utilisé pour WhatsApp), second téléphone, e-mail public, siège FR / AR ;
  - *Association* : nom FR / AR, récépissé, date de création, logo ;
  - *Réseaux et notifications* : Facebook, LinkedIn, YouTube (facultatif), e-mail destinataire des messages du formulaire.
- **FR-003** : Un paramètre vide DOIT produire sur le site le repère provisoire correspondant (ex. `[NUMÉRO MASRVI]`) ou masquer l'élément s'il est facultatif (réseaux).
- **FR-004** : Les modifications DOIVENT être visibles sur le site sans publication, au plus 60 s après l'enregistrement.
- **FR-005** : Le système DOIT afficher le nombre de champs obligatoires à compléter, en en-tête de page et sur le tableau de bord.
- **FR-006** : Chaque enregistrement DOIT être inscrit au journal (champ modifié, ancienne et nouvelle valeur, sauf champs sensibles).

**Key Entities**

- **Paramètre** : clé, valeur, groupe, obligatoire (oui/non), repère provisoire, modifié par, modifié le.

### Success Criteria

- **SC-001** : Un administrateur renseigne les deux numéros de don au téléphone comme sur ordinateur en moins de 2 minutes.
- **SC-002** : Après mise en ligne, le site ne contient plus aucun repère `[…]` lié aux paramètres (contrôle automatisé).

### Points ouverts

- `[NEEDS CLARIFICATION: nom exact du bénéficiaire affiché dans Bankily et Masrvi]`
- `[NEEDS CLARIFICATION: faut-il un numéro Sedad ou un RIB en plus de Bankily et Masrvi ?]`

### Contexte technique (pour /speckit.plan)

- Endpoints : `GET /api/public/parametres?lang=` (sous-ensemble public), `GET|PUT /api/admin/parametres`.
- Validation Bean Validation ; numéros mauritaniens : 8 chiffres, premier chiffre 2, 3 ou 4.
- Éviction du cache public `parametres` à l'enregistrement.
- Écran : `/admin/parametres`, sections repliables sur mobile, un bouton « Enregistrer » collant en bas.

## SPEC 003 — Gestion des médias (photos et logos)

**Branche** `003-gestion-medias` · **Priorité** P1 · **Dépend de** 001

### Maquettes de référence

Les deux versions ont la même priorité (constitution, principe 2). Sources : `docs/design/sources/<nom>.dc.html`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Sélecteur de média — photo d'une action | `BO-Mobile-Action` | `BO-PC-Action` |
| Sélecteur de média — couverture d'actualité | `BO-Mobile-Actualite` | `BO-PC-Actualite` |
| Sélecteur de média — photo de l'accroche | `BO-Mobile-Page` | `BO-PC-Page` |

Le sélecteur est un composant partagé (`ui/media-picker`) : sur mobile il ouvre l'appareil photo ou la galerie, sur desktop il accepte aussi le glisser-déposer.

Specs enfants (écrans détaillés à part) : SPEC 003.1 (Recadrer une photo).

### User Scenarios & Testing

**US1 — Ajouter une photo depuis le téléphone ****ou l'ordinateur ****(P1)** *Test indépendant* : depuis l'écran d'une action, choisir une photo de 6 Mo prise au téléphone ; elle s'affiche recadrée et légère sur le site.

1. **Quand** je choisis une photo JPEG, PNG, WebP ou HEIC de moins de 15 Mo, **alors** elle est téléversée avec une barre de progression, puis affichée en aperçu.
2. **Quand** le fichier dépasse 15 Mo ou n'est pas une image, **alors** il est refusé avec un message clair.
3. **Quand** la connexion coupe pendant l'envoi, **alors** un bouton « Réessayer » apparaît et le contenu en cours n'est pas perdu.
4. **Étant donné** que je suis sur ordinateur, **quand** je glisse une image dans la zone du sélecteur, **alors** elle est téléversée comme si je l'avais choisie.

**US2 — Recadrer (P2)**

1. **Quand** je clique « Recadrer », **alors** je choisis la zone visible au format imposé par l'emplacement (formats par emplacement : SPEC 003.1).

**US3 — Décrire l'image (P1)**

1. Chaque photo de contenu a une description FR et AR (texte alternatif). Une photo sans description FR empêche la publication du contenu.

### Edge Cases

- Photo prise en portrait avec orientation EXIF : redressée automatiquement.
- Métadonnées EXIF (dont la position GPS) : supprimées à l'enregistrement.
- Média encore utilisé par un contenu : non supprimable.
- Logo SVG : accepté uniquement pour les partenaires et le logo du club, nettoyé (aucun script).

### Requirements

- **FR-001** : Le système DOIT accepter JPEG, PNG, WebP, HEIC (photos) et SVG (logos), 15 Mo maximum.
- **FR-002** : Le système DOIT produire des variantes de largeur 480, 960 et 1600 px en WebP et JPEG, et servir la plus adaptée (`srcset`).
- **FR-003** : Le système DOIT supprimer les métadonnées EXIF et corriger l'orientation.
- **FR-004** : Le système DOIT conserver le recadrage choisi (coordonnées) sans altérer l'original.
- **FR-005** : Les médias DOIVENT être servis avec un cache navigateur d'un an (noms de fichiers versionnés).
- **FR-006** : Les justificatifs financiers (SPEC 013) DOIVENT être stockés dans un espace privé, jamais servi publiquement.

**Key Entities**

- **Média** : identifiant, nom d'origine, type MIME, largeur, hauteur, poids, recadrage (x, y, l, h), variantes, téléversé par, le.

### Success Criteria

- **SC-001** : Une photo de téléphone de 5 Mo est servie sur mobile en moins de 150 Ko.
- **SC-002** : Aucune image publiée ne contient de coordonnées GPS (test automatisé).

### Contexte technique (pour /speckit.plan)

- Stockage : volume Docker `media`, chemin `/media/{aaaa}/{mm}/{uuid}-{largeur}.{ext}`, servi par Caddy ; espace `prive/` pour les justificatifs (ADR-0003).
- Traitement : Thumbnailator + TwelveMonkeys (lecture HEIC à vérifier ; à défaut conversion côté navigateur).
- Nettoyage SVG : assainissement ou rastérisation en PNG.
- Endpoints : `POST /api/admin/medias` (multipart), `PATCH /api/admin/medias/{id}`, `DELETE /api/admin/medias/{id}`.
- Composant Angular partagé `cjd-media-picker` (aperçu, progression, recadrage).

## SPEC 003.1 — Recadrer une photo

**Spec parente** SPEC 003 (US2) · **Branche** `003.1-recadrage` · **Priorité** P2 · **Dépend de** 003, 004, 010

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Photo de la page d'accueil | `BO-Mobile-Recadrage` | `BO-PC-Page-Recadrage` |
| Portrait du bureau | `BO-Mobile-Recadrage` | `BO-PC-Recadrage` |
| Photo d'une action ou d'une actualité | `BO-Mobile-Action-Recadrage` | `BO-PC-Action-Recadrage` |
| Photo d'une carte de membre (SPEC 021.2) | `PhotoMembre` | `BO-PC-Cartes` |

### User Scenarios & Testing

**US1 — Cadrer l'image comme elle s'affichera (P2)**<br>*Test indépendant* : depuis la page d'accueil, toucher « Recadrer », zoomer, déplacer, appliquer ; le site affiche le nouveau cadrage.

1. **Quand** j'ouvre « Recadrer », **alors** le cadre suit le format de l'emplacement (FR-003).
2. **Quand** je zoome (100 à 300 %) ou déplace l'image (glisser ou flèches), **alors** l’aperçu montre le vrai rendu du site, section entière et photo en taille réelle, en FR ou en AR, sur ordinateur ou téléphone.
3. **Quand** j'applique, **alors** je reviens à la saisie ; rien ne change sur le site avant l’enregistrement ou la publication. Seules les coordonnées sont enregistrées ; l'original est conservé (SPEC-003/FR-004).

### Edge Cases

- Image trop petite pour le zoom choisi : message « Photo petite : à ce zoom, elle paraîtra floue sur le site ».
- « Recentrer » revient au cadrage centré par défaut.

### Requirements

- **FR-001** : Le recadrage DOIT être accessible depuis chaque emplacement d'image : page d'accueil, actualité, action, portrait du bureau.
- **FR-002** : Les flèches DOIVENT permettre de recadrer sans geste de glisser (accessibilité).

- **FR-003** : Les formats DOIVENT être : page d’accueil 1,35:1 ; carte d’action et actualité 12:7 ; action à la une 16:9 ; portrait du bureau 1:1 (cercle) ; carte de membre 4:5.
- **FR-004** : Un seul cadrage DOIT être enregistré par photo ; chaque format du site s’en déduit.
- **FR-005** : Fermer sans appliquer un cadrage modifié DOIT afficher un avertissement.

### Contexte technique (pour /speckit.plan)

- Réutilise `PATCH /api/admin/medias/{id}` (`recadrages: { format, x, y, zoom }`).
- Composant Angular partagé `cjd-recadrage` (écran à part sur PC, plein écran sur mobile).

## SPEC 004 — Page d'accueil : accroche

**Branche** `004-page-accueil` · **Priorité** P1 · **Dépend de** 001, 003

### Maquettes de référence

Les deux versions ont la même priorité (constitution, principe 2). Sources : `docs/design/sources/<nom>.dc.html`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Édition de l'accroche | `BO-Mobile-Page` | `BO-PC-Page` |
| Accroche sur le site (FR / AR) | `Main`, `Mobile-AR` (#top) | `Desktop`, `Desktop-AR` (#top) |

Specs enfants (écrans détaillés à part) : SPEC 004.1 (Aperçu de la version non publiée).

### User Scenarios & Testing

**US1 — Modifier l'accroche en FR et AR (P1, administrateur)** *Test indépendant* : changer le titre FR, publier, voir le nouveau titre en haut du site FR.

1. **Quand** je modifie le titre, le mot mis en valeur, le texte d'introduction ou les libellés des boutons et clique « Enregistrer », **alors** la version de travail est sauvegardée et le site ne change pas.
2. **Quand** je clique « Publier », **alors** le site affiche la nouvelle accroche dans la minute.
3. **Quand** je clique « Aperçu », **alors** j'ouvre la page d'accueil avec la version de travail, sous un bandeau « Aperçu — non publié ».

**US2 — Mettre un mot en valeur (P1)**

1. **Étant donné** le mot « réussir » saisi comme mot mis en valeur, **alors** il apparaît en or dans le titre du site.
2. **Étant donné** un mot absent du titre, **quand** j'enregistre, **alors** le message « Doit apparaître tel quel dans le titre » s'affiche et la publication est bloquée.

**US3 — Changer la photo principale (P1)**

1. **Quand** je remplace la photo, **alors** j'utilise le sélecteur de la SPEC 003 et le recadrage de la SPEC 003.1, avec description FR/AR obligatoire.

### Edge Cases

- Texte d'introduction au-delà de 220 caractères : compteur rouge, enregistrement refusé.
- Version AR incomplète au moment de publier : avertissement listant les champs vides ; la publication reste possible et le site AR masque l'élément concerné `[NEEDS CLARIFICATION: masquer l'élément ou afficher un repère ?]`.
- Les liens des boutons (vers « Nous soutenir » et « Contact ») sont fixes : seuls les libellés se modifient.

### Requirements

- **FR-001** : Seul un administrateur DOIT pouvoir modifier l'accroche.
- **FR-002** : L'accroche DOIT comporter, en FR et AR : titre (≤ 90 caractères), mot mis en valeur, texte d'introduction (≤ 220), libellé du bouton principal (≤ 24), libellé du bouton secondaire (≤ 24) ; plus une photo avec description FR/AR.
- **FR-003** : L'accroche DOIT suivre le cycle Enregistrer / Aperçu / Publier (§ 3.4).
- **FR-004** : L'écran DOIT afficher l'état « Publié » ou « Modifications non publiées », la date et l'auteur de la dernière modification.

**Key Entities**

- **Accroche** (singleton) : champs FR/AR ci-dessus, photo, version publiée, version de travail, statut.

### Success Criteria

- **SC-001** : Un administrateur modifie et publie l'accroche au téléphone comme sur ordinateur en moins de 3 minutes.

### Contexte technique (pour /speckit.plan)

- Endpoints : `GET /api/public/accroche?lang=`, `GET|PUT /api/admin/accroche`, `POST /api/admin/accroche/publier`, `GET /api/admin/accroche/apercu`.
- L'aperçu passe par le site SSR avec un jeton d'aperçu signé de courte durée (`?apercu=<jeton>`).
- Mise en valeur : le site découpe le titre autour de la première occurrence exacte du mot.

## SPEC 004.1 — Aperçu de la version non publiée

**Spec parente** SPEC 004 (US3, scénario 3) · **Branche** `004.1-apercu-non-publie` · **Priorité** P2 · **Dépend de** 004, 008

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Site avec bandeau « Aperçu — non publié » | `Site-Apercu` | `Site-Apercu-Desktop` |

### User Scenarios & Testing

**US1 — Voir avant de publier (P2)**<br>*Test indépendant* : modifier l'accroche sans publier, toucher « Aperçu » ; le site s'affiche avec la version de travail et le bandeau.

1. **Quand** je touche « Aperçu » dans un écran de contenu, **alors** la page d'accueil s'ouvre avec la version de travail et un bandeau orange « Aperçu — non publié ».
2. **Quand** je touche « Retour », **alors** je reviens à l'écran d'édition ; sur ordinateur, « Publier » est aussi proposé dans le bandeau.

### Requirements

- **FR-001** : L'aperçu NE DOIT être visible que par un utilisateur connecté et NE DOIT PAS être indexé (`noindex`).
- **FR-002** : Le bandeau DOIT rester visible pendant le défilement.

### Contexte technique (pour /speckit.plan)

- Réutilise `GET /api/admin/accroche/apercu` ; route SSR `/:lang/apercu` protégée par la session, `Cache-Control: no-store`.

## SPEC 005 — Constat et résultats

**Branche** `005-constat-resultats` · **Priorité** P1 · **Dépend de** 001

### Maquettes de référence

Les deux versions ont la même priorité (constitution, principe 2). Sources : `docs/design/sources/<nom>.dc.html`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Édition du constat | `BO-Mobile-Constat` | `BO-PC-Constat` |
| Constat sur le site (FR / AR) | `Main`, `Mobile-AR` (#constat) | `Desktop`, `Desktop-AR` (#constat) |

### User Scenarios & Testing

**US1 — Modifier les chiffres de départ (P1, administrateur)** *Test indépendant* : passer « 14 % » à « 15 % », publier, le grand chiffre du site change.

1. **Quand** je modifie la valeur ou le libellé FR/AR d'un chiffre de départ et publie, **alors** le site affiche le nouveau chiffre en grand.
2. **Étant donné** 2 chiffres de départ, **quand** j'essaie d'en ajouter un troisième, **alors** le bouton est désactivé avec le message « 2 maximum ».

**US2 — Gérer les premiers résultats (P1)**

1. **Quand** j'ajoute un résultat « 11 admis sur 34 » avec libellés FR/AR, **alors** il apparaît sur le site avec une animation de comptage.
2. **Quand** je fais glisser un résultat (ou utilise les boutons Monter / Descendre au téléphone), **alors** l'ordre du site suit.
3. **Étant donné** un nombre d'admis supérieur au nombre de candidats, **quand** j'enregistre, **alors** l'erreur « Le nombre d'admis ne peut pas dépasser le total » s'affiche.

**US3 — Signaler un chiffre à confirmer (P1)**

1. **Quand** je coche « À confirmer » sur un résultat, **alors** le site l'affiche entre crochets (ex. `[57] / 73`), le backoffice le surligne en orange et le tableau de bord le compte.
2. **Quand** je publie avec un chiffre à confirmer, **alors** « Publier » est désactivé avec la raison « Un chiffre reste à confirmer » ; « Enregistrer » reste possible.

### Edge Cases

- Résultat sans libellé AR : la publication avertit ; sur le site AR, le résultat est masqué.
- Zéro résultat : la sous-section « Les premiers résultats » est masquée sur le site.
- Valeurs : champ « valeur » libre pour les chiffres de départ (ex. `0 %`), entiers pour les résultats.

### Requirements

- **FR-001** : Seul un administrateur DOIT pouvoir modifier cette section.
- **FR-002** : La section DOIT comporter : un titre FR/AR, un texte d'explication FR/AR, 0 à 2 chiffres de départ (valeur, libellé FR/AR), 0 à 4 résultats (admis, total, libellé FR/AR, ordre, « à confirmer »).
- **FR-003** : Le système DOIT suivre le cycle Enregistrer / Aperçu / Publier.
- **FR-004** : Le système DOIT vérifier `0 ≤ admis ≤ total`.

**Key Entities**

- **Constat** (singleton) : titre, texte, statut, versions.
- **Chiffre de départ** : valeur, libellé FR/AR, ordre.
- **Résultat** : admis, total, libellé FR/AR, ordre, à confirmer.

### Success Criteria

- **SC-001** : Les chiffres affichés sur le site correspondent à 100 % aux valeurs publiées (test E2E).

### Contexte technique (pour /speckit.plan)

- Endpoints : `GET /api/public/constat?lang=`, `GET|PUT /api/admin/constat`, `POST /api/admin/constat/publier`.
- Réordonnancement : champ `ordre` entier, sauvegarde de la liste complète.
- Glisser-déposer : Angular CDK Drag & Drop, avec alternative clavier et boutons.

## SPEC 006 — Actions

**Branche** `006-actions` · **Priorité** P1 · **Dépend de** 001, 003

### Maquettes de référence

Les deux versions ont la même priorité (constitution, principe 2). Sources : `docs/design/sources/<nom>.dc.html`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Édition d'une action | `BO-Mobile-Action` | `BO-PC-Actions` (liste), `BO-PC-Action` (éditeur) |
| Actions sur le site (FR / AR) | `Main`, `Mobile-AR` (#actions) | `Desktop`, `Desktop-AR` (#actions) |

Specs enfants (écrans détaillés à part) : SPEC 006.1 (Liste des actions), SPEC 006.2 (Historique et suppression d'une action), SPEC 006.3 (Modifier une action avec aperçu en direct).

### User Scenarios & Testing

**US1 — Créer une action ****(P1, éditeur, au téléphone ou sur ordina****teur)** *Pourquoi* : c'est le contenu le plus souvent mis à jour, après chaque activité. *Test indépendant* : créer « Journée d'orientation », photo, titre FR/AR, publier ; elle apparaît dans l'onglet 2025-2026 du site.

1. **Quand** je touche « Nouvelle action », **alors** un formulaire s'ouvre avec : photo, date, année scolaire, lieu, titre, description, mention courte, résultats chiffrés, en onglets FR / AR.
2. **Quand** j'enregistre sans titre FR, **alors** l'erreur « Le titre est obligatoire » s'affiche sur le champ.
3. **Quand** je publie, **alors** l'action apparaît sur le site dans son année scolaire, à sa place dans l'ordre.

**US2 — Ordonner et mettre en avant (P2)**

1. **Quand** je coche « Mettre en avant », **alors** l'action s'affiche en premier dans son année, en grand format.
2. **Quand** je réordonne les actions d'une année, **alors** le site suit l'ordre.

**US3 — Résultats chiffrés d'une action (P2)**

1. **Quand** j'ajoute un résultat (admis / total + libellé FR/AR), **alors** il s'affiche sur la carte de l'action.
2. **Étant donné** aucun résultat, **alors** la carte montre seulement la mention courte, si elle est saisie.

**US4 — Suivre les traductions (P1)**

1. **Étant donné** une action dont la description AR est vide, **alors** la liste affiche la pastille « AR incomplet » et l'onglet AR « 3 / 4 champs ».

**US5 — Dépublier ou supprimer (P2)**

1. **Quand** je dépublie, **alors** l'action disparaît du site et redevient brouillon.
2. **Quand** un administrateur supprime une action, **alors** une confirmation est demandée ; un éditeur ne peut que dépublier.

### Edge Cases

- Année scolaire sans action publiée : son onglet n'apparaît pas sur le site.
- Années scolaires générées automatiquement depuis 2024-2025 ; bascule au 1er septembre `[NEEDS CLARIFICATION: 1er septembre ou 1er octobre ?]`.
- Deux personnes modifient la même action : la seconde reçoit « Cette action a été modifiée par Salou à 18:40. Recharger ? » (verrou optimiste).

### Requirements

- **FR-001** : Les éditeurs et administrateurs DOIVENT pouvoir créer, modifier, publier et dépublier une action ; seuls les administrateurs DOIVENT pouvoir la supprimer.
- **FR-002** : Une action DOIT avoir : photo (formats : SPEC 003.1), date, année scolaire, lieu FR/AR, titre FR/AR, description FR/AR, mention courte FR/AR, 0 à 3 chiffres (valeur, libellé FR/AR), « mise en avant », ordre.
- **FR-003** : Pour publier, le titre FR, le titre AR, la photo et sa description FR DOIVENT être renseignés.
- **FR-004** : Le système DOIT suivre le cycle Enregistrer / Aperçu / Publier et afficher « Modifications non publiées » quand la version de travail diffère.
- **FR-005** : La liste DOIT être groupée par année scolaire (avec compteur), filtrable par statut, et afficher statut, complétude AR, auteur et date de dernière modification.
- **FR-006** : Le système DOIT détecter les modifications concurrentes (verrou optimiste).

**Key Entities**

- **Action** : champs ci-dessus, statut, versions, `version` (verrou), créée/modifiée par/le.
- **Résultat d'action** : admis, total, libellé FR/AR, ordre.

### Success Criteria

- **SC-001** : Un éditeur publie une action complète (photo, FR, AR) au téléphone comme sur ordinateur en moins de 5 minutes.
- **SC-002** : Aucune action publiée n'a de titre AR vide (contrainte vérifiée par test).

### Contexte technique (pour /speckit.plan)

- Endpoints : `GET /api/public/actions?lang=&annee=`, `GET|POST /api/admin/actions`, `GET|PUT|DELETE /api/admin/actions/{id}`, `POST …/{id}/publier`, `POST …/{id}/depublier`, `PUT /api/admin/actions/ordre`.
- JPA `@Version` pour le verrou optimiste ; réponse 409 avec auteur et date de la version concurrente.
- Écrans : liste + éditeur en deux colonnes FR | AR sur PC ; onglets FR / AR et barre d'actions collante sur mobile.

## SPEC 006.1 — Liste des actions

**Spec parente** SPEC 006 · **Branche** `006.1-liste-actions-mobile` · **Priorité** P1 · **Dépend de** 006

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Liste des actions par année scolaire | `BO-Mobile-Actions` (onglet Actions) | `BO-PC-Actions` |

### User Scenarios & Testing

**US1 — Retrouver une action au téléphone (P1)**

1. **Quand** je touche l'onglet « Actions », **alors** je vois les actions de l'année scolaire en cours, avec statut (Brouillon / Publié) et la mention « AR incomplet » si une traduction manque.
2. **Quand** je change d'année, **alors** la liste suit.
3. **Quand** je touche une action ou « Nouvelle », **alors** j'ouvre l'éditeur (`BO-Mobile-Action`).

**US2 — Gérer les actions sur ordinateur (P1)**

1. **Quand** j’ouvre « Actions », **alors** je vois l’ordre, la photo, le titre, le statut et l’état de la version arabe, avec un onglet par année ; l’action à la une est en tête.
2. **Quand** je clique sur une ligne, **alors** sa fiche propose : mettre en avant, monter, descendre, publier ou dépublier, modifier, historique, supprimer.

### Requirements

- **FR-001** : La liste DOIT montrer la photo, le titre, le statut et l'alerte de traduction de chaque action.

### Contexte technique (pour /speckit.plan)

- Réutilise `GET /api/admin/actions?annee=` ; route Angular `/admin/actions` (liste) et `/admin/actions/:id`.

## SPEC 006.2 — Historique et suppression d'une action

**Spec parente** SPEC 006 · **Branche** `006.2-historique-suppression-action` · **Priorité** P2 · **Dépend de** 006, 011

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Historique des versions | `BO-Mobile-Action-Historique` | `BO-PC-Action-Historique` |
| Confirmation de suppression | feuille dans `BO-Mobile-Action` | confirmation dans la fiche de `BO-PC-Actions` |

### User Scenarios & Testing

**US1 — Revenir à une version précédente (P2)**

1. **Quand** j'ouvre « Historique », **alors** je vois les versions (date, auteur, ce qui a changé), la version en ligne et la version de travail.
2. **Quand** je touche « Restaurer » sur une ancienne version, **alors** elle est recopiée dans la version de travail ; rien n'est publié avant « Publier ».

**US2 — Supprimer une action (P2, administrateur)**

1. **Quand** je touche « Supprimer l'action », **alors** une confirmation rappelle que l'action disparaît du site en FR et en AR et propose plutôt de la repasser en brouillon.
2. **Quand** je confirme, **alors** l'action est supprimée et la suppression est inscrite au journal ; les photos restent dans les médias.

### Requirements

- **FR-001** : Chaque publication et chaque enregistrement DOIVENT créer une version consultable.
- **FR-002** : Seul un administrateur DOIT pouvoir supprimer une action.

### Contexte technique (pour /speckit.plan)

- Endpoints : `GET /api/admin/actions/{id}/versions`, `POST /api/admin/actions/{id}/versions/{v}/restaurer` ; suppression via `DELETE /api/admin/actions/{id}` (déjà listé).

## SPEC 006.3 — Modifier une action avec aperçu en direct

**Spec parente** SPEC 006 (US1 à US4) · **Branche** `006.3-editer-action-pc` · **Priorité** P1 · **Dépend de** 006, 003.1, 011.3

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Éditeur d’une action (textes FR / AR, statut, photo, aperçu de la carte) | `BO-Mobile-Action` | `BO-PC-Action` |
| Fiche d’une action (à la une, ordre, historique, suppression) | `BO-Mobile-Actions` | panneau de `BO-PC-Actions` |

### User Scenarios & Testing

**US1 — Écrire une action et la voir comme sur le site (P1, éditeur)** *Test indépendant* : ouvrir une action, changer le titre ; la carte d’aperçu change pendant la saisie ; publier ; le site suit.

1. **Quand** je clique « Modifier » dans la fiche d’une action, **alors** l’éditeur s’ouvre sur cette action, avec ses textes, sa photo et son statut.
2. **Quand** je saisis un texte, **alors** l’aperçu montre la carte du site dans la langue en cours (FR ou AR).
3. **Quand** je choisis « Brouillon », **alors** le bouton devient « Enregistrer le brouillon » ; avec « Publié », il devient « Publier » ou « Publier les modifications ».
4. **Étant donné** un titre, une description ou une photo qui manque en français, **alors** la publication est bloquée et la raison s’affiche à côté du bouton.
5. **Quand** la version arabe est incomplète, **alors** un avertissement précise qu’elle ne sera pas publiée ; la version française peut l’être `[NEEDS CLARIFICATION: SPEC-006/FR-003 exige le titre arabe ; point ouvert n° 35]`.

**US2 — Ajouter une mention et des chiffres sur la carte (P2)**

1. **Quand** je saisis une mention courte, **alors** elle apparaît en bas de la carte.
2. **Quand** je saisis jusqu’à trois chiffres avec leur libellé FR et AR (ex. « 34 candidats »), **alors** ils apparaissent sur la carte.

**US3 — Mettre une action à la une (P2)**

1. **Quand** j’active « Mettre en avant », **alors** l’action passe en tête de son année, en grand format (SPEC 008.3).
2. **Étant donné** une autre action déjà à la une cette année-là, **alors** la fiche nomme celle qui sera remplacée ; elle redevient une carte normale.

### Edge Cases

- Nouvelle action fermée sans enregistrer : elle n’est pas créée.
- Action déplacée dans une autre année : elle quitte la une de l’ancienne année.

### Requirements

- **FR-001** : Il DOIT y avoir au plus une action à la une par année scolaire.
- **FR-002** : Une action DOIT pouvoir porter 0 à 3 chiffres (valeur, libellé FR, libellé AR) et une mention courte FR / AR.
- **FR-003** : L’aperçu DOIT utiliser le même composant que le site public.
- **FR-004** : « Publier » depuis la liste DOIT ouvrir l’éditeur si un élément français obligatoire manque.

### Contexte technique (pour /speckit.plan)

- Réutilise `GET|PUT /api/admin/actions/{id}`, `POST …/publier`, `POST …/depublier` ; ajoute `PUT /api/admin/actions/{id}/a-la-une`.
- Unicité de la une : index unique partiel sur (`annee_scolaire`) où `a_la_une` est vrai.
- Composant de carte partagé entre `site` et `admin` (bibliothèque `ui`) ; route Angular `/admin/actions/:id/modifier`.

## SPEC 007 — Bureau et partenaires

**Branche** `007-bureau-partenaires` · **Priorité** P1 · **Dépend de** 001, 003

### Maquettes de référence

Les deux versions ont la même priorité (constitution, principe 2). Sources : `docs/design/sources/<nom>.dc.html`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Bureau et partenaires | `BO-Mobile-Bureau` | `BO-PC-Bureau` |
| Équipe et partenaires sur le site (FR / AR) | `Main`, `Mobile-AR` (#equipe) | `Desktop`, `Desktop-AR` (#equipe) |

Specs enfants (écrans détaillés à part) : SPEC 007.1 (Ajouter ou modifier un membre du bureau), SPEC 007.2 (Ajouter ou modifier un partenaire).

### User Scenarios & Testing

**US1 — Gérer les membres du bureau (P1)** *Test indépendant* : ajouter un membre avec photo et fonction FR/AR ; il apparaît dans « L'équipe » du site.

1. **Quand** j'ajoute un membre (nom, fonction FR, fonction AR, portrait 1:1), **alors** il apparaît sur le site immédiatement.
2. **Quand** je réordonne les membres, **alors** l'ordre du site suit.
3. **Quand** je passe un membre en « Ancien », **alors** il disparaît du site mais reste listé dans « Anciens membres ».

**US2 — Gérer les partenaires (P1)**

1. **Quand** j'ajoute un partenaire (nom, logo, lien facultatif), **alors** son logo apparaît dans « Ils nous accompagnent ».
2. **Étant donné** un partenaire sans lien, **alors** le logo n'est pas cliquable.

**US3 — Textes « Devenir partenaire » (P2, administrateur)**

1. **Quand** je modifie le titre ou le texte FR/AR d'un des quatre publics (grand public et diaspora, ONG et bailleurs, entreprises privées, institutions publiques), **alors** la carte correspondante du site change.

### Edge Cases

- Membre sans portrait : initiales sur fond bleu.
- Nom de membre saisi une seule fois (les noms propres ne sont pas traduits) `[NEEDS CLARIFICATION: faut-il une graphie arabe des noms ?]`.
- Suppression définitive d'un membre ou partenaire : administrateur seulement.

### Requirements

- **FR-001** : Les éditeurs DOIVENT pouvoir ajouter, modifier, réordonner et archiver membres et partenaires ; seuls les administrateurs DOIVENT pouvoir les supprimer.
- **FR-002** : Les changements DOIVENT être publiés immédiatement (pas de brouillon), comme l'indique l'écran.
- **FR-003** : Un membre DOIT avoir : nom, fonction FR, fonction AR, portrait (facultatif), statut (`ACTIF`, `ANCIEN`), ordre.
- **FR-004** : Un partenaire DOIT avoir : nom, logo, lien (facultatif), ordre, visible (oui/non).
- **FR-005** : Les quatre textes « Devenir partenaire » (titre et texte FR/AR) DOIVENT être modifiables par un administrateur.

**Key Entities**

- **Membre du bureau**, **Partenaire**, **Public cible** (4 lignes fixes : clé, titre FR/AR, texte FR/AR).

### Success Criteria

- **SC-001** : Lors d'un changement de bureau, l'administrateur met à jour l'équipe complète en moins de 10 minutes.

### Contexte technique (pour /speckit.plan)

- Endpoints : `GET /api/public/equipe?lang=`, `GET /api/public/partenaires`, `GET /api/public/publics?lang=`, CRUD sous `/api/admin/membres`, `/api/admin/partenaires`, `/api/admin/publics`, plus `PUT …/ordre`.
- Éviction du cache public à chaque écriture.

## SPEC 007.1 — Ajouter ou modifier un membre du bureau

**Spec parente** SPEC 007 (US1) · **Branche** `007.1-membre-bureau` · **Priorité** P1 · **Dépend de** 007, 003

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Formulaire membre du bureau (avec aperçu sur PC) | `BO-Mobile-Bureau-Membre` | `BO-PC-Bureau-Membre` |
| Anciens membres | `BO-Mobile-Anciens` | `BO-PC-Anciens` |

### User Scenarios & Testing

**US1 — Tenir l'équipe à jour (P1)**<br>*Test indépendant* : ajouter un membre avec portrait et fonction FR/AR, le passer en « Ancien », le réactiver.

1. **Quand** j'enregistre nom, fonction FR, fonction AR et portrait, **alors** le membre apparaît dans « Notre équipe » immédiatement.
2. **Quand** je choisis le statut « Ancien », **alors** il quitte le site et apparaît dans « Anciens membres ».
3. **Quand** je touche « Réactiver » dans « Anciens membres », **alors** il redevient actif et revient sur le site.
4. **Quand** un administrateur supprime un membre, **alors** une confirmation propose plutôt « Ancien » ; la suppression est inscrite au journal.

### Edge Cases

- Fonction AR vide : le site arabe masque la fonction (point ouvert n° 6).
- Membre du bureau lié à une fiche du registre (SPEC 014) : lien facultatif, affiché sous le formulaire.

### Requirements

- **FR-001** : Le formulaire DOIT permettre de lier le membre du bureau à sa fiche du registre (facultatif).
- **FR-002** : Le recadrage du portrait DOIT montrer la section « Le bureau » telle qu'elle apparaîtra sur le site, en FR et en AR (SPEC 003.1). Seul le nom est obligatoire à la création.

### Contexte technique (pour /speckit.plan)

- `[NEEDS CLARIFICATION: /api/admin/membres sert à la fois au bureau (SPEC 007) et au registre (SPEC 014) ; renommer celui du bureau en /api/admin/bureau ?]`
- Écrans Angular : `/admin/bureau/membres/:id`, `/admin/bureau/anciens`.

## SPEC 007.2 — Ajouter ou modifier un partenaire

**Spec parente** SPEC 007 (US2, US3) · **Branche** `007.2-partenaire` · **Priorité** P1 · **Dépend de** 007, 003

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Formulaire partenaire | `BO-Mobile-Bureau-Partenaire` | `BO-PC-Bureau-Partenaire` |
| Textes « Devenir partenaire » | onglet Partenaires de `BO-Mobile-Bureau` (feuille d'édition FR / AR) | `BO-PC-Bureau` |

### User Scenarios & Testing

**US1 — Gérer un logo partenaire (P1)**

1. **Quand** j'enregistre nom, logo et lien facultatif, **alors** le logo apparaît dans « Ils nous accompagnent ».
2. **Quand** je désactive « Visible sur le site », **alors** le logo disparaît du site mais reste dans le backoffice.
3. **Étant donné** un partenaire lié à une subvention (SPEC 015), **alors** une note le signale et le nom reste dans les rapports.

**US2 — Modifier un texte « Devenir partenaire » sur mobile (P2, administrateur)**

1. **Quand** je touche un des quatre publics, **alors** une feuille montre titre et texte en FR et en AR, modifiables.

### Requirements

- **FR-001** : La suppression d'un partenaire DOIT être réservée aux administrateurs et proposer d'abord le masquage.

### Contexte technique (pour /speckit.plan)

- Réutilise `/api/admin/partenaires` et `/api/admin/publics` ; écran Angular `/admin/bureau/partenaires/:id`.

## SPEC 008 — Site public (landing page FR / AR)

**Branche** `008-site-public` · **Priorité** P1 · **Dépend de** 002 à 007

### Maquettes de référence

Les deux versions ont la même priorité (constitution, principe 2). Sources : `docs/design/sources/<nom>.dc.html`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Site public en français | `Main` | `Desktop` |
| Site public en arabe | `Mobile-AR` | `Desktop-AR` |

Specs enfants (écrans détaillés à part) : SPEC 008.1 (Pages secondaires du site en arabe), SPEC 008.2 (Page « Site en maintenance »), SPEC 008.3 (Action à la une en grand format).

### User Scenarios & Testing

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

### Edge Cases

- JavaScript désactivé ou en échec : tout le contenu reste lisible (rendu serveur) ; seuls les onglets d'années deviennent une liste complète.
- API indisponible : le serveur SSR sert la dernière version en cache ; à défaut, une page « Site en maintenance » avec le lien WhatsApp.
- Repères provisoires `[…]` : affichés en l'état (constitution, principe 5).
- Écrans larges : mise en page « Desktop » des maquettes à partir de 1024 px.

### Requirements

- **FR-001** : Le site DOIT exister en deux versions, `/fr` et `/ar`, avec `lang` et `dir` corrects, balises `hreflang` réciproques et un sélecteur de langue qui conserve la section en cours.
- **FR-002** : Le site DOIT afficher les sections : en-tête (logo, navigation, langue, « Faire un don »), accroche, constat, actions, qui sommes-nous (texte, vision, missions, fiche : création, siège, récépissé, zone d'action), équipe, nous soutenir (dons, publics cibles, « Proposer un partenariat »), transparence (si un bilan est publié, SPEC 015), partenaires, contact, pied de page (réseaux, liens, mentions).
- **FR-003** : Tous les contenus DOIVENT venir de l'API publique (SPEC 002 à 007, 010, 015) ; seuls les libellés d'interface sont dans les fichiers de traduction Angular.
- **FR-004** : Les animations d'apparition au défilement et les compteurs DOIVENT être désactivés si `prefers-reduced-motion: reduce`.
- **FR-005** : Le site DOIT fournir : titre et description par langue, balises Open Graph et Twitter, `sitemap.xml`, `robots.txt`, données structurées `NGO` (schema.org).
- **FR-006** : La section « Qui sommes-nous » `[NEEDS CLARIFICATION: modifiable dans le backoffice ou fixe en V1 ? — hypothèse : modifiable, ajoutée à la SPEC 004 comme bloc « À propos »]`.
- **FR-007** : Le site NE DOIT déposer aucun cookie ni charger de traceur tiers ; mesure d'audience `[NEEDS CLARIFICATION: aucune, ou un outil sans cookie type Plausible / Umami auto-hébergé ?]`.

### Success Criteria

- **SC-001** : NFR-01 à NFR-03 et NFR-07 respectés sur `/fr` et `/ar`, en mobile et en desktop (Lighthouse et Playwright en intégration continue).
- **SC-002** : Un visiteur trouve un numéro de don en un geste depuis le haut de la page.
- **SC-003** : 0 erreur axe-core sur les deux langues.

### Contexte technique (pour /speckit.plan)

- Angular SSR (`@angular/ssr`), routes `/:lang`, `/:lang/actualites/:slug` (SPEC 010).
- Données chargées côté serveur via `TransferState` pour éviter un second appel au navigateur.
- Animations : `IntersectionObserver` + CSS, pas de bibliothèque d'animation.
- Polices auto-hébergées (sous-ensembles latin et arabe), `font-display: swap`.
- Images : `NgOptimizedImage` avec `srcset` (SPEC 003), photo d'accroche en `priority`.
- Cache : réponses SSR `Cache-Control: public, max-age=60, stale-while-revalidate=600`.

## SPEC 008.1 — Pages secondaires du site en arabe

**Spec parente** SPEC 008 · **Branche** `008.1-pages-secondaires-ar` · **Priorité** P1 · **Dépend de** 008, 010, 015, 021

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Section Actualités (AR) | `Site-Actualites-AR` | `Site-Actualites-Desktop-AR` |
| Page d'une actualité (AR) | `Site-Article-AR` | `Site-Article-Desktop-AR` |
| Section Transparence (AR) | `Site-Transparence-AR` | `Site-Transparence-Desktop-AR` |
| Vérification d'une carte (AR) | `Site-Verification-AR` | `Site-Verification-Desktop-AR` |

### User Scenarios & Testing

**US1 — Lire tout le site en arabe (P1)**<br>*Test indépendant* : depuis chaque page française, toucher « عربي » ; la même page s'ouvre en arabe, de droite à gauche.

1. **Quand** je touche « عربي » sur une page secondaire, **alors** j'arrive sur la même page en arabe, et non sur l'accueil.
2. **Quand** je touche « FR » sur une page arabe, **alors** je reviens à la même page en français.
3. **Étant donné** la page de vérification en arabe, **alors** le statut s'affiche d'abord en arabe, puis en français.

### Edge Cases

- Contenu sans traduction AR : élément masqué (point ouvert n° 6).
- Montants : chiffres occidentaux et devise « أوقية » ; noms propres non traduits.

### Requirements

- **FR-001** : Chaque page publique DOIT exister en FR et en AR, avec un sélecteur de langue qui garde la page courante.
- **FR-002** : Les textes arabes des maquettes DOIVENT être relus par un arabophone avant la mise en ligne `[NEEDS CLARIFICATION: qui relit ?]`.

### Contexte technique (pour /speckit.plan)

- Routes SSR `/:lang/actualites`, `/:lang/actualites/:slug`, `/:lang/transparence`, `/:lang/verifier/:code` ; `hreflang` réciproques ; `dir="rtl"` sur `<html>` pour `ar`.

## SPEC 008.2 — Page « Site en maintenance »

**Spec parente** SPEC 008 (Edge Cases : API indisponible) · **Branche** `008.2-maintenance` · **Priorité** P2 · **Dépend de** 008, 012

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Site en maintenance (FR + AR sur la même page) | `Site-Maintenance` | `Site-Maintenance-Desktop` |

### User Scenarios & Testing

**US1 — Garder un contact quand le site est indisponible (P2)**

1. **Étant donné** l'API indisponible et aucune page en cache, **quand** un visiteur ouvre le site, **alors** il voit « Le site revient dans quelques minutes » en FR et en AR, avec le bouton WhatsApp du club.

### Requirements

- **FR-001** : La page DOIT être statique (servie par le reverse proxy, sans API) et répondre `503` avec `Retry-After`.

### Contexte technique (pour /speckit.plan)

- Fichier `maintenance.html` servi par Caddy (`handle_errors` 502/503/504) ; numéro WhatsApp lu à la construction depuis les paramètres.

## SPEC 008.3 — Action à la une en grand format

**Spec parente** SPEC 008 (US4) et SPEC 006 (US2) · **Branche** `008.3-action-a-la-une` · **Priorité** P2 · **Dépend de** 006, 008

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Section « Nos actions » (FR) | `Main` (#actions) | `Desktop` (#actions) |
| Section « Nos actions » (AR) | `Mobile-AR` (#actions) | `Desktop-AR` (#actions) |

### User Scenarios & Testing

**US1 — Repérer l’action la plus importante de l’année (P2, visiteur)** *Test indépendant* : mettre une action à la une dans le backoffice ; elle ouvre l’onglet de son année en grand format, en FR et en AR.

1. **Quand** j’ouvre une année scolaire, **alors** l’action à la une est en tête : sur ordinateur, la photo 16:9 et le texte sont côte à côte ; sur téléphone, la photo est au-dessus du texte.
2. **Quand** je passe en arabe, **alors** la photo et le texte échangent leur place.
3. **Étant donné** une année sans action à la une, **alors** toutes ses actions s’affichent en cartes de même taille.

### Requirements

- **FR-001** : La mise en avant DOIT suivre l’ordre de lecture : elle reste la première dans le code de la page.
- **FR-002** : La photo DOIT utiliser le cadrage choisi dans le backoffice (SPEC 003.1).

### Contexte technique (pour /speckit.plan)

- `GET /api/public/actions` renvoie `aLaUne` et le cadrage ; grille CSS avec propriétés logiques pour le miroir RTL.

## SPEC 009 — Formulaire de contact et messagerie

**Branche** `009-contact-messagerie` · **Priorité** P1 · **Dépend de** 001, 002, 008

### Maquettes de référence

Les deux versions ont la même priorité (constitution, principe 2). Sources : `docs/design/sources/<nom>.dc.html`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Formulaire de contact (FR / AR) | `Main`, `Mobile-AR` (#contact) | `Desktop`, `Desktop-AR` (#contact) |
| Liste des messages | `BO-Mobile-Messages` | `BO-PC-Messages` |
| Détail d'un message | `BO-Mobile-Message` | `BO-PC-Messages` (panneau de droite) |

### User Scenarios & Testing

**US1 — Envoyer un message depuis le site (P1, visiteur)** *Test indépendant* : remplir le formulaire sur `/ar`, envoyer ; le message apparaît dans le backoffice et une copie arrive par e-mail.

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

### Edge Cases

- Spam : champ piège invisible + 3 envois maximum par IP et par heure ; au-delà, refus silencieux côté utilisateur, journal côté serveur.
- Contact au format ni e-mail ni téléphone : refusé.
- Message de plus de 2 000 caractères : refusé avec compteur.
- Échec d'envoi de la copie e-mail : le message est quand même enregistré ; nouvel essai automatique 3 fois.
- Suppression : administrateur seulement, après confirmation.

### Requirements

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

### Success Criteria

- **SC-001** : 100 % des messages valides envoyés sont présents dans le backoffice (test E2E).
- **SC-002** : La copie e-mail arrive en moins de 2 minutes dans 95 % des cas.
- **SC-003** : Un éditeur répond à un message sur WhatsApp en 2 gestes depuis la notification e-mail.

### Contexte technique (pour /speckit.plan)

- Endpoints : `POST /api/public/messages` ; `GET /api/admin/messages?statut=&page=`, `GET|PATCH|DELETE /api/admin/messages/{id}`, `GET /api/admin/messages/export.csv`.
- Envoi e-mail asynchrone (`@Async` + table d'envoi ou Spring Retry), modèles Thymeleaf FR.
- Lien WhatsApp : `https://wa.me/222XXXXXXXX?text=…` encodé.
- Compteur de non-lus : `GET /api/admin/compteurs` partagé avec le tableau de bord (SPEC 011).

## SPEC 010 — Actualités

**Branche** `010-actualites` · **Priorité** P2 · **Dépend de** 001, 003, 008

### Maquettes de référence

Les deux versions ont la même priorité (constitution, principe 2). Sources : `docs/design/sources/<nom>.dc.html`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Édition d'une actualité | `BO-Mobile-Actualite` | `BO-PC-Actualite` |
| Liste des actualités (backoffice) | `BO-Mobile-Actualites` | `BO-PC-Actualites` |
| Section « Actualités » du site | `Site-Actualites` | `Site-Actualites-Desktop` |
| Page d'une actualité | `Site-Article` | `Site-Article-Desktop` |

Specs enfants (écrans détaillés à part) : SPEC 010.1 (Page introuvable, 404), SPEC 010.2 (Modifier une actualité avec aperçu en direct).

### User Scenarios & Testing

**US1 — Rédiger et publier une actualité (P1 de la spec, éditeur)** *Test indépendant* : créer « Les cours de vacances ont démarré », publier ; elle apparaît sur le site et a sa propre page partageable.

1. **Quand** je crée une actualité avec image, date, titre, résumé et texte en FR et AR, puis publie, **alors** elle apparaît en tête de la section « Actualités » du site et a une page `/fr/actualites/<slug>`.
2. **Quand** je mets du gras, de l'italique, une liste ou un lien dans le texte, **alors** la mise en forme apparaît sur le site, rien d'autre (pas de HTML libre).

**US2 — Programmer une publication (P2)**

1. **Quand** je choisis « Programmé » avec une date et une heure, **alors** l'actualité se publie seule à ce moment.

**US3 — Partager sur WhatsApp (P1 de la spec)**

1. **Quand** je consulte l'aperçu de partage dans le backoffice, **alors** je vois l'image, le titre et le résumé tels qu'ils apparaîtront dans WhatsApp et Facebook.
2. **Quand** un visiteur partage la page, **alors** l'aperçu correspond.

### Edge Cases

- Aucune actualité publiée : la section est masquée sur le site.
- Slug : généré depuis le titre FR, unique, figé après la première publication ; même slug en AR.
- Actualité dépubliée : sa page renvoie 404 `[NEEDS CLARIFICATION: ou 410 / redirection vers l'accueil ?]`.
- Date programmée dans le passé : refusée.

### Requirements

- **FR-001** : Une actualité DOIT avoir : image de couverture (facultative), date affichée, titre FR/AR (≤ 100), résumé FR/AR (≤ 200), texte FR/AR (texte enrichi limité), statut `BROUILLON` / `PROGRAMME` / `PUBLIE`, auteur.
- **FR-002** : Le site DOIT afficher les 3 dernières actualités publiées dans une section « Actualités » de la page d'accueil, placée après « Nos actions », et une page par actualité : fil d'Ariane, date, titre, résumé, image, texte, boutons de partage (WhatsApp, Facebook, copier le lien) et deux autres actualités.
- **FR-003** : Le système DOIT publier les actualités programmées à la minute près.
- **FR-004** : Le texte enrichi DOIT être stocké en Markdown restreint et nettoyé à l'affichage.
- **FR-005** : Chaque page d'actualité DOIT avoir ses balises Open Graph (titre, résumé, image 1200 × 630).

**Key Entities**

- **Actualité** : champs ci-dessus, slug, publiée le, programmée pour.

### Success Criteria

- **SC-001** : Un éditeur publie une actualité au téléphone comme sur ordinateur en moins de 5 minutes.
- **SC-002** : L'aperçu WhatsApp affiche image et titre pour 100 % des actualités publiées avec image.

### Contexte technique (pour /speckit.plan)

- Endpoints : `GET /api/public/actualites?lang=&limite=`, `GET /api/public/actualites/{slug}?lang=`, CRUD `/api/admin/actualites`, `POST …/{id}/publier`, `POST …/{id}/programmer`.
- Programmation : `@Scheduled(cron = "0 * * * * *")` qui publie les actualités dues (ShedLock).
- Rendu Markdown côté serveur SSR avec liste blanche (gras, italique, listes, liens `https`).
- Image OG générée en variante 1200 × 630 (SPEC 003).

## SPEC 010.1 — Page introuvable (404)

**Spec parente** SPEC 010 (Edge Cases : actualité dépubliée) · **Branche** `010.1-page-404` · **Priorité** P2 · **Dépend de** 010

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Page 404 | `Site-404` | `Site-404-Desktop` |

### User Scenarios & Testing

**US1 — Ne pas laisser le visiteur sans issue (P2)**

1. **Quand** j'ouvre une actualité dépubliée ou un lien incomplet, **alors** je vois « Cette page n'existe plus » (FR, avec une ligne en AR) et deux boutons : « Voir les actualités » et « Page d'accueil ».

### Requirements

- **FR-001** : La page DOIT répondre avec le code HTTP 404 (point ouvert n° 13) et suivre la langue de l'URL demandée.

### Contexte technique (pour /speckit.plan)

- Route SSR `**` → composant `PageIntrouvable`, statut 404 posé via `RESPONSE` côté serveur.

## SPEC 010.2 — Modifier une actualité avec aperçu en direct

**Spec parente** SPEC 010 (US1, US2) · **Branche** `010.2-editer-actualite-pc` · **Priorité** P2 · **Dépend de** 010, 003.1, 011.3

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Éditeur d’une actualité (textes FR / AR, statut, date, photo, aperçu) | `BO-Mobile-Actualite` | `BO-PC-Actualite` |
| Liste et fiche d’une actualité | `BO-Mobile-Actualites` | `BO-PC-Actualites` |

### User Scenarios & Testing

**US1 — Rédiger une actualité (P1 de la spec, éditeur)** *Test indépendant* : créer une actualité avec titre, résumé, texte et photo, la programmer ; elle apparaît dans l’onglet « Programmées ».

1. **Quand** j’ouvre une actualité depuis la liste, **alors** l’éditeur affiche cette actualité et l’aperçu de sa carte.
2. **Quand** je choisis « Programmé », **alors** une date et une heure sont demandées et le bouton devient « Programmer ».
3. **Étant donné** un titre, un résumé, un texte ou une photo manquants en français, **alors** la publication est bloquée et la raison est affichée.
4. **Quand** je clique « Aperçu », **alors** je vois la page complète de l’actualité telle qu’elle sera sur le site.

### Edge Cases

- Un brouillon peut être enregistré avec le titre seul.

### Requirements

- **FR-001** : La photo est facultative pour un brouillon et DOIT être présente pour publier ou programmer `[NEEDS CLARIFICATION: SPEC-010/FR-001 la disait facultative]`.
- **FR-002** : La fiche DOIT proposer « Partager » et « Dépublier » pour une actualité publiée.

### Contexte technique (pour /speckit.plan)

- Réutilise le CRUD `/api/admin/actualites`, `POST …/publier`, `POST …/programmer` ; route Angular `/admin/actualites/:id/modifier`.

## SPEC 011 — Tableau de bord et journal d'activité

**Branche** `011-tableau-de-bord` · **Priorité** P2 · **Dépend de** 001 à 010

### Maquettes de référence

Les deux versions ont la même priorité (constitution, principe 2). Sources : `docs/design/sources/<nom>.dc.html`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Tableau de bord | `BO-Mobile-Accueil` | `BO-PC-Accueil` |
| Navigation | `BoTabbar`, `BO-Mobile-Plus` | `BoSidebar` |
| Menu latéral réduit (icônes seules) | — (sans objet : barre d'onglets) | `BoSidebar-Reduit`, `BO-PC-Caisse-Reduit` |

Specs enfants (écrans détaillés à part) : SPEC 011.1 (Journal d'activité), SPEC 011.2 (Modèle commun des listes sur ordinateur), SPEC 011.3 (Modèle commun de saisie, confirmation et annulation).

### User Scenarios & Testing

**US1 — Voir ce qui demande mon attention (P1 de la spec)** *Test indépendant* : avec 3 messages nouveaux et 1 traduction manquante, le tableau de bord affiche « 4 choses demandent votre attention ».

1. **Quand** j'ouvre le backoffice, **alors** la liste « À faire » montre, chacun avec un lien direct :
  - les nouveaux messages ;
  - les contenus publiés avec traduction AR incomplète ;
  - les brouillons et modifications non publiées ;
  - les paramètres manquants (repères provisoires) ;
  - les chiffres « à confirmer » ;
  - pour un administrateur : les dépenses à valider (SPEC 013) ;
  - pour un trésorier : les dépenses refusées à corriger, le mois à clôturer, les cotisations en retard et les cartes à générer (SPEC 013, 014, 021). La liste va du plus urgent au moins urgent : l’argent, puis les messages, puis les contenus.
2. **Étant donné** que je suis Éditeur, **alors** je ne vois ni les paramètres ni les finances.
3. **Étant donné** rien à faire, **alors** le message « Tout est à jour » s'affiche.

**US2 — Suivre l'activité de l'équipe (P2)**

1. **Quand** j'ouvre le tableau de bord, **alors** je vois les dernières activités (10 au téléphone, 4 sur ordinateur) : « Fatoumata a publié « Soutien aux candidats au baccalauréat » · il y a 2 h ».

**US3 — Raccourcis (P2)**

1. **Quand** je touche « Nouvelle action » ou « Actualité » au téléphone, ou « Dépense » ou « Encaisser une cotisation » sur ordinateur, **alors** le formulaire de création s'ouvre.

**US4 — Naviguer avec le menu latéral sur ordinateur (P1 de la spec)**<br>*Test indépendant* : sur l'écran Caisse, le menu « Finances » est ouvert ; réduire le menu, ouvrir une autre page : il reste réduit.

1. **Quand** j'ouvre une page du backoffice sur ordinateur, **alors** le menu latéral montre « Tableau de bord » puis quatre menus principaux avec une icône chacun : Contenu du site, Échanges, Finances, Réglages ; seul le menu de la page affichée est ouvert.
2. **Quand** je clique sur un autre menu principal, **alors** il s'ouvre et le précédent se ferme (accordéon) ; les sous-menus n'ont pas d'icône.
3. **Étant donné** un menu fermé qui contient des éléments à traiter (messages nouveaux, dépenses à valider), **alors** son titre affiche leur total (ex. « Finances 2 »).
4. **Quand** je clique sur le bouton à côté du logo, **alors** le menu se réduit à une colonne de 72 px avec le logo et les icônes seules ; le nom de chaque menu apparaît au survol et au focus clavier, et les totaux restent visibles en pastille sur l'icône.
5. **Étant donné** le menu réduit, **quand** je survole l'icône d'un menu principal ou l’atteins au clavier, **alors** un panneau flottant s'ouvre à côté avec ses sous-menus ; un clic sur l’icône ouvre sa première page. À 1300 px de large ou moins, le menu est réduit d’office.
6. **Quand** je change de page ou reviens plus tard sur le même navigateur, **alors** le menu garde l'état choisi (réduit ou déplié).

### Requirements

- **FR-001** : Le tableau de bord DOIT calculer la liste « À faire » à partir de l'état réel des données, filtrée selon le rôle.
- **FR-002** : Le tableau de bord PC DOIT afficher en plus : argent disponible et solde de chaque compte, cotisations encaissées sur l’attendu, nombre de membres actifs, nombre d’actions sur le site.
- **FR-003** : Le journal DOIT conserver toutes les activités 24 mois et être consultable par l'administrateur.
- **FR-004** : Les dates relatives DOIVENT être en français : « il y a 2 h », « hier à 18:40 », « lundi », puis date complète au-delà de 7 jours.
- **FR-005** : Le menu latéral desktop DOIT regrouper les écrans en menus principaux repliables (un seul ouvert à la fois), chacun avec une icône, et afficher sur un menu fermé le total des éléments à traiter qu'il contient.
- **FR-006** : Le menu latéral desktop DOIT pouvoir se réduire aux icônes (72 px), avec infobulle, panneau flottant des sous-menus et pastilles ; l'état réduit / déplié DOIT être mémorisé sur l'appareil. La zone de contenu s'élargit d'autant.

### Success Criteria

- **SC-001** : Le tableau de bord se charge en moins de 1 s sur mobile (une seule requête API agrégée).

### Contexte technique (pour /speckit.plan)

- Endpoint agrégé `GET /api/admin/tableau-de-bord` (à faire, compteurs, activité, actions récentes, messages récents).
- Écran mobile : barre d'onglets Accueil / Actions / Actualités / Messages / Plus ; pour un trésorier, Accueil / Caisse / Cotisations / Rapports / Plus (maquette `BoTabbar`).
- Écran PC : menu latéral en menus principaux repliables avec icônes, réductible aux icônes seules (maquettes `BoSidebar` et `BoSidebar-Reduit`, prop `collapsed`) ; état réduit gardé dans `localStorage` (`cjd-bo-menu-reduit`) ; boutons `aria-expanded` / `aria-controls`, infobulles accessibles au focus.

## SPEC 011.1 — Journal d'activité

**Spec parente** SPEC 011 (US2, FR-003) · **Branche** `011.1-journal-activite` · **Priorité** P2 · **Dépend de** 011

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Journal d'activité | `BO-Mobile-Journal` (depuis Plus) | `BO-PC-Journal` (menu Réglages) |

### User Scenarios & Testing

**US1 — Savoir qui a fait quoi (P2, administrateur)**<br>*Test indépendant* : changer le rôle d'un utilisateur, ouvrir le journal ; la ligne apparaît en tête avec l'ancienne et la nouvelle valeur.

1. **Quand** j'ouvre le journal, **alors** les activités sont listées de la plus récente à la plus ancienne : qui, quoi, détail, domaine, quand (dates relatives, SPEC-011/FR-004).
2. **Quand** je filtre par personne, domaine ou période, ou que je recherche un mot, **alors** la liste se met à jour.
3. **Quand** j'exporte, **alors** j'obtiens un fichier CSV des lignes filtrées, et l'export est lui-même inscrit au journal.

### Requirements

- **FR-001** : Le journal DOIT être réservé aux administrateurs.
- **FR-002** : Une modification DOIT montrer l'ancienne et la nouvelle valeur.

### Contexte technique (pour /speckit.plan)

- Endpoints : `GET /api/admin/journal?personne=&domaine=&du=&au=&q=&page=`, `GET /api/admin/journal/export.csv`.
- Écran Angular `/admin/journal` ; sur mobile, regroupement par jour.

## SPEC 011.2 — Modèle commun des listes sur ordinateur

**Spec parente** SPEC 011 (US4) · **Branche** `011.2-modele-listes-pc` · **Priorité** P1 · **Dépend de** 001

Spec transverse : à livrer **avant** les écrans de liste des specs 001.3, 006, 007, 009, 010, 011.1, 013, 014, 015 et 021.

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Liste sans fiche ouverte | listes en cartes, défilement vertical (`BO-Mobile-Registre`, `BO-Mobile-Caisse`…) | `BO-PC-Registre`, `BO-PC-Caisse`, `BO-PC-Journal` |
| Liste avec fiche ouverte à droite | la fiche est un écran à part | `BO-PC-Validation`, `BO-PC-Cartes`, `BO-PC-Bureau-Membre` |
| Menu réduit | — | `BO-PC-Caisse-Reduit` |

### User Scenarios & Testing

**US1 — Trouver une ligne sans faire défiler la page (P1)** *Test indépendant* : sur un écran de 1366 × 768, ouvrir la caisse (52 opérations) ; la page ne défile pas, le tableau affiche autant de lignes que la hauteur le permet et la pagination mène aux autres.

1. **Quand** j’ouvre une liste, **alors** je vois des onglets rapides avec leur nombre, une recherche, des filtres, le tableau et la pagination, toujours à la même place.
2. **Étant donné** « Lignes : Auto », **alors** le nombre de lignes s’adapte à la hauteur de l’écran ; je peux aussi choisir un nombre fixe.
3. **Quand** je clique sur un titre de colonne, **alors** la liste est triée ; un second clic inverse l’ordre.
4. **Quand** aucun résultat ne correspond, **alors** un message l’indique avec un bouton « Effacer les filtres ».

**US2 — Consulter et agir dans la fiche (P1)**

1. **Quand** je clique sur une ligne, **alors** sa fiche s’ouvre à droite ; la ligne reste repérée et des flèches mènent à la précédente ou à la suivante.
2. **Quand** je ferme la fiche, **alors** le focus clavier revient sur la ligne.

**US3 — Agir sur plusieurs lignes (P2)**

1. **Quand** je coche des lignes, **alors** une barre remplace les filtres : nombre de lignes, « Tout sélectionner » sur l’ensemble du résultat, et les actions possibles.
2. **Quand** aucune ligne cochée n’est concernée par l’action, **alors** un message l’explique et rien ne change.

**US4 — Exporter (P2)**

1. **Quand** je choisis Excel ou PDF, **alors** l’export contient la sélection, ou à défaut les lignes filtrées, et le menu l’annonce avant le clic.

### Edge Cases

- Liste courte : la carte s’ajuste au nombre de lignes, sans grand vide.
- Fenêtre de moins de 1000 px de large : la fiche passe au-dessus du tableau ; à 1300 px ou moins, le menu latéral se réduit seul.
- Colonnes secondaires masquées quand la place manque ; leur contenu reste dans la fiche.

### Requirements

- **FR-001** : Toutes les listes du backoffice PC DOIVENT utiliser le même composant de tableau.
- **FR-002** : Aucune page PC du backoffice NE DOIT défiler entre 1180 × 760 et 1920 × 1080 (NFR-08).
- **FR-003** : Le tri, les filtres, la recherche et la page DOIVENT être appliqués par l’API, pas sur les seules lignes affichées.
- **FR-004** : Un écran DOIT avoir un seul bouton principal doré : dans l’en-tête, ou dans la fiche quand elle est ouverte.
- **FR-005** : Tout export DOIT être inscrit au journal (SPEC 011.1).

### Success Criteria

- **SC-001** : Les 11 listes passent le même jeu de tests (tri, filtre, pagination, sélection, clavier).
- **SC-002** : Une page de liste répond en moins de 500 ms pour 5 000 lignes.

### Contexte technique (pour /speckit.plan)

- Composant `cjd-liste` dans la bibliothèque `ui` : colonnes, filtres, onglets, actions groupées et fiche en configuration.
- Lignes « Auto » : `ResizeObserver` sur la zone de travail (ligne de 44 px) ; container queries pour la largeur.
- API : `?q=&page=&size=&sort=` + filtres ; compteurs des onglets dans la même réponse ; exports `…/export.xlsx` et `…/export.pdf`.

## SPEC 011.3 — Modèle commun de saisie, confirmation et annulation

**Spec parente** SPEC 011 · **Branche** `011.3-modele-saisie` · **Priorité** P1 · **Dépend de** 001

Spec transverse : règles communes à tous les formulaires et à toutes les fiches du backoffice.

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Formulaire pleine page | `BO-Mobile-Page`, `BO-Mobile-Parametres` | `BO-PC-Page`, `BO-PC-Parametres`, `BO-PC-Bareme` |
| Saisie dans une fiche | `BO-Mobile-Bureau-Membre` | `BO-PC-Bureau-Membre`, `BO-PC-Bureau-Partenaire` |

### User Scenarios & Testing

**US1 — Ne pas perdre une saisie (P1)** *Test indépendant* : modifier un nom dans une fiche, cliquer sur une autre ligne ; un avertissement propose « Continuer » ou « Abandonner ».

1. **Quand** je quitte une saisie modifiée (fermeture, autre ligne, touche Échap), **alors** l’écran m’avertit avant d’abandonner.
2. **Quand** je clique « Annuler », **alors** les valeurs enregistrées reviennent.
3. **Quand** j’enregistre, **alors** la ligne de la liste est à jour tout de suite.

**US2 — Comprendre pourquoi un bouton est grisé (P1)**

1. **Étant donné** un bouton principal désactivé, **alors** la raison est écrite à côté : « Aucune modification », « Justificatif manquant », « E-mail à corriger »…

**US3 — Se tromper sans conséquence (P1)**

1. **Quand** je fais une action réversible (valider une dépense, supprimer un message, dépublier, passer en « Ancien »), **alors** un message propose « Annuler » pendant 8 secondes.
2. **Quand** je fais une action à fort effet (refuser une dépense, désactiver un compte, supprimer du contenu, révoquer une carte), **alors** une confirmation nomme l’élément et la conséquence ; le motif est obligatoire pour un refus et une révocation.

**US4 — Travailler au clavier (P2)**

1. **Quand** j’appuie sur Échap, **alors** je ferme dans l’ordre : menu, confirmation, fiche.
2. **Quand** j’utilise les flèches sur des onglets, **alors** l’onglet change.

### Edge Cases

- Deux personnes modifient le même élément : verrou optimiste (SPEC-006/FR-006), étendu à toutes les fiches.
- Annulation demandée après 8 secondes : l’action se défait par le parcours normal (ex. « Remettre à traiter »).

### Requirements

- **FR-001** : Les boutons DOIVENT nommer leur action (« Encaisser 1 000 MRU », « Refuser la dépense »), jamais « OK » ou « Oui ».
- **FR-002** : Un message NE DOIT PAS annoncer un envoi que l’utilisateur fait lui-même (WhatsApp, e-mail) : il dit « Message prêt ».
- **FR-003** : L’annulation d’une action financière DOIT laisser une trace au journal.
- **FR-004** : Les transitions DOIVENT être désactivées avec `prefers-reduced-motion`.

### Contexte technique (pour /speckit.plan)

- Bibliothèque `ui` : `cjd-fiche`, `cjd-confirmation`, `cjd-annuler` ; garde de route `canDeactivate` pour les saisies non enregistrées.
- Annulation : appel de l’opération inverse de l’API (ex. `POST …/depublier`), jamais un envoi différé.
- Une dépense validée puis annulée dans les 8 secondes repasse `A_VALIDER` ; au-delà, contre-opération (SPEC-013/US5).

## SPEC 012 — Déploiement, sauvegarde et exploitation

**Branche** `012-deploiement-exploitation` · **Priorité** P1 · **Dépend de** — (à mener en parallèle dès la SPEC 001)

### Maquettes de référence

Aucun écran : spec d'infrastructure. Les critères mobile et desktop des autres specs s'y testent (Lighthouse et Playwright dans les deux formats).

### User Scenarios & Testing

**US1 — Mettre en ligne une nouvelle version (P1, développeur)**

1. **Quand** une étiquette `vX.Y.Z` est poussée, **alors** l'intégration continue construit et teste les images Docker, les publie, et le déploiement sur le VPS se fait par `docker compose pull && docker compose up -d`.
2. **Quand** une migration Flyway échoue, **alors** l'API ne démarre pas et l'ancienne version reste en ligne.

**US2 — Restaurer après incident (P1)**

1. **Étant donné** une sauvegarde de la nuit, **quand** j'exécute la procédure de restauration documentée, **alors** base, médias et justificatifs sont restaurés en moins de 30 minutes.

**US3 — Être alerté (P2)**

1. **Quand** le site ne répond plus pendant 5 minutes, **alors** j'en suis averti `[NEEDS CLARIFICATION: par e-mail, WhatsApp, Telegram ? Outil : Uptime Kuma auto-hébergé, UptimeRobot ?]`.

### Requirements

- **FR-001** : Tous les services DOIVENT démarrer avec une seule commande `docker compose up -d` et un fichier `.env`.
- **FR-002** : HTTPS DOIT être automatique, HTTP redirigé vers HTTPS, en-têtes de sécurité (HSTS, CSP, `X-Content-Type-Options`, `Referrer-Policy`).
- **FR-003** : La base, les médias et les boîtes e-mail DOIVENT être sauvegardés chaque nuit, gardés 14 jours, et copiés hors du VPS `[NEEDS CLARIFICATION: destination — stockage objet, Google Drive, second serveur ?]`.
- **FR-004** : L'API DOIT exposer `/actuator/health` (non public) pour la supervision.
- **FR-005** : Un script DOIT créer le premier compte administrateur (`docker compose run api creer-admin <email>`).
- **FR-006** : Les journaux applicatifs DOIVENT être conservés 30 jours, sans données personnelles des messages.

### Success Criteria

- **SC-001** : Une mise en production prend moins de 10 minutes, sans coupure de plus de 30 s.
- **SC-002** : Note A ou A+ sur securityheaders.com et SSL Labs.

### Contexte technique (pour /speckit.plan)

- CI : GitHub Actions (build Maven + tests Testcontainers, build Angular + tests, Lighthouse CI, images vers GHCR).
- Images : `eclipse-temurin:25-jre` (API), `node:24-alpine` (SSR), `caddy:2` (proxy + fichiers du backoffice).
- Le VPS héberge déjà d'autres services `[NEEDS CLARIFICATION: le VPS utilise-t-il déjà un reverse proxy (Traefik, Nginx) ou Kubernetes ? Le site doit-il s'y intégrer plutôt qu'avoir son propre Caddy ?]`.

## SPEC 013 — Caisse : comptes et opérations

**Branche** `013-caisse` · **Priorité** P1 du module Finances · **Dépend de** 001, 002, 003

Module **Finances** (SPEC 013 à 021) : réservé aux rôles **Trésorier** et **Administrateur**. Il n'est jamais visible par un Éditeur ni sur le site public, sauf le bilan publié volontairement (SPEC 015) et la page de vérification des cartes de membre (SPEC 021).

### Maquettes de référence

Les deux versions ont la même priorité (constitution, principe 2). Sources : `docs/design/sources/<nom>.dc.html`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Caisse | `BO-Mobile-Caisse` | `BO-PC-Caisse` |
| Nouvelle opération | `BO-Mobile-Operation` | `BO-PC-Operation`, `BO-PC-Recette`, `BO-PC-Transfert` |
| Dépense à valider | `BO-Mobile-Validation` | `BO-PC-Validation` |

Specs enfants (écrans détaillés à part) : SPEC 013.1 (Détail d'une opération et annulation), SPEC 013.2 (Visionneuse de justificatif), SPEC 013.3 (Contrôle de caisse et clôture du mois), SPEC 013.4 (Nouvelle recette et nouveau transfert).

### User Scenarios & Testing

**US1 — Voir l'argent du club en un coup d'œil (P1, trésorier)** *Pourquoi* : le bureau doit savoir à tout moment combien il y a, et où. *Test indépendant* : avec trois comptes approvisionnés, l'écran Caisse affiche le solde de chacun et le total.

1. **Quand** j'ouvre « Caisse », **alors** je vois le solde de chaque compte (Espèces, Bankily, Masrvi, banque…), le total, les recettes et dépenses du mois, et le nombre d'opérations à valider.
2. **Étant donné** un compte dont le solde deviendrait négatif, **quand** j'enregistre une dépense, **alors** un avertissement s'affiche (« Le solde Espèces passerait à −2 500 MRU ») et je dois confirmer.

**US2 — Enregistrer une recette ou une dépense ****(P1, trésorier, au téléphone ou sur ordinateu****r)** *Test indépendant* : saisir un don de 10 000 MRU reçu sur Bankily ; le solde Bankily augmente de 10 000.

1. **Quand** je touche « + Recette » ou « + Dépense », **alors** je saisis : date, montant, compte, catégorie, libellé, tiers (donateur, fournisseur, membre…), et je joins un justificatif (photo du reçu ou capture du transfert).
2. **Quand** j'enregistre une **dépense sans justificatif**, **alors** l'enregistrement est refusé (« Ajoutez la photo du reçu »), sauf si je coche « Justificatif impossible » avec un motif obligatoire, ce qui la fait passer en validation quel que soit le montant.
3. **Quand** une recette est un **don**, **alors** je peux indiquer le donateur ou « anonyme », et s'il accepte que son nom figure dans le bilan public.
4. **Quand** une recette est une **subvention**, **alors** je la rattache à une subvention existante (SPEC 015) ou j'en crée une.
5. **Quand** une recette est une **cotisation**, **alors** je choisis le membre et les périodes payées (SPEC 014).

**US3 — Faire valider les dépenses importantes (P1, validation à deux)** *Pourquoi* : aucune grosse dépense ne dépend d'une seule personne. *Test indépendant* : avec un seuil de 5 000 MRU, une dépense de 8 000 MRU saisie par le trésorier apparaît « À valider » chez l'administrateur ; le trésorier ne peut pas la valider lui-même.

1. **Étant donné** une dépense d'un montant ≥ seuil de validation, **quand** je l'enregistre, **alors** son statut est « À valider » et les administrateurs reçoivent une notification (tableau de bord + e-mail).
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

1. **Quand** je filtre par période, compte, catégorie, tiers, statut ou montant, **alors** la liste et le total filtré se mettent à jour.

### Edge Cases

- Saisie hors ligne (réseau coupé) : le formulaire est conservé sur l'appareil et envoyé au retour du réseau, sans doublon (identifiant généré côté client).
- Deux saisies identiques (même date, montant, compte, tiers) en moins de 10 minutes : avertissement « Doublon possible ».
- Date future : refusée ; date dans un mois clôturé : refusée.
- Montant nul ou négatif : refusé (le sens vient du type recette/dépense).
- Désactivation d'un compte : possible seulement à solde nul ; il reste dans l'historique.
- Changement du seuil de validation : ne s'applique qu'aux nouvelles opérations.
- Justificatifs : jamais accessibles publiquement, même par URL directe.

### Requirements

- **FR-001** : Le système DOIT gérer plusieurs **comptes de trésorerie** (nom, type : espèces / mobile money / banque, solde d'ouverture, actif oui/non), créés par un administrateur.
- **FR-002** : Le système DOIT enregistrer des **opérations** de type recette, dépense ou transfert, avec : date, montant (MRU), compte(s), catégorie, libellé, tiers, justificatif(s), auteur, statut.
- **FR-003** : Le solde d'un compte DOIT être calculé : solde d'ouverture + recettes − dépenses ± transferts, opérations annulées comprises avec leur contre-opération.
- **FR-004** : Les catégories DOIVENT être paramétrables par un administrateur, avec ce jeu initial :
  - recettes : Cotisations, Dons, Subventions, Autres recettes ;
  - dépenses : Cours et fournitures, Transport, Restauration, Communication, Frais financiers, Fonctionnement, Autres dépenses.
- **FR-005** : Une dépense DOIT avoir un justificatif (image ou PDF, 10 Mo max) ou un motif d'absence ; une dépense sans justificatif DOIT être validée.
- **FR-006** : Toute dépense d'un montant ≥ **seuil de validation** (paramètre, défaut `[NEEDS CLARIFICATION: 5 000 MRU ?]`) et tout écart de caisse DOIVENT être validés par un administrateur différent de l'auteur.
- **FR-007** : Le système NE DOIT PAS permettre de supprimer une opération ; la correction se fait par modification limitée (US5.1) ou par annulation avec contre-opération.
- **FR-008** : Toute création, modification, validation, refus et annulation DOIT être inscrite au journal (SPEC 011) avec les valeurs avant/après.
- **FR-009** : Le système DOIT permettre la clôture mensuelle par un administrateur et le contrôle de caisse sur les comptes Espèces.
- **FR-010** : Le système DOIT générer des reçus PDF numérotés en continu par exercice (`CJD-2026-0001`) pour les dons et cotisations.
- **FR-011** : Seuls les rôles **Trésorier** et **Administrateur** DOIVENT accéder aux finances ; un Éditeur reçoit 403.
- **FR-012** : Les justificatifs DOIVENT être stockés hors de l'espace public des médias et servis uniquement à un utilisateur autorisé.

**Key Entities**

- **Compte de trésorerie** : nom, type, solde d'ouverture, date d'ouverture, actif.
- **Catégorie** : nom, sens (recette/dépense), libellé public FR/AR, active, ordre.
- **Opération** : type, date, montant, compte (ou comptes source/destination pour un transfert), catégorie, libellé, tiers, don anonyme / nom publiable, subvention liée, membre et périodes liés, statut (`ENREGISTREE`, `A_VALIDER`, `VALIDEE`, `REFUSEE`, `ANNULEE`), opération d'annulation liée, auteur, validateur, dates.
- **Justificatif** : fichier privé, type, taille, opération.
- **Clôture** : mois, clôturé par, le ; **Contrôle de caisse** : compte, date, montant compté, écart.
- **Reçu** : numéro, opération, généré le.

### Success Criteria

- **SC-001** : Le trésorier enregistre une dépense avec photo du reçu au téléphone comme sur ordinateur en moins de 1 minute.
- **SC-002** : Pour tout compte, solde affiché = solde d'ouverture + somme des opérations (test automatisé sur 1 000 opérations aléatoires, annulations et transferts compris).
- **SC-003** : 0 opération supprimée ou modifiée sans trace (vérifié par test sur le journal).
- **SC-004** : 100 % des dépenses ≥ seuil sont validées par une personne différente de l'auteur.

### Points ouverts

- `[NEEDS CLARIFICATION: validation a posteriori (la dépense est déjà payée) ou a priori (demande avant de payer) ? — hypothèse : a posteriori, la dépense compte dans le solde dès sa saisie]`
- `[NEEDS CLARIFICATION: dons en nature à enregistrer avec une valeur estimée ? — hypothèse : hors V1]`
- `[NEEDS CLARIFICATION: le reçu doit-il aussi exister en arabe ?]`

### Contexte technique (pour /speckit.plan)

- Module API `caisse` ; voir ADR-0007 (montants, immutabilité, soldes calculés) et ADR-0003 (stockage privé des justificatifs).
- Montants : `BigDecimal` / `NUMERIC(14,2)`, devise unique MRU, jamais de `double`.
- Endpoints : `GET|POST /api/admin/caisse/comptes`, `GET /api/admin/caisse/soldes`, `GET|POST /api/admin/caisse/operations`, `PATCH …/operations/{id}`, `POST …/{id}/valider`, `POST …/{id}/refuser`, `POST …/{id}/annuler`, `POST /api/admin/caisse/transferts`, `POST /api/admin/caisse/controles`, `POST /api/admin/caisse/clotures/{aaaa-mm}`, `GET /api/admin/caisse/justificatifs/{id}`, `GET …/operations/{id}/recu.pdf`.
- Autorisations : `hasAnyRole('TRESORIER','ADMIN')` ; validation : `hasRole('ADMIN')` + contrôle `validateur ≠ auteur` dans le domaine.
- Saisie hors ligne : identifiant UUID généré par le client (`Idempotency-Key`), file d'attente IndexedDB côté backoffice.
- PDF : modèle Thymeleaf → OpenHTMLtoPDF (police Readex Pro embarquée).

## SPEC 013.1 — Détail d'une opération et annulation

**Spec parente** SPEC 013 (US5, US8) · **Branche** `013.1-detail-operation` · **Priorité** P1 · **Dépend de** 013

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Détail d'une opération, avec annulation | `BO-Mobile-Operation-Detail` | `BO-PC-Operation-Detail` |

### User Scenarios & Testing

**US1 — Consulter et corriger une opération (P1)**<br>*Test indépendant* : ouvrir une dépense depuis la caisse, l'annuler avec un motif ; une contre-opération apparaît et l'originale est barrée.

1. **Quand** je touche une opération dans la caisse, **alors** je vois montant, libellé, statut, compte, catégorie, tiers, auteur, numéro, justificatif et historique des changements.
2. **Étant donné** une opération modifiable (SPEC-013/US5.1), **quand** je touche « Modifier », **alors** le formulaire s'ouvre pré-rempli.
3. **Quand** je touche « Annuler l'opération » et saisis un motif, **alors** une opération inverse datée du jour est créée et l'originale reste visible, barrée, avec la mention « Annulée ».

### Requirements

- **FR-001** : Le motif d'annulation DOIT être obligatoire.
- **FR-002** : Le bouton « Modifier » NE DOIT apparaître que si la règle de SPEC-013/US5.1 l'autorise.

### Contexte technique (pour /speckit.plan)

- Réutilise `GET /api/admin/caisse/operations/{id}` (+ `historique`), `PATCH …/{id}`, `POST …/{id}/annuler`.
- Écran Angular `/admin/caisse/operations/:id`.

## SPEC 013.2 — Visionneuse de justificatif

**Spec parente** SPEC 013 (FR-005, FR-012) · **Branche** `013.2-justificatif` · **Priorité** P1 · **Dépend de** 013, 003

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Lecture d’un justificatif (plein écran au téléphone, dans la fiche sur ordinateur) | `BO-Mobile-Justificatif` | `BO-PC-Justificatif` (avec l'opération liée) |

### User Scenarios & Testing

**US1 — Lire un reçu avant de valider (P1)**

1. **Quand** je touche la vignette d'un justificatif (validation, détail d'opération, subvention), **alors** il s'ouvre en plein écran au téléphone ; sur ordinateur, il s’affiche dans la fiche, avec « Valider » et « Refuser » toujours visibles.
2. **Quand** je zoome, pivote ou télécharge, **alors** l'image ou le PDF suit ; « Fermer » me ramène à l'écran d'origine.

### Requirements

- **FR-001** : Le justificatif NE DOIT être servi qu'à un trésorier ou un administrateur (SPEC-013/FR-012).
- **FR-002** : Plusieurs justificatifs d'une même opération DOIVENT être parcourables (« 1 sur N »).

### Contexte technique (pour /speckit.plan)

- Réutilise `GET /api/admin/caisse/justificatifs/{id}` (`Content-Disposition: inline`, `Cache-Control: private, no-store`).

## SPEC 013.3 — Contrôle de caisse et clôture du mois

**Spec parente** SPEC 013 (US6, FR-009) · **Branche** `013.3-controle-cloture` · **Priorité** P2 · **Dépend de** 013

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Contrôle des espèces puis clôture du mois | `BO-Mobile-Cloture` | `BO-PC-Cloture` |

### User Scenarios & Testing

**US1 — Compter les espèces (P2, trésorier)**

1. **Quand** je saisis le montant compté, **alors** l'écart avec le solde théorique s'affiche en direct.
2. **Étant donné** un écart non nul, **quand** j'enregistre, **alors** une opération « Écart de caisse » à valider par un autre administrateur est créée.

**US2 — Clôturer le mois (P2, administrateur)**

1. **Quand** j'ouvre la clôture, **alors** je vois les vérifications (opérations à valider, contrôle des espèces, justificatifs, reçus) et les totaux du mois.
2. **Quand** je confirme, **alors** le mois est clôturé : ses opérations ne peuvent plus être modifiées, seulement annulées par une opération du mois en cours.

### Edge Cases

- Opérations du mois encore « À valider » : la clôture reste possible mais l'avertissement est en tête `[NEEDS CLARIFICATION: bloquer la clôture ?]`.

### Requirements

- **FR-001** : La clôture DOIT être réservée aux administrateurs et inscrite au journal.

### Contexte technique (pour /speckit.plan)

- Réutilise `POST /api/admin/caisse/controles` et `POST /api/admin/caisse/clotures/{aaaa-mm}` ; ajoute `GET /api/admin/caisse/clotures/{aaaa-mm}/verifications`.

## SPEC 013.4 — Nouvelle recette et nouveau transfert

**Spec parente** SPEC 013 (US2, US4) · **Branche** `013.4-recette-transfert` · **Priorité** P1 · **Dépend de** 013

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Nouvelle recette | `BO-Mobile-Operation` (type Recette) | `BO-PC-Recette` |
| Nouveau transfert | `BO-Mobile-Operation` (type Transfert) | `BO-PC-Transfert` |
| Nouvelle dépense | `BO-Mobile-Operation` (type Dépense) | `BO-PC-Operation` |

### User Scenarios & Testing

**US1 — Ouvrir directement le bon formulaire (P1, trésorier)** *Test indépendant* : depuis la caisse, cliquer « Recette » puis « Transfert » ; chaque formulaire s’ouvre sur son type.

1. **Quand** je clique « Dépense », « Recette » ou « Transfert », **alors** le formulaire s’ouvre avec ce type choisi ; je peux encore en changer.
2. **Quand** je saisis un montant, **alors** « Effet sur le compte » montre le solde avant, l’opération et le solde après, pour les deux comptes en cas de transfert.
3. **Quand** je clique « Enregistrer et saisir une autre », **alors** le formulaire se vide en gardant le même type.

**US2 — Respecter le choix du donateur (P1)**

1. **Quand** la recette est un don, **alors** je choisis « Don anonyme » ou « Nom cité dans le bilan public » ; les deux ne peuvent pas être actifs ensemble.

### Edge Cases

- Comptes de départ et d’arrivée identiques, ou solde qui deviendrait négatif : l’enregistrement est bloqué avec la raison `[NEEDS CLARIFICATION: SPEC-013/US1.2 autorisait un solde négatif après confirmation]`.

### Requirements

- **FR-001** : « Nom cité » DOIT être désactivé par défaut et ne s’activer qu’avec l’accord du donateur.
- **FR-002** : Le justificatif est obligatoire pour une dépense, conseillé pour une recette ou un transfert.

### Contexte technique (pour /speckit.plan)

- Un seul composant Angular, routes `/admin/caisse/nouvelle/depense`, `…/recette`, `…/transfert` ; réutilise `POST /api/admin/caisse/operations` et `POST …/transferts`.

## SPEC 014 — Membres et cotisations

**Branche** `014-membres-cotisations` · **Priorité** P1 du module Finances · **Dépend de** 001, 013

### Maquettes de référence

Les deux versions ont la même priorité (constitution, principe 2). Sources : `docs/design/sources/<nom>.dc.html`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Cotisations et registre | `BO-Mobile-Cotisations` | `BO-PC-Cotisations` |
| Encaisser une cotisation (bouton « Encaisser ») | `BO-Mobile-Encaissement` | `BO-PC-Encaissement` |

Specs enfants (écrans détaillés à part) : SPEC 014.1 (Registre des membres et fiche), SPEC 014.2 (Barème des cotisations), SPEC 014.3 (Relance WhatsApp), SPEC 014.4 (Encaisser et relancer depuis la fiche).

### User Scenarios & Testing

**US1 — Tenir le registre des membres (P1, trésorier)** *Test indépendant* : ajouter un membre avec son téléphone ; il apparaît « En retard » s'il n'a pas payé la période en cours.

1. **Quand** j'ajoute un membre (nom, téléphone, e-mail facultatif, date d'adhésion, catégorie), **alors** il apparaît dans le registre avec son statut de cotisation.
2. **Quand** un membre quitte le club, **alors** je le passe « Ancien » : il ne doit plus de cotisation mais son historique reste.
3. **Quand** un membre est exempté (ex. cas social décidé par le bureau), **alors** je coche « Exempté » avec un motif ; il n'est jamais compté en retard.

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

### Edge Cases

- Membre arrivé en cours d'exercice : ne doit que les périodes à partir de son adhésion.
- Changement de barème en cours d'exercice : les périodes déjà payées gardent leur montant.
- Annulation de la recette dans la caisse : les périodes liées redeviennent dues.
- Doublon de membre (même téléphone) : avertissement à la création.
- Un membre du bureau (SPEC 007) peut être lié à sa fiche membre, sans obligation.

### Requirements

- **FR-001** : Le système DOIT gérer un registre des membres : nom, téléphone, e-mail, langue préférée (FR/AR), date d'adhésion, catégorie (ex. étudiant, membre actif, sympathisant), statut (`ACTIF`, `ANCIEN`), exemption et motif.
- **FR-002** : Le système DOIT gérer un barème par exercice : périodicité `[NEEDS CLARIFICATION: mensuelle ou annuelle ?]` et montant par catégorie `[NEEDS CLARIFICATION: montants]`.
- **FR-003** : Le système DOIT calculer pour chaque membre et chaque période : dû, payé, reste, statut (`A_JOUR`, `PARTIEL`, `EN_RETARD`, `EXEMPTE`).
- **FR-004** : Tout encaissement de cotisation DOIT créer l'opération de caisse correspondante ; il n'existe pas de cotisation payée sans opération.
- **FR-005** : Les coordonnées des membres DOIVENT être visibles seulement par les trésoriers et administrateurs, et exportables par un administrateur.
- **FR-006** : Le système DOIT proposer la relance WhatsApp et le reçu PDF.

**Key Entities**

- **Membre**, **Catégorie de membre**, **Barème** (exercice, périodicité, montant par catégorie), **Échéance** (membre, période, dû, payé), **Paiement de cotisation** (opération de caisse ↔ échéances).

### Success Criteria

- **SC-001** : Le trésorier sait en moins de 10 secondes combien de membres sont en retard.
- **SC-002** : Somme des cotisations du registre = somme des opérations « Cotisations » de la caisse, pour tout exercice (test automatisé).

### Contexte technique (pour /speckit.plan)

- Module API `membres` ; il s'abonne à l'événement `OperationAnnulee` de `caisse` pour rouvrir les échéances.
- Échéances générées à la demande : pour un exercice, `périodes × membres actifs non exemptés`.
- Endpoints : CRUD `/api/admin/membres`, `GET /api/admin/cotisations?exercice=&statut=`, `POST /api/admin/cotisations/encaissements`, `GET|PUT /api/admin/cotisations/baremes/{exercice}`.

## SPEC 014.1 — Registre des membres et fiche

**Spec parente** SPEC 014 (US1, FR-001, FR-005) · **Branche** `014.1-registre-membres` · **Priorité** P1 · **Dépend de** 014

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Registre (liste, recherche, filtres) | `BO-Mobile-Registre` (depuis Plus) | `BO-PC-Registre` (liste + fiche à droite) |
| Fiche d'un membre | `BO-Mobile-Membre` | panneau de `BO-PC-Registre` |

### User Scenarios & Testing

**US1 — Tenir le registre (P1, trésorier)**<br>*Test indépendant* : ajouter un membre, le retrouver par son téléphone, l'encaisser depuis sa fiche.

1. **Quand** j'ouvre le registre, **alors** je vois les membres actifs (anciens à part), avec numéro CJD, catégorie et statut de cotisation ; je peux rechercher par nom, téléphone ou numéro.
2. **Quand** j'ajoute ou modifie une fiche (nom, téléphone, e-mail, langue préférée, adhésion, catégorie, statut, exemption), **alors** elle est enregistrée et inscrite au journal.
3. **Depuis** la fiche, **quand** je touche « Encaisser » ou « Relancer », **alors** j'ouvre l'encaissement ou la relance pour ce membre.

### Edge Cases

- Même téléphone qu'un membre existant : avertissement « Doublon possible » (SPEC 014, Edge Cases).

### Requirements

- **FR-001** : L'export du registre DOIT être réservé aux administrateurs.

### Contexte technique (pour /speckit.plan)

- Réutilise le CRUD `/api/admin/membres` ; ajoute `GET /api/admin/membres?q=&statut=&categorie=` et `GET /api/admin/membres/export.xlsx`.
- Écrans Angular `/admin/membres`, `/admin/membres/:id`.

## SPEC 014.2 — Barème des cotisations

**Spec parente** SPEC 014 (US4, FR-002) · **Branche** `014.2-bareme` · **Priorité** P1 · **Dépend de** 014

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Barème par exercice | `BO-Mobile-Bareme` | `BO-PC-Bareme` |

### User Scenarios & Testing

**US1 — Fixer les montants (P1, administrateur)**

1. **Quand** j'ouvre le barème, **alors** je vois l'exercice, la périodicité et un montant par catégorie.
2. **Quand** j'enregistre un nouveau montant, **alors** il s'applique aux périodes à venir ; les périodes dues ou payées gardent l'ancien.

### Requirements

- **FR-001** : Le barème DOIT être réservé aux administrateurs.
- **FR-002** : Les montants des maquettes (500 MRU par mois) sont des exemples `[NEEDS CLARIFICATION: montants et périodicité, point ouvert n° 21]`.

### Contexte technique (pour /speckit.plan)

- Réutilise `GET|PUT /api/admin/cotisations/baremes/{exercice}` ; écran Angular `/admin/cotisations/bareme`.

## SPEC 014.3 — Relance WhatsApp

**Spec parente** SPEC 014 (FR-006) · **Branche** `014.3-relance-whatsapp` · **Priorité** P2 · **Dépend de** 014.1

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Relance d'un membre (message FR / AR) | `BO-Mobile-Relance` | `BO-PC-Relance` (liste des retards + message) |

### User Scenarios & Testing

**US1 — Relancer sans recopier (P2, trésorier)**

1. **Quand** je touche « Relancer » sur un membre en retard, **alors** un message prérempli (nom, mois dus, montant, moyens de paiement) s'affiche dans sa langue préférée, modifiable.
2. **Quand** je touche « Ouvrir WhatsApp », **alors** WhatsApp s'ouvre avec ce message ; je l'envoie moi-même. La relance est notée (date) sur la fiche et dans le journal.
3. **Sur ordinateur**, **quand** je sélectionne plusieurs membres en retard, **alors** les messages s'ouvrent l'un après l'autre (« Passer au suivant »).

### Requirements

- **FR-001** : Aucun message NE DOIT partir sans action de l'utilisateur dans WhatsApp.

### Contexte technique (pour /speckit.plan)

- Lien `https://wa.me/<téléphone>?text=<message encodé>` ; `POST /api/admin/membres/{id}/relances` pour tracer.

## SPEC 014.4 — Encaisser et relancer depuis la fiche

**Spec parente** SPEC 014 (US2, US3) · **Branche** `014.4-encaisser-relancer-fiche` · **Priorité** P1 · **Dépend de** 014, 014.1, 014.3, 011.2

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Encaisser dans la fiche | `BO-Mobile-Encaissement` (ouvert depuis `BO-Mobile-Membre`) | fiche de `BO-PC-Cotisations` et de `BO-PC-Registre` |
| Relancer dans la fiche | `BO-Mobile-Relance` | fiche de `BO-PC-Cotisations` et de `BO-PC-Registre` |
| Formulaires complets | `BO-Mobile-Encaissement`, `BO-Mobile-Relance` | `BO-PC-Encaissement`, `BO-PC-Relance` |

### User Scenarios & Testing

**US1 — Encaisser le bon membre en deux clics (P1, trésorier)** *Pourquoi* : changer d’écran ferait courir le risque d’encaisser un autre membre. *Test indépendant* : ouvrir la fiche d’un membre en retard, encaisser ; son statut passe « À jour » et les totaux de l’écran changent.

1. **Quand** je clique « Encaisser » dans une fiche, **alors** les mois dus de ce membre sont déjà cochés, avec le total et le compte à choisir.
2. **Quand** j’ajoute un mois à venir, **alors** il compte comme une avance.
3. **Quand** je confirme, **alors** la recette est créée, la ligne et les totaux sont à jour, et je peux annuler pendant 8 secondes.
4. **Quand** le montant est partiel ou la date différente, **alors** un lien mène au formulaire complet.

**US2 — Enchaîner une sélection (P2)**

1. **Quand** je coche plusieurs membres et choisis « Encaisser » ou « Relancer », **alors** ils se présentent un par un (« Membre 1 sur 3 ») ; « Passer » saute un membre.
2. **Étant donné** des membres à jour dans la sélection, **alors** ils sont ignorés.

**US3 — Relancer dans la bonne langue (P2)**

1. **Quand** je clique « Relancer », **alors** le message est prêt en FR ou en AR, modifiable ; WhatsApp s’ouvre et c’est moi qui l’envoie.

### Requirements

- **FR-001** : L’encaissement depuis une fiche DOIT porter sur le membre affiché, sans nouvelle sélection.
- **FR-002** : Chaque encaissement d’une sélection DOIT être une opération distincte, avec son reçu.
- **FR-003** : Annuler un encaissement DOIT rouvrir les mois et créer la contre-opération en caisse.

### Success Criteria

- **SC-001** : Le trésorier encaisse trois membres en retard en moins d’une minute.

### Contexte technique (pour /speckit.plan)

- Réutilise `POST /api/admin/cotisations/encaissements` (`Idempotency-Key`) et `POST /api/admin/membres/{id}/relances`.

## SPEC 015 — Rapports financiers, subventions et transparence

**Branche** `015-rapports-transparence` · **Priorité** P2 du module Finances · **Dépend de** 013, 014, 008

### Maquettes de référence

Les deux versions ont la même priorité (constitution, principe 2). Sources : `docs/design/sources/<nom>.dc.html`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Rapports financiers | `BO-Mobile-Rapports` | `BO-PC-Rapports` |
| Transparence sur le site | `Site-Transparence` | `Site-Transparence-Desktop` |

Specs enfants (écrans détaillés à part) : SPEC 015.1 (Créer et suivre une subvention), SPEC 015.2 (Publier la transparence), SPEC 015.3 (Vues détaillées des rapports).

### User Scenarios & Testing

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
3. **Quand** des opérations de l'exercice sont modifiées après publication, **alors** le site garde l'instantané publié ; le backoffice signale « Bilan publié différent des chiffres actuels — republier ? ».

### Edge Cases

- Exercice en cours : publication possible avec la mention « Chiffres provisoires au <date> ».
- Exercice sans opération : rapport vide, publication impossible.
- Catégories renommées : les rapports utilisent le nom en vigueur à la génération, le bilan publié garde ses libellés.
- Libellés publics : chaque catégorie a un libellé public FR/AR (ex. « Cours et fournitures » → « Soutien scolaire »).

### Requirements

- **FR-001** : Le système DOIT fournir un tableau de bord financier : soldes, recettes et dépenses du mois et de l'exercice, répartition par catégorie, évolution sur 12 mois, opérations à valider, cotisations en retard.
- **FR-002** : Le système DOIT produire le bilan d'exercice (PDF + Excel), le journal des opérations (Excel) et le rapport de subvention (PDF + Excel).
- **FR-003** : L'exercice DOIT être `[NEEDS CLARIFICATION: l'année scolaire (1er sept. – 31 août) ou l'année civile ?]` — hypothèse : année scolaire, alignée sur les actions.
- **FR-004** : Le système DOIT gérer les **subventions** : bailleur (lien facultatif vers un partenaire, SPEC 007), objet FR/AR, montant accordé, période, statut, recettes et dépenses rattachées.
- **FR-005** : La publication de la transparence DOIT être un instantané figé, déclenché par un administrateur, bilingue, sans aucune donnée personnelle non consentie.
- **FR-006** : Tout export DOIT être inscrit au journal (qui, quoi, quand).

**Key Entities**

- **Exercice** : libellé, début, fin, statut (ouvert, clôturé).
- **Subvention** : bailleur, objet, montant accordé, dates, statut ; liens vers opérations.
- **Bilan publié** : exercice, données agrégées (JSON figé FR/AR), publié par, le, mention provisoire.

### Success Criteria

- **SC-001** : Le bilan de l'AG est produit en moins de 5 minutes, sans tableur à côté.
- **SC-002** : Totaux du bilan = totaux de la caisse sur la période (test automatisé).
- **SC-003** : Le HTML public de la section Transparence ne contient aucun nom de donateur non consentant (test automatisé).

### Contexte technique (pour /speckit.plan)

- Module API `rapports` (lecture seule sur `caisse` et `membres` via leurs `api/`), requêtes d'agrégation SQL.
- Excel : Apache POI ; PDF : Thymeleaf + OpenHTMLtoPDF, en français pour la V1.
- Transparence : `GET /api/public/transparence?lang=` lit la table `bilan_publie` (jamais les opérations).
- Site : section `transparence` dans la page d'accueil (SPEC 008), affichée seulement si un bilan est publié.

## SPEC 015.1 — Créer et suivre une subvention

**Spec parente** SPEC 015 (US2, FR-004) · **Branche** `015.1-subvention` · **Priorité** P1 · **Dépend de** 015, 007

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Nouvelle subvention | `BO-Mobile-Subvention-Form` | `BO-PC-Subvention-Form` |
| Fiche d'une subvention | `BO-Mobile-Subvention` | `BO-PC-Subvention` |

### User Scenarios & Testing

**US1 — Enregistrer une subvention (P1, trésorier)**

1. **Quand** j'enregistre bailleur (partenaire lié ou autre), objet FR/AR, montant accordé, période, statut et convention facultative, **alors** la fiche de la subvention s'ouvre.

**US2 — Rendre compte au bailleur (P1)**

1. **Quand** j'ouvre la fiche, **alors** je vois accordé, reçu, dépensé, reste et le pourcentage dépensé, puis les recettes et les dépenses rattachées avec leurs justificatifs numérotés.
2. **Quand** je touche « Rattacher », **alors** je choisis des opérations de la caisse à lier `[NEEDS CLARIFICATION: écran de sélection à dessiner ?]`.
3. **Quand** j'exporte, **alors** j'obtiens le rapport en PDF et en Excel.

### Requirements

- **FR-001** : Un avertissement DOIT s'afficher quand les dépenses rattachées dépassent le montant reçu (SPEC-015/US2.4).

### Contexte technique (pour /speckit.plan)

- Endpoints : `GET|POST /api/admin/subventions`, `GET|PUT /api/admin/subventions/{id}`, `POST …/{id}/operations`, `GET …/{id}/rapport.pdf`, `GET …/{id}/rapport.xlsx`.

## SPEC 015.2 — Publier la transparence

**Spec parente** SPEC 015 (US3, FR-005) · **Branche** `015.2-publier-transparence` · **Priorité** P2 · **Dépend de** 015, 008.1

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Publier ou republier le bilan | `BO-Mobile-Transparence` | `BO-PC-Transparence` |

### User Scenarios & Testing

**US1 — Publier un instantané vérifié (P2, administrateur)**

1. **Quand** j'ouvre « Publier la transparence », **alors** je vois l'exercice, la version en ligne, et ce qui sera publié : ressources, dépenses, part pour les élèves, phrase de résultat.
2. **Quand** je coche les bailleurs et donateurs cités, **alors** seuls ceux qui ont donné leur accord peuvent l'être.
3. **Quand** je confirme, **alors** l'instantané figé remplace le précédent sur le site FR et AR, et la publication est inscrite au journal.

### Requirements

- **FR-001** : Aucun montant individuel de don NE DOIT être publié.

### Contexte technique (pour /speckit.plan)

- Endpoints : `GET /api/admin/transparence/brouillon?exercice=`, `POST /api/admin/transparence/publier` (écrit `bilan_publie`).

## SPEC 015.3 — Vues détaillées des rapports

**Spec parente** SPEC 015 (US1, FR-001) · **Branche** `015.3-vues-rapports` · **Priorité** P2 · **Dépend de** 015, 011.2

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Synthèse (12 mois, transparence, exports) | `BO-Mobile-Rapports` | `BO-PC-Rapports` |
| Catégories, Subventions, Soldes par compte | sections de `BO-Mobile-Rapports` | onglets de `BO-PC-Rapports-Categories` |

### User Scenarios & Testing

**US1 — Expliquer un total à l’assemblée générale (P2, trésorier)** *Test indépendant* : pour 2025-2026, la somme des catégories de recettes et celle des dépenses sont égales aux totaux de l’en-tête.

1. **Quand** j’ouvre « Catégories », **alors** je vois chaque recette et dépense avec son montant et sa part du total ; je peux filtrer par type.
2. **Quand** j’ouvre « Subventions », **alors** je vois reçu, dépensé et reste par bailleur, et j’accède au détail (SPEC 015.1).
3. **Quand** j’ouvre « Soldes par compte », **alors** je vois le solde de début, les entrées, les sorties et le solde de fin de chaque compte.

### Requirements

- **FR-001** : Les parts DOIVENT être calculées séparément pour les recettes et pour les dépenses.
- **FR-002** : Le bilan de l’AG DOIT être accessible depuis toutes les vues, une seule fois par écran.

### Contexte technique (pour /speckit.plan)

- `GET /api/admin/rapports/{exercice}/categories`, `…/subventions`, `…/soldes` ; routes `/admin/rapports?vue=`.

### SPEC 021 — Cartes de membre vérifiables

**Branche** `021-cartes-membre` · **Priorité** P2 du module Finances · **Dépend de** 001, 003, 014, 008

### Maquettes de référence

Les deux versions ont la même priorité (constitution, principe 2). Sources : `docs/design/sources/<nom>.dc.html`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Carte d'un membre (aperçu, envoi, révocation) | `BO-Mobile-Carte` | `BO-PC-Cartes` (panneau de droite) |
| Liste des cartes et impression par lot | `BO-Mobile-Cartes` | `BO-PC-Cartes` |
| Carte imprimée et image (recto, verso) | `Carte-Membre` | `Carte-Membre` |
| Page publique de vérification | `Site-Verification` | `Site-Verification-Desktop` |

La carte a un format unique (85,6 × 54 mm, format carte bancaire) : la même maquette `Carte-Membre` sert au PDF et à l'image.

Specs enfants (écrans détaillés à part) : SPEC 021.1 (Révoquer ou réémettre une carte), SPEC 021.2 (Photo de la carte de membre).

#### User Scenarios & Testing

**US1 — Générer la carte d'un membre à jour (P1 de la spec, trésorier)** *Test indépendant* : pour un membre à jour de sa cotisation 2026-2027, générer la carte ; le PDF contient le recto et le verso, et le QR code ouvre une page « Carte valide ».

1. **Quand** j'ouvre la fiche d'un membre à jour (ou exempté) pour l'exercice en cours, **alors** je vois l'aperçu de sa carte et le bouton « Générer la carte ». J'y accède par « Cartes de membre » (menu Finances) ou depuis le registre des cotisations.
2. **Quand** je génère la carte, **alors** elle reçoit un numéro de membre permanent (`CJD-0042`), un code de vérification unique (`K7QF-3M9P-X2TA`), une date de fin de validité (fin de l'exercice, 31 août), et je peux la télécharger en PDF ou en image.
3. **Quand** le membre est en retard ou partiel, **alors** le bouton est désactivé avec la raison (« Cotisation d'octobre due : 500 MRU ») et un lien vers l'encaissement (SPEC 014).
4. **Quand** le membre n'a pas de photo, **alors** la carte affiche ses initiales ; je peux ajouter une photo (recadrage 4:5) en cliquant sur la carte (SPEC 021.2).

**US2 — Remettre la carte (P1 de la spec)**

1. **Quand** je touche « Envoyer sur WhatsApp » au téléphone, **alors** le partage du téléphone s'ouvre avec l'image de la carte (recto et verso) et un message prérempli dans la langue du membre.
2. **Quand** je clique « Envoyer sur WhatsApp » sur ordinateur, **alors** l'image est téléchargée et WhatsApp Web s'ouvre sur la conversation du membre avec le message prérempli.
3. **Quand** je sélectionne plusieurs membres et choisis « Imprimer une planche », **alors** un PDF A4 de 10 cartes par page est produit (rectos, puis versos dans l'ordre miroir pour l'impression recto-verso), avec traits de coupe.

**US3 — Vérifier une carte (P1 de la spec, toute personne)** *Test indépendant* : scanner le QR d'une carte valide, d'une carte expirée et d'une carte révoquée avec l'appareil photo d'un téléphone ; chaque cas affiche le bon statut.

1. **Quand** je scanne le QR code d'une carte valide, **alors** la page de vérification du site affiche « Carte valide », la photo, le nom tel qu'il figure sur la carte, le numéro de membre, la catégorie et « valable jusqu'au 31 août 2027 ».
2. **Quand** la carte est expirée, révoquée ou remplacée, **alors** la page affiche clairement « Carte expirée », « Carte révoquée » ou « Carte remplacée par une carte plus récente », sans photo.
3. **Quand** je n'ai pas de QR lisible, **alors** je saisis le code imprimé au verso sur la page `/verifier` et j'obtiens le même résultat.
4. **Quand** le code n'existe pas, **alors** la page affiche « Carte introuvable » et invite à contacter le club.

**US4 — Révoquer ou remplacer une carte (P1, administrateur)**

1. **Quand** je révoque une carte avec un motif (perdue, départ du club, erreur), **alors** le prochain scan affiche « Carte révoquée ».
2. **Quand** je réémets la carte d'un membre (carte perdue, changement de photo), **alors** une nouvelle carte avec un nouveau code est créée et l'ancienne passe « Remplacée ».
3. **Quand** un membre passe « Ancien » (SPEC 014), **alors** sa carte active est révoquée automatiquement avec le motif « Départ du club ».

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

## SPEC 021.1 — Révoquer ou réémettre une carte

**Spec parente** SPEC 021 (US4, FR-008) · **Branche** `021.1-revocation-reemission` · **Priorité** P1 · **Dépend de** 021

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Révoquer (motif obligatoire) | feuille dans `BO-Mobile-Carte` | confirmation dans la fiche de `BO-PC-Cartes` |
| Réémettre | feuille dans `BO-Mobile-Carte` | confirmation dans la fiche de `BO-PC-Cartes` |

### User Scenarios & Testing

**US1 — Réagir à une carte perdue (P1)**

1. **Quand** je touche « Révoquer », **alors** je choisis un motif (perdue ou volée, membre exclu ou démissionnaire, erreur) ; au prochain scan, la page affiche « Carte révoquée ».
2. **Quand** je touche « Réémettre », **alors** une nouvelle carte est créée avec un nouveau code ; l'ancienne affiche « Carte remplacée » ; le numéro de membre ne change pas.

### Requirements

- **FR-001** : La révocation DOIT être réservée aux administrateurs ; la réémission aux trésoriers et administrateurs (SPEC-021/FR-008).

### Contexte technique (pour /speckit.plan)

- Réutilise `POST /api/admin/cartes/{id}/revoquer` (`{ motif, precision }`) et `POST …/{id}/reemettre`.

## SPEC 021.2 — Photo de la carte de membre

**Spec parente** SPEC 021 (US1, scénario 4) · **Branche** `021.2-photo-carte` · **Priorité** P2 · **Dépend de** 021, 003.1

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Ajouter ou modifier la photo | `BO-Mobile-Carte` avec `PhotoMembre` (appareil photo ou galerie) | clic sur la photo dans la fiche de `BO-PC-Cartes`, puis recadrage |

### User Scenarios & Testing

**US1 — Mettre la photo d’un membre sur sa carte (P2, trésorier)** *Test indépendant* : sur une carte sans photo, cliquer « Ajouter une photo », cadrer ; la carte et la liste affichent la photo.

1. **Étant donné** un membre sans photo, **alors** l’emplacement de la carte affiche « Ajouter une photo ».
2. **Quand** je clique sur une photo existante, **alors** le recadrage s’ouvre au format 4:5 avec la carte entière en aperçu.
3. **Quand** je retire la photo, **alors** la carte affiche les initiales ; je peux annuler pendant 8 secondes.

### Edge Cases

- Carte déjà imprimée : elle reste valable avec l’ancienne photo ; le code de vérification ne change pas.

### Requirements

- **FR-001** : Changer la photo NE DOIT PAS créer de nouvelle carte ni de nouveau code `[NEEDS CLARIFICATION: SPEC-021/US4.2 citait « changement de photo » comme motif de réémission]`.
- **FR-002** : La photo DOIT rester dans l’espace privé (SPEC-021/FR-010).

### Contexte technique (pour /speckit.plan)

- `PUT|DELETE /api/admin/membres/{id}/photo` ; recadrage par `cjd-recadrage` (SPEC 003.1), PDF et PNG régénérés à la demande.

## 6. Points ouverts consolidés

35 points sont à trancher par le bureau avant ou pendant `/speckit.clarify` ; chaque spec avance d'ici là avec l'hypothèse indiquée.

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
| 17 | 013 | Seuil de validation des dépenses | 5 000 MRU |
| 18 | 013 | Validation a priori ou a posteriori | A posteriori |
| 19 | 013 | Dons en nature | Hors V1 |
| 20 | 013 | Reçu en arabe | Français seulement en V1 |
| 21 | 014 | Périodicité et montants des cotisations | `[À CONFIRMER]` par le bureau |
| 22 | 015 | Exercice : année scolaire ou civile | Année scolaire |
| 23 | 021 | Carte invalidée si la cotisation n'est plus à jour après la génération | Non : alerte au trésorier, la carte reste valide jusqu'au 31 août |
| 24 | 021 | Carte dans Google Wallet / Apple Wallet | Hors V1 : PDF, planche A4 et image WhatsApp |
| 25 | 021 | Contact du club imprimé au verso | [TÉLÉPHONE DU CLUB] |
| 26 | 001.3 | Rôles personnalisables plus tard | Non : trois rôles fixes en V1 |
| 27 | 007.1 / 014.1 | /api/admin/membres sert au bureau et au registre | Renommer celui du bureau en /api/admin/bureau |
| 28 | 008.1 | Qui relit les textes arabes du site | [À DÉSIGNER] |
| 29 | 013.3 | Bloquer la clôture tant qu'une opération du mois est « À valider » | Non : avertissement seulement |
| 30 | 015.1 | Écran de sélection pour « Rattacher » des opérations à une subvention | Liste filtrable avec cases à cocher, à dessiner |
| 31 | 013.4 | Dépense qui rendrait un compte négatif : bloquer ou demander confirmation | Bloquer, comme dans la maquette |
| 32 | 010.2 | Photo obligatoire pour publier une actualité | Oui |
| 33 | 021.2 | Changer la photo oblige-t-il à réémettre la carte | Non : même code, carte à retélécharger |
| 34 | 005, 006 | Limites des maquettes : 4 résultats dans le constat, 3 chiffres par action | Retenues |
| 35 | 006, 006.3 | Publier une action sans version arabe (SPEC-006/FR-003 et SC-002 l’interdisent, la maquette l’autorise avec un avertissement) | Autorisé : l’action est masquée sur le site arabe |

## 7. Traçabilité maquettes → specs

Chaque [spec a ses écrans mobile et desktop (détail dans sa section « Maquettes de référence »)](https://claude.ai/artifact/YFL9PSt9dtQCKgJ1QmHkz4).

| Spec | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| 001 | `BO-Mobile-Connexion` | `BO-PC-Connexion` |
| 001.1 | `BO-Mobile-MotDePasse` | `BO-PC-MotDePasse` |
| 001.2 | `BO-Mobile-Compte` (depuis Plus) | `BO-PC-Compte` (menu Réglages) |
| 001.3 | `BO-Mobile-Utilisateurs` | `BO-PC-Utilisateurs`, `BO-PC-Utilisateurs-Roles` |
| 002 | `BO-Mobile-Parametres` | `BO-PC-Parametres` |
| 003 | Sélecteur dans `BO-Mobile-Action`, `BO-Mobile-Actualite`, `BO-Mobile-Page` | Sélecteur dans `BO-PC-Action`, `BO-PC-Actualite`, `BO-PC-Page` |
| 003.1 | `BO-Mobile-Recadrage`, `BO-Mobile-Action-Recadrage`, `PhotoMembre` | `BO-PC-Recadrage`, `BO-PC-Page-Recadrage`, `BO-PC-Action-Recadrage` |
| 004 | `BO-Mobile-Page`, `Main` / `Mobile-AR` | `BO-PC-Page`, `Desktop` / `Desktop-AR` |
| 004.1 | `Site-Apercu` | `Site-Apercu-Desktop` |
| 005 | `BO-Mobile-Constat`, `Main` / `Mobile-AR` | `BO-PC-Constat`, `Desktop` / `Desktop-AR` |
| 006 | `BO-Mobile-Actions`, `BO-Mobile-Action`, `Main` / `Mobile-AR` | `BO-PC-Actions`, `BO-PC-Action`, `Desktop` / `Desktop-AR` |
| 006.1 | `BO-Mobile-Actions` (onglet Actions) | `BO-PC-Actions` |
| 006.2 | `BO-Mobile-Action-Historique` ; feuille dans `BO-Mobile-Action` | `BO-PC-Action-Historique` ; fiche de `BO-PC-Actions` |
| 006.3 | `BO-Mobile-Action`, `BO-Mobile-Actions` | `BO-PC-Action` ; panneau de `BO-PC-Actions` |
| 007 | `BO-Mobile-Bureau`, `Main` / `Mobile-AR` | `BO-PC-Bureau`, `Desktop` / `Desktop-AR` |
| 007.1 | `BO-Mobile-Bureau-Membre`, `BO-Mobile-Anciens` | `BO-PC-Bureau-Membre`, `BO-PC-Anciens` |
| 007.2 | `BO-Mobile-Bureau-Partenaire` ; onglet Partenaires de `BO-Mobile-Bureau` (feuille d'édition FR / AR) | `BO-PC-Bureau-Partenaire`, `BO-PC-Bureau` |
| 008 | `Main`, `Mobile-AR` | `Desktop`, `Desktop-AR` |
| 008.1 | `Site-Actualites-AR`, `Site-Article-AR`, `Site-Transparence-AR`, `Site-Verification-AR` | `Site-Actualites-Desktop-AR`, `Site-Article-Desktop-AR`, `Site-Transparence-Desktop-AR`, `Site-Verification-Desktop-AR` |
| 008.2 | `Site-Maintenance` | `Site-Maintenance-Desktop` |
| 008.3 | `Main`, `Mobile-AR` (#actions) | `Desktop`, `Desktop-AR` (#actions) |
| 009 | `BO-Mobile-Messages`, `BO-Mobile-Message`, contact dans `Main` | `BO-PC-Messages`, contact dans `Desktop` |
| 010 | `BO-Mobile-Actualites`, `BO-Mobile-Actualite`, `Site-Actualites`, `Site-Article` | `BO-PC-Actualites`, `BO-PC-Actualite`, `Site-Actualites-Desktop`, `Site-Article-Desktop` |
| 010.1 | `Site-404` | `Site-404-Desktop` |
| 010.2 | `BO-Mobile-Actualite`, `BO-Mobile-Actualites` | `BO-PC-Actualite`, `BO-PC-Actualites` |
| 011 | `BO-Mobile-Accueil`, `BO-Mobile-Plus`, `BoTabbar` | `BO-PC-Accueil`, `BoSidebar`, `BoSidebar-Reduit`, `BO-PC-Caisse-Reduit` |
| 011.1 | `BO-Mobile-Journal` (depuis Plus) | `BO-PC-Journal` (menu Réglages) |
| 011.2 | Listes en cartes : `BO-Mobile-Registre`, `BO-Mobile-Caisse`… | `BO-PC-Registre`, `BO-PC-Caisse`, `BO-PC-Journal`, `BO-PC-Validation`, `BO-PC-Cartes`, `BO-PC-Bureau-Membre`, `BO-PC-Caisse-Reduit` |
| 011.3 | `BO-Mobile-Page`, `BO-Mobile-Parametres`, `BO-Mobile-Bureau-Membre` | `BO-PC-Page`, `BO-PC-Parametres`, `BO-PC-Bareme`, `BO-PC-Bureau-Membre`, `BO-PC-Bureau-Partenaire` |
| 012 | — | — |
| 013 | `BO-Mobile-Caisse`, `BO-Mobile-Operation`, `BO-Mobile-Validation` | `BO-PC-Caisse`, `BO-PC-Operation`, `BO-PC-Recette`, `BO-PC-Transfert`, `BO-PC-Validation` |
| 013.1 | `BO-Mobile-Operation-Detail` | `BO-PC-Operation-Detail` |
| 013.2 | `BO-Mobile-Justificatif` | `BO-PC-Justificatif` (dans la fiche) |
| 013.3 | `BO-Mobile-Cloture` | `BO-PC-Cloture` |
| 013.4 | `BO-Mobile-Operation` (types Recette, Transfert, Dépense) | `BO-PC-Recette`, `BO-PC-Transfert`, `BO-PC-Operation` |
| 014 | `BO-Mobile-Cotisations`, `BO-Mobile-Encaissement` | `BO-PC-Cotisations`, `BO-PC-Encaissement` |
| 014.1 | `BO-Mobile-Registre` (depuis Plus), `BO-Mobile-Membre` | `BO-PC-Registre` (liste et fiche à droite) |
| 014.2 | `BO-Mobile-Bareme` | `BO-PC-Bareme` |
| 014.3 | `BO-Mobile-Relance` | `BO-PC-Relance` (liste des retards et message) |
| 014.4 | `BO-Mobile-Membre`, `BO-Mobile-Encaissement`, `BO-Mobile-Relance` | fiche de `BO-PC-Cotisations` et de `BO-PC-Registre` ; `BO-PC-Encaissement`, `BO-PC-Relance` |
| 015 | `BO-Mobile-Rapports`, `Site-Transparence` | `BO-PC-Rapports`, `Site-Transparence-Desktop` |
| 015.1 | `BO-Mobile-Subvention-Form`, `BO-Mobile-Subvention` | `BO-PC-Subvention-Form`, `BO-PC-Subvention` |
| 015.2 | `BO-Mobile-Transparence` | `BO-PC-Transparence` |
| 015.3 | `BO-Mobile-Rapports` | `BO-PC-Rapports`, `BO-PC-Rapports-Categories` |
| 021 | `BO-Mobile-Cartes`, `BO-Mobile-Carte`, `Carte-Membre`, `Site-Verification` | `BO-PC-Cartes`, `Carte-Membre`, `Site-Verification-Desktop` |
| 021.1 | feuilles « Révoquer » et « Réémettre » dans `BO-Mobile-Carte` | confirmations dans la fiche de `BO-PC-Cartes` |
| 021.2 | `BO-Mobile-Carte` avec `PhotoMembre` | photo dans la fiche de `BO-PC-Cartes`, puis recadrage |
