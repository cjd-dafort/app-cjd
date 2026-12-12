# Feature Specification: Consignes Claude unifiées (un seul CLAUDE.md, règles rangées, règles dures bloquantes)

**Feature Branch**: `023-consignes-unifiees`

**Created**: 2026-12-12

**Status**: Draft

**Input**: User description: « Il existe plusieurs fichiers CLAUDE.md dans le projet : il faut les fusionner en un seul, créer des règles dures comme hooks, et ranger les règles par groupe dans des fichiers de convention / règles. »

> Spec d'outillage du dépôt : elle ne touche ni le site public ni le backoffice. Aucune maquette n'est donc requise
> (section « Maquettes de référence » sans objet).

## Contexte

| Constat (12/12/2026) | Conséquence |
|---|---|
| 4 fichiers de consignes : racine (73 lignes), `api/` (38), `web/` (44), `infra/` (10) | Point d'entrée flou ; une règle peut être lue ou non selon le dossier ouvert |
| Doublons : identifiants en anglais (racine, api, web), RTL (racine, web), maquette (racine, web), secrets (racine, infra) | Formulations divergentes ; risque qu'une mise à jour n'en touche qu'une |
| Règles « dures » seulement écrites : utilitaires physiques `ml-*`/`mr-*`…, couleur en dur, clé de traduction FR sans AR, `infra/.env` | Contournables par oubli ; détectées tard (revue, CI) |
| 2 règles réellement bloquées par le garde-fou d'édition existant : fichiers secrets, migration Flyway déjà commitée | Le mécanisme existe et fonctionne : il suffit de l'étendre |

Acteurs : **le développeur** (qui maintient les consignes) et **l'assistant de code** (qui les lit et les applique).

## Clarifications

### Session 2026-12-12

Réponses prises par l'assistant (option recommandée, règles d'autonomie du projet) :

- Q: Quels outils d'écriture les garde-fous surveillent-ils ? → A: Les écritures et modifications de fichiers par l'assistant (création, remplacement, édition) ; les écritures passant par le shell ne sont pas analysées (la CI reste le filet).
- Q: Quels projets et fichiers sont visés par les règles RTL et couleur ? → A: Les trois projets front (`site`, `admin`, `ui`), fichiers de styles, gabarits et composants ; exemptés : fichier des jetons de design, styles globaux de thème qui définissent les jetons, SVG, page de maintenance générée, tests.
- Q: Où vit le tableau de traçabilité (FR-004) ? → A: Dans le dossier de la spec (`specs/023-consignes-unifiees/`), livré avec la spec ; il n'est pas chargé par l'assistant.
- Q: Le blocage FR/AR compare-t-il seulement les clés, ou aussi les valeurs vides ? → A: Les clés seulement (présence de chaque clé dans les deux dictionnaires) ; une valeur vide n'est pas bloquée.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Une règle mécanique ne peut plus être enfreinte (Priority: P1)

L'assistant (ou le développeur via l'assistant) tente d'écrire un fichier qui viole une règle vérifiable
mécaniquement : l'écriture est refusée sur-le-champ, avec un message qui nomme la règle, le fichier de règles où
elle est décrite, et la correction attendue.

**Why this priority**: c'est le gain le plus concret : une erreur qui coûtait une revue ou un échec de CI est
arrêtée avant d'exister. Les deux garde-fous actuels prouvent que le principe est accepté.

**Independent Test**: tenter, pour chaque règle dure du catalogue (FR-010), une écriture fautive puis une écriture
correcte ; la première est refusée avec le bon message, la seconde passe.

**Acceptance Scenarios**:

1. **Given** un composant du site, **When** l'assistant y ajoute `ml-4`, **Then** l'écriture est refusée et le
   message propose `ms-4` et cite la règle RTL.
2. **Given** le dictionnaire FR du site, **When** l'assistant y ajoute une clé absente du dictionnaire AR, **Then**
   l'écriture est refusée et le message demande d'ajouter la clé AR (la même modification couvrant les deux fichiers
   successivement reste possible : voir Edge Cases).
3. **Given** un fichier de styles d'écran, **When** l'assistant y écrit une couleur hexadécimale, **Then** l'écriture
   est refusée et le message renvoie aux jetons de design.
4. **Given** le fichier de secrets de l'infrastructure, **When** l'assistant tente de l'écrire, **Then** l'écriture
   est refusée (comme la lecture l'est déjà).
5. **Given** une écriture conforme, **When** l'assistant l'effectue, **Then** aucun garde-fou ne l'interrompt et
   aucun message n'apparaît.
6. **Given** les deux règles déjà bloquées (secrets, migration commitée), **When** on les éprouve, **Then** elles
   restent bloquées à l'identique (non-régression).

---

### User Story 2 - Un seul point d'entrée pour les consignes (Priority: P2)

Le développeur ouvre le dépôt et trouve un unique fichier de consignes à la racine, court, qui présente le projet,
les sources de vérité, le déroulé Spec Kit, les commandes, l'autonomie accordée, et l'index des fichiers de règles.
Les fichiers de consignes de `api/`, `web/` et `infra/` n'existent plus.

**Why this priority**: supprime l'ambiguïté « quelle version fait foi » ; nécessaire pour que les règles rangées
(US3) aient un seul index.

**Independent Test**: lister les fichiers de consignes du dépôt (un seul) ; vérifier, grâce au tableau de
traçabilité, que chaque règle des quatre anciens fichiers a un nouvel emplacement.

**Acceptance Scenarios**:

1. **Given** le dépôt après la spec, **When** on cherche les fichiers de consignes, **Then** il n'en existe qu'un,
   à la racine.
2. **Given** le tableau de traçabilité, **When** on reprend chaque règle des quatre anciens fichiers, **Then** elle
   figure à un emplacement unique (fichier de consignes, fichier de règles, ou garde-fou), sans doublon.
3. **Given** le fichier de consignes unique, **When** on le lit, **Then** il tient en 100 lignes au plus et pointe
   vers chaque fichier de règles avec une phrase sur son contenu.

---

### User Story 3 - Les règles rangées par thème, chargées quand elles servent (Priority: P3)

Les règles détaillées sont rangées dans des fichiers par thème. Quand l'assistant travaille sur une partie du
dépôt (API, front, infrastructure, base de données), il reçoit les règles de ce thème, et pas celles des autres.

**Why this priority**: améliore la pertinence et réduit le bruit ; dépend de US2 (l'index).

**Independent Test**: dans une nouvelle session, modifier un fichier de l'API puis un fichier du front ; vérifier
que les règles API, puis front, ont été chargées, et que les règles transverses le sont toujours.

**Acceptance Scenarios**:

1. **Given** les fichiers de règles, **When** on les liste, **Then** on trouve les groupes : conventions, bilingue et
   RTL, maquette et design, API, base de données, front, infrastructure et sécurité, qualité et revues.
2. **Given** une session qui ne touche que l'API, **When** l'assistant édite un contrôleur, **Then** les règles API et
   les règles transverses s'appliquent ; les règles propres au front ne sont pas chargées.
3. **Given** une règle devenue garde-fou (US1), **When** on la lit dans son fichier de règles, **Then** elle porte la
   mention « (hook) » et le nom du garde-fou.

---

### Edge Cases

- **Clé FR et AR ajoutées en deux écritures successives** : la première écriture (FR seule) ne doit pas bloquer
  indéfiniment. Hypothèse retenue : la cohérence FR/AR est contrôlée à l'écriture du **second** dictionnaire et en
  fin de tâche ; l'écriture du FR seul émet un avertissement non bloquant rappelant d'ajouter l'AR.
- **Faux positifs RTL** : `left`/`right` dans un texte, une clé de traduction, un nom de variable ou une URL ne doit
  pas bloquer ; seules les classes utilitaires et propriétés CSS physiques sont visées.
- **Surcharges `ltr:` / `rtl:`** (ajout après revue) : une variante explicite d'un sens (ex. icône directionnelle)
  n'est pas bloquée. Les motifs RTL couvrent aussi le préfixe `!`, les coins (`rounded-tl…`), `float-left/right`,
  `clear-*`, `scroll-m*`/`scroll-p*` et les propriétés CSS `*-left-*` / `border-*-left-radius`.
- **Couleur hexadécimale légitime** : le fichier des jetons de design (et les styles de thème qui définissent les
  jetons), les icônes SVG, la page de maintenance générée et les tests sont exemptés.
- **Code SSR (`window`, `document`…)** : trop de formes légitimes pour bloquer ; avertissement seulement.
- **Fichier hors périmètre** (documentation, specs, tests e2e) : les garde-fous ne s'y appliquent pas, sauf secrets.
- **Garde-fou en panne** (erreur interne, entrée illisible) : il laisse passer et signale l'erreur, pour ne jamais
  bloquer tout le travail ; la CI reste le filet.
- **Références aux anciens fichiers** : la constitution (« Guide d'exécution »), l'agent `revue-a11y-rtl`,
  `web/README.md` et `docs/demarrage.md` citent les fichiers supprimés ; ils doivent pointer vers les nouveaux.

## Requirements *(mandatory)*

### Functional Requirements

**Fichier de consignes unique (US2)**

- **FR-001**: Le dépôt DOIT contenir un seul fichier de consignes pour l'assistant, à la racine.
- **FR-002**: Ce fichier DOIT contenir : présentation du projet, sources de vérité, déroulé Spec Kit, commandes,
  règles d'autonomie et de confirmation, et l'index des fichiers de règles ; il DOIT tenir en 100 lignes au plus.
- **FR-003**: Les fichiers de consignes de `api/`, `web/` et `infra/` DOIVENT être supprimés après migration de leur
  contenu.
- **FR-004**: La spec DOIT livrer un tableau de traçabilité : chaque règle des quatre anciens fichiers → son nouvel
  emplacement unique (ou « supprimée, doublon de … »). Aucune règle ne disparaît sans mention.
- **FR-005**: Toute référence aux anciens fichiers (constitution, agents de revue, README, guide de démarrage) DOIT
  pointer vers le nouvel emplacement. La modification de la constitution (une ligne : « Guide d'exécution ») reste
  soumise à la confirmation du développeur, conformément aux règles du projet.

**Règles rangées par thème (US3)**

- **FR-006**: Les règles détaillées DOIVENT être rangées en fichiers par thème : conventions (langue du code,
  glossaire, commits, nommage des tests, dépendances), bilingue et RTL, maquette et design (artifact, jetons,
  composants réutilisables), API, base de données, front, infrastructure et sécurité, qualité et revues
  (mobile/desktop, tests par scénario, revues avant PR).
- **FR-007**: Chaque fichier thématique propre à une partie du dépôt DOIT n'être chargé que lorsque l'assistant
  travaille sur cette partie ; les fichiers transverses (conventions, qualité et revues) sont toujours chargés.
- **FR-008**: Chaque règle DOIT apparaître dans un seul fichier ; un autre fichier qui en a besoin y renvoie.
- **FR-009**: Une règle appliquée par un garde-fou DOIT porter la mention « (hook) » et le nom de ce garde-fou.

**Règles dures (US1)**

- **FR-010**: Les règles suivantes DOIVENT bloquer l'écriture fautive :
  1. utilitaires ou propriétés CSS physiques (`ml-*`, `mr-*`, `pl-*`, `pr-*`, `left-*`, `right-*`, `text-left`,
     `text-right`, `margin-left`, `margin-right`, `padding-left`, `padding-right`) dans le code des projets front ;
  2. couleur hexadécimale en dur dans le code des projets front, hors fichier des jetons et exemptions (Edge Cases) ;
  3. dictionnaire de traduction du site dont les clés FR et AR divergent (comparaison des clés seules) (au second dictionnaire, voir Edge Cases) ;
  4. écriture du fichier de secrets de l'infrastructure (la lecture est déjà refusée) ;
  5. (existant, conservé) fichiers de secrets et clés ; migration Flyway déjà commitée.
- **FR-011**: Les règles suivantes DOIVENT produire un avertissement non bloquant : accès direct à `window`,
  `document` ou `localStorage` dans le site rendu côté serveur ; clé FR ajoutée sans AR (première écriture).
- **FR-012**: Chaque refus DOIT indiquer : la règle enfreinte, le fichier de règles qui la décrit, la ligne ou le
  motif fautif, et la correction attendue.
- **FR-019**: Les garde-fous s'appliquent aux créations et modifications de fichiers faites par l'assistant ; les écritures par le shell ne sont pas analysées. La portée front couvre `site`, `admin` et `ui`.
- **FR-013**: Les garde-fous DOIVENT étendre le mécanisme existant plutôt que d'en créer un parallèle, et ne pas
  ralentir une écriture de plus de 0,5 s (SC-006).
- **FR-014**: Chaque règle dure DOIT avoir des tests automatisés : au moins un cas refusé et un cas accepté, plus les
  exemptions de la section Edge Cases.
- **FR-015**: En cas d'erreur interne, un garde-fou DOIT laisser passer l'écriture en signalant l'erreur.
- **FR-016**: Les actions déjà soumises à confirmation (déploiement en production, fusion de PR, poussée forcée)
  DOIVENT être listées dans le fichier « infrastructure et sécurité » avec leur mécanisme actuel.

**Périmètre**

- **FR-017**: Aucun fichier de code applicatif (sources de l'API, du site, du backoffice, de l'infrastructure de
  production) n'est modifié par cette spec ; la CI (`.github/workflows/`) est de l'outillage et peut recevoir une étape de tests.
- **FR-018**: Le code existant qui enfreindrait une nouvelle règle dure n'est pas corrigé ici ; la spec livre la
  liste des écarts trouvés (s'il y en a) pour traitement ultérieur. Les garde-fous ne s'appliquent qu'aux nouvelles
  écritures.

### Key Entities

- **Fichier de consignes** : point d'entrée unique ; index des fichiers de règles.
- **Fichier de règles** : un thème, une liste de règles, une portée (parties du dépôt où il s'applique).
- **Règle** : énoncé, justification courte, portée, nature (écrite / garde-fou bloquant / avertissement).
- **Garde-fou** : contrôle automatique à l'écriture, avec ses tests et ses exemptions.
- **Tableau de traçabilité** : ancienne règle → nouvel emplacement.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 1 seul fichier de consignes dans le dépôt (contre 4), de 100 lignes au plus.
- **SC-002**: 100 % des règles des quatre anciens fichiers retrouvées dans le tableau de traçabilité ; 0 règle en
  double après migration.
- **SC-003**: Règles bloquées automatiquement : au moins 6 (contre 2), chacune couverte par des tests qui passent.
- **SC-004**: 100 % des écritures fautives du jeu d'essai refusées ; 0 refus sur le jeu d'écritures conformes
  (dont les exemptions).
- **SC-005** (indicateur d'usage, non testé automatiquement) : Un refus est compris et corrigé dès la tentative suivante dans au moins 9 cas sur 10 (message
  suffisant, sans consulter d'autre document).
- **SC-006**: Le contrôle ajoute moins d'une demi-seconde à une écriture.
- **SC-007**: Build et tests de l'API et du front inchangés (aucun code applicatif touché).

## Assumptions

- Le mécanisme de règles par thème chargées selon les chemins et le mécanisme de garde-fous à l'écriture sont ceux de
  l'outil de code utilisé par le projet (le garde-fou existant en est la preuve) ; le plan en précisera la forme.
- Les sous-agents de revue (`.claude/agents/`) restent en place ; ils sont seulement mis à jour pour pointer vers les
  nouveaux fichiers de règles.
- Les règles déjà contrôlées par la CI (format, tests 401/403, migrations sur base vide, Lighthouse) restent en CI :
  elles ne sont pas vérifiables à l'écriture d'un seul fichier.
- Le Trello n'est mis à jour qu'à partir de `/speckit-clarify` (règle du projet) ; la spec seule n'y touche pas.
- Le tableau de traçabilité est un document de la spec (`specs/023-consignes-unifiees/`), pas un fichier de règles.
