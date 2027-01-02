# Feature Specification: Déploiement automatique en recette à chaque fusion sur main

**Feature Branch**: `024-deploiement-recette`

**Created**: 2026-12-12

**Status**: Draft

**Input**: User description: "deployer en staging quand le on merge sur main"

**Écart assumé** : la SPEC 012 et la spec technique (§15, risque 10) écartaient un environnement de recette permanent
en V1. Cette spec revient sur ce choix à la demande du développeur. Elle complète la SPEC 012 sans la modifier : la mise
en production reste déclenchée par une étiquette de version, après relecture et fusion.

## Clarifications

### Session 2026-12-14

Réponses prises par l'assistant (option recommandée, CLAUDE.md « Autonomie ») :

- Q: Une fusion qui ne touche que la documentation ou les specs est-elle déployée en recette ? → A: Non : les tests et le
  déploiement sont omis ; la recette reste sur la version précédente, identique en comportement.
- Q: Comment les données de démonstration arrivent-elles en recette ? → A: Par le mécanisme de la SPEC 025 (migrations
  de démonstration au démarrage, mode démonstration actif en recette) ; aucun script lancé par la chaîne de déploiement.
- Q: Quelle est la « version précédente » vers laquelle la recette revient en cas d'échec, et que devient la base ? →
  A: Le dernier commit déployé avec succès en recette ; la base n'est pas restaurée : une migration en échec ne laisse
  aucune trace (transaction unique), une migration réussie reste et l'ancienne version doit la supporter (compatibilité
  N-1, `base-de-donnees.md`).
- Q: La recette est-elle hébergée sur le même VPS que la production ? → A: Oui, confirmé par le développeur ; pas de
  VPS distinct.
- Q: Quelle adresse pour la recette ? → A: Un sous-domaine du domaine de production, `recette.<domaine>` (confirmé par
  le développeur) ; le domaine principal est celui de la SPEC 012.
- Q: Le délai de 15 minutes inclut-il les tests complets, qui prennent aujourd'hui 19 à 23 minutes sur `main` ? → A: Non :
  le délai court à partir de la fin des tests verts sur `main` ; la recette sert la version 10 minutes au plus après
  (analyse du 2026-12-14).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Chaque fusion sur main part en recette (Priority: P1)

Le développeur fusionne une pull request sur `main`. Sans autre geste, la version fusionnée passe les tests puis est
installée sur l'environnement de recette. Le développeur et le bureau peuvent la regarder sur l'adresse de recette avant
qu'une version ne parte en production.

**Why this priority**: c'est la demande elle-même. Sans elle, on ne voit une fusion qu'en local ou en production.

**Independent Test**: fusionner un changement visible sur `main`, puis ouvrir l'adresse de recette. Le changement y est
visible, et la page d'état de la recette indique la référence du commit fusionné.

**Acceptance Scenarios**:

1. **Given** une pull request verte, **When** elle est fusionnée sur `main`, **Then** la recette sert cette version au
   plus 10 minutes après la fin des tests verts, sans action manuelle.
2. **Given** une fusion dont les tests échouent sur `main`, **When** la chaîne s'exécute, **Then** rien n'est installé
   en recette et la version précédente reste en ligne.
3. **Given** deux fusions rapprochées, **When** la seconde arrive pendant le déploiement de la première, **Then** les
   déploiements ne se chevauchent pas et la recette finit sur la version la plus récente.
4. **Given** une version qui ne démarre pas ou dont la migration de base échoue en recette, **When** le déploiement
   s'exécute, **Then** la recette revient à la version précédente et le développeur est alerté.
5. **Given** un commit poussé sur une autre branche que `main`, ou une pull request ouverte, **When** la chaîne
   s'exécute, **Then** rien n'est déployé en recette.

---

### User Story 2 - La recette est isolée de la production (Priority: P1)

La recette ne contient aucune donnée réelle et ne peut ni écrire en production, ni envoyer un e-mail à une vraie
personne, ni être trouvée par un moteur de recherche ou un visiteur.

**Why this priority**: la recette est déployée sans relecture humaine à chaque fusion. Sans isolement, une erreur
toucherait les membres ou les données du club (données personnelles, caisse).

**Independent Test**: depuis un navigateur sans identifiants, ouvrir l'adresse de recette (accès refusé). Avec les
identifiants : demander un lien de connexion (l'e-mail arrive dans la boîte de capture, pas chez le destinataire), et
vérifier qu'aucun nom de membre réel n'apparaît.

**Acceptance Scenarios**:

1. **Given** un visiteur sans identifiants de recette, **When** il ouvre une page de la recette, **Then** l'accès est
   refusé.
2. **Given** la recette en ligne, **When** un robot d'indexation la visite, **Then** elle est marquée « ne pas
   indexer ».
3. **Given** une action qui envoie un e-mail en recette (lien magique, formulaire de contact), **When** elle s'exécute,
   **Then** le message est capturé et n'est remis à aucune adresse réelle.
4. **Given** la recette, **When** on liste ses données, **Then** on ne trouve que les données de démonstration
   (SPEC 020), jamais une donnée issue de la production ; **exception (SPEC 038)** : les données réelles du club,
   chargées à la main depuis les classeurs du bureau, remplacent alors le registre et la caisse de démonstration.
5. **Given** la recette, **When** elle démarre ou est redéployée, **Then** elle n'utilise ni les secrets, ni la base, ni
   les volumes de médias et de sauvegarde de la production.
6. **Given** un déploiement en recette, **When** il s'exécute ou échoue, **Then** la production n'est ni redémarrée ni
   ralentie de façon perceptible.

---

### User Story 3 - Remettre la recette à zéro (Priority: P3)

Le développeur peut, d'un geste, remettre la recette dans un état connu : base vidée puis rechargée avec les données de
démonstration.

**Why this priority**: utile pour une démonstration au bureau, mais la recette reste utilisable sans.

**Independent Test**: modifier un contenu en recette, déclencher la remise à zéro, constater que le contenu de
démonstration est revenu.

**Acceptance Scenarios**:

1. **Given** une recette modifiée à la main, **When** le développeur déclenche la remise à zéro, **Then** la recette
   repart des seules données de démonstration, sur la version actuellement déployée.

### Edge Cases

- La migration d'une nouvelle version échoue sur la base de recette : retour à la version précédente, alerte (US1-4).
- Le serveur de recette est injoignable au moment du déploiement : la chaîne échoue de façon visible, rien n'est
  modifié en production, la fusion n'est pas annulée.
- Une fusion qui ne touche que la documentation ou les specs : tests et déploiement omis, la recette garde la version
  précédente (FR-015).
- Échec après une migration réussie (contrôle de santé) : la version précédente redémarre sur la base migrée, sans
  restauration (FR-004, compatibilité N-1).
- Le certificat HTTPS du sous-domaine de recette : obtenu et renouvelé automatiquement comme celui de la production.
- Les images produites pour la recette ne doivent jamais pouvoir être prises pour une version de production (FR-008 de
  la SPEC 012 : une version publiée n'est jamais réécrite).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Chaque fusion sur `main` MUST déclencher, sans action manuelle, les tests complets puis le déploiement en
  recette de ce commit exact.
- **FR-002**: Le déploiement en recette MUST NOT avoir lieu si un test échoue, ni pour un commit qui n'est pas sur
  `main`.
- **FR-003**: Les déploiements en recette MUST être exécutés un par un ; une fusion arrivée pendant un déploiement
  remplace celles qui attendent encore, de sorte que la recette finit sur le dernier commit de `main`.
- **FR-004**: Un déploiement en recette en échec (démarrage, migration, contrôle de santé) MUST ramener la recette au
  dernier commit déployé avec succès, sans restaurer la base, et alerter le développeur par le canal d'alerte de la SPEC 012.
- **FR-005**: Les versions déployées en recette MUST être identifiées par leur commit et MUST NOT porter un numéro de
  version de production `X.Y.Z` ni le remplacer.
- **FR-006**: La recette MUST afficher, sur une page ou un point d'état accessible avec les identifiants de recette, la
  référence du commit qu'elle sert.
- **FR-007**: Tout accès à la recette MUST exiger des identifiants propres à la recette.
- **FR-008**: Toutes les pages de la recette MUST être marquées « ne pas indexer ».
- **FR-009**: Tous les e-mails émis par la recette MUST être capturés et MUST NOT être remis à une adresse réelle.
- **FR-010**: La recette MUST contenir uniquement les données de démonstration de la SPEC 020 ; aucune copie de données
  de production n'y est chargée. **Exception (SPEC 038)** : les membres, cotisations et opérations réels du club peuvent y
  être chargés par `infra/import-staging.sh`, sur décision du développeur ; jamais par la chaîne de déploiement.
- **FR-011**: La recette MUST avoir sa propre base, ses propres volumes, ses propres secrets et son propre fichier de
  variables, distincts de ceux de la production.
- **FR-012**: Un déploiement en recette MUST NOT redémarrer, arrêter ni modifier un service de production.
- **FR-013**: Le développeur MUST pouvoir déclencher à la demande une remise à zéro de la recette (base vidée, données
  de démonstration rechargées).
- **FR-014**: La recette n'est pas sauvegardée : elle MUST NOT apparaître dans les sauvegardes, la copie hors serveur ni
  la supervision de disponibilité de la production (sauf l'alerte d'échec de FR-004).
- **FR-015**: Une fusion dont les fichiers modifiés sont tous de la documentation ou des specs MUST NOT déclencher de
  déploiement en recette.

### Key Entities

- **Environnement de recette** : instance complète du site et du backoffice (adresse, base, volumes, secrets, boîte de
  capture des e-mails), distincte de la production.
- **Version de recette** : le résultat d'un commit de `main`, identifié par sa référence de commit ; remplacée à chaque
  fusion, jamais promue telle quelle en production.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 10 minutes au plus entre la fin des tests verts sur `main` et la nouvelle version servie en recette,
  pour 9 fusions sur 10.
- **SC-002**: 100 % des fusions sur `main` aux tests verts arrivent en recette sans intervention manuelle.
- **SC-003**: 0 e-mail remis à une adresse réelle depuis la recette, et 0 donnée de production présente en recette (les
  données réelles de la SPEC 038 viennent des classeurs du bureau, pas de la production).
- **SC-004**: 0 indisponibilité de la production causée par un déploiement en recette.
- **SC-005**: Un déploiement en recette en échec laisse la version précédente en ligne et alerte le développeur dans les
  5 minutes.

## Assumptions

- **Hébergement** : la recette tourne sur le même VPS que la production, sous un sous-domaine `recette.<domaine>`
  (spec technique §14). Confirmé par le développeur le 2026-12-14. Les limites de ressources de la recette protègent
  la production (US2-6) ; la mémoire disponible est contrôlée avant l'activation (runbook).
- **Données** : données de démonstration (SPEC 020) plutôt que la copie anonymisée de la production proposée par la spec
  technique §14 : aucune donnée personnelle ne quitte la production, pas d'outil d'anonymisation à maintenir. Le
  chargement suit la SPEC 025 : migrations de démonstration au démarrage, sans doublon ni écrasement des saisies faites
  en recette entre deux fusions ; la remise à zéro (FR-013) est celle de la SPEC 025 (FR-011).
- **Protection** : identifiants communs partagés par le développeur et le bureau (mot de passe au niveau du proxy).
- **E-mail** : boîte de capture de type Mailpit, consultable avec les identifiants de recette (spec technique §14).
- **Déclencheur** : « fusion sur `main` » = tout nouveau commit sur `main` (une pull request fusionnée ; la protection
  de `main` interdit les pushs directs).
- **Alerte** : même canal que la SPEC 012 (`[À CONFIRMER]` dans celle-ci).
- **Remise à zéro** : déclenchée à la main depuis la plateforme d'intégration continue.

## Dependencies

- SPEC 012 (chaîne de publication, script de déploiement, proxy HTTPS, canal d'alerte) ; SPEC 020 (données de
  démonstration, garde-fou « jamais en production ») ; SPEC 025 (chargement des données de démonstration au démarrage) ; ADR-0004 (messagerie : la recette n'utilise pas le serveur de
  messagerie de production).

## Out of Scope

- Environnements de prévisualisation par pull request.
- Copie, même anonymisée, des données de production en recette.
- Promotion automatique de la recette vers la production : la production reste déclenchée par une étiquette (SPEC 012).
- Tests automatisés de bout en bout exécutés contre la recette après déploiement.
