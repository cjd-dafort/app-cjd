# Feature Specification: Données de démonstration chargées par migration de base

**Feature Branch**: `025-donnees-demo-flyway`

**Created**: 2026-12-12

**Status**: Draft

**Input**: User description: "migration de donne see demo vers migration flyway"

**Écart assumé** : la SPEC 020 chargeait les données de démonstration par un script qui appelle l'API d'administration,
et non par une migration Flyway : les photos devaient passer par le module médias et les règles de publication devaient
rester celles de la production. Cette spec revient sur ce choix, comme le prévoyait la spec technique (§14 : « migration
`R__demo.sql` activée en profil `dev` »). Les garanties de la SPEC 020 (contenu, rien d'inventé, jamais en production)
restent dues.

## Clarifications

### Session 2026-12-14

Réponses prises d'office (option recommandée, CLAUDE.md « Autonomie ») ; à revoir si l'une change le périmètre.

- Q: Quand une donnée de démonstration déjà chargée change dans le dépôt, que devient la base au redémarrage ? → A: Rien : chaque lot de démonstration s'applique une seule fois ; corriger un contenu déjà livré passe par un nouveau lot (ou une remise à zéro). Pas de lot rejoué à chaque modification, qui écraserait les saisies à la main (écart assumé avec le `R__demo.sql` de la spec technique §14).
- Q: Où l'historique des lots de démonstration est-il tenu ? → A: Dans un historique distinct de celui des migrations de structure, appliqué après elles ; l'historique de structure est identique en démonstration et en production.
- Q: Sous quels profils le mode démonstration est-il autorisé ? → A: `dev` (local) et `staging` (recette, SPEC 024) ; refusé dès que le profil `prod` est actif.
- Q: Comment se fait la remise à zéro ? → A: En local, suppression du volume de la base de développement ; en recette, le workflow de remise à zéro de la SPEC 024. Aucune remise à zéro n'est exposée dans l'application.
- Q: Un lot de démonstration peut-il ajouter des données à une table que la production remplit déjà ? → A: Oui, mais il n'écrase jamais une ligne existante : en cas de conflit (même identifiant ou même clé naturelle), la ligne existante est conservée.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Un environnement de démonstration démarre déjà rempli (Priority: P1)

Le développeur lance l'application en local, ou la recette démarre (SPEC 024). Sans autre commande, sans compte
administrateur préalable et sans boîte de capture d'e-mails, le site et le backoffice affichent le contenu de la
maquette.

**Why this priority**: c'est le but du changement. Le script actuel suppose une API démarrée, un compte administrateur
et un lien magique lu dans Mailpit : trois étapes fragiles, mal adaptées à un déploiement automatique en recette.

**Independent Test**: sur une base vide, démarrer l'application en mode démonstration, puis ouvrir `/fr`, `/ar` et le
backoffice : le contenu de la maquette est présent, sans avoir lancé de script.

**Acceptance Scenarios**:

1. **Given** une base vide et le mode démonstration actif, **When** l'application démarre, **Then** les contenus de
   FR-003 de la SPEC 020 sont présents, en FR et en AR, et publiés.
2. **Given** une base déjà remplie par un démarrage précédent, **When** l'application redémarre, **Then** aucun
   doublon n'apparaît (même nombre d'actions, de membres, de partenaires et de médias).
3. **Given** des contenus modifiés à la main en démonstration, **When** l'application redémarre sans changement des
   données de démonstration, **Then** les modifications faites à la main sont conservées.
4. **Given** une base remplie, **When** le développeur demande une remise à zéro, **Then** la base est vidée et les
   données de démonstration sont rechargées au démarrage suivant.

---

### User Story 2 - Jamais de données de démonstration en production (Priority: P1)

En production, aucune donnée de démonstration n'est chargée, quelle que soit la configuration oubliée ou mal recopiée.

**Why this priority**: le contenu de la maquette (noms, photos, chiffres) n'est pas le contenu réel du club ; le publier
en production serait une erreur visible du public (constitution, principe V).

**Independent Test**: démarrer l'application avec la configuration de production sur une base vide : aucun contenu de
démonstration n'existe.

**Acceptance Scenarios**:

1. **Given** la configuration de production, **When** l'application démarre, **Then** aucune donnée de démonstration
   n'est chargée.
2. **Given** la configuration de production et une demande explicite du mode démonstration, **When** l'application
   démarre, **Then** elle refuse de démarrer, avec un message clair.
3. **Given** l'historique des migrations de la production, **When** on le consulte, **Then** il ne contient aucune
   migration de démonstration ; ajouter ou retirer des données de démonstration ne bloque jamais une mise en production.

---

### User Story 3 - Les photos de démonstration se comportent comme de vraies photos (Priority: P2)

Les photos de démonstration (actions, portraits, logos, logo du club) s'affichent sur le site dans les mêmes formats
et tailles que les photos téléversées par le backoffice.

**Why this priority**: sans elles, la démonstration affiche des cadres vides ; mais le texte reste utilisable seul.

**Independent Test**: sur une base chargée en démonstration, ouvrir une page d'action et inspecter ses images : toutes
les variantes attendues par le module médias existent et s'affichent.

**Acceptance Scenarios**:

1. **Given** le mode démonstration, **When** l'application démarre sur une base vide, **Then** chaque photo de
   démonstration a toutes ses variantes (formats et tailles de la SPEC 003) et son texte alternatif FR et AR.
2. **Given** une photo de démonstration supprimée à la main, **When** l'application redémarre, **Then** elle n'est pas
   recréée sans remise à zéro (cohérent avec US1-3).

### Edge Cases

- Un contenu de démonstration déjà chargé est corrigé dans le dépôt : il n'est pas réappliqué ; la correction passe par
  un nouveau lot ou une remise à zéro.
- Une nouvelle spec ajoute un contenu (par exemple une nouvelle rubrique) : ses données de démonstration s'ajoutent sans
  rejouer ni dupliquer les précédentes.
- Une migration de structure change une table qui porte des données de démonstration : les données de démonstration
  s'appliquent après la structure et restent valides.
- Le chargement de démonstration échoue (fichier photo manquant, donnée invalide au premier chargement) : le démarrage échoue avec un message
  qui nomme la donnée en cause, et la base reste dans son état précédent.
- Le texte de FR-004 de la SPEC 020 (numéros de don, bénéficiaire, e-mail de réception) : reste vide, repère
  `[À CONFIRMER]`.
- Les tests automatisés : ils n'activent pas le mode démonstration, sauf ceux qui le vérifient.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Les données de démonstration MUST être chargées par le mécanisme de migration de la base, au démarrage
  de l'application, sans commande séparée, sans compte administrateur et sans lecture d'e-mail.
- **FR-002**: Le chargement MUST n'être actif que dans un mode démonstration explicite, autorisé sous les profils
  `dev` (local) et `staging` (recette) ; il est inactif par défaut.
- **FR-003**: Le contenu chargé MUST être celui de la SPEC 020 (FR-003) : paramètres, accroche, constat, actions avec
  photos et résultats, « Qui sommes-nous », bureau, partenaires, textes « Devenir partenaire », messages de test, et les
  données ajoutées depuis (membres, caisse, rapports), en FR et en AR, publiés.
- **FR-004**: Rien d'inventé (SPEC 020, FR-004) : les données absentes de la maquette restent vides et s'affichent en
  `[À CONFIRMER]`.
- **FR-005**: L'application MUST refuser de démarrer si le mode démonstration est demandé alors que le profil `prod`
  est actif.
- **FR-006**: Les migrations de démonstration MUST être séparées des migrations de structure, avec leur propre
  historique, appliqué après la structure, de sorte que l'historique des migrations de la production n'en contienne
  aucune et que l'historique de structure soit le même en démonstration et en production.
- **FR-007**: Un redémarrage MUST NOT dupliquer les données ni écraser les modifications faites à la main ; chaque lot
  de démonstration s'applique une seule fois ; seuls les lots nouveaux depuis le dernier chargement sont appliqués. Un
  lot n'écrase jamais une ligne existante. Corriger un contenu déjà livré passe par un nouveau lot.
- **FR-008**: Les photos de démonstration MUST produire les mêmes variantes, dimensions et textes alternatifs qu'une
  photo téléversée par le backoffice (SPEC 003).
- **FR-009**: Les données chargées MUST respecter les mêmes règles que celles saisies par le backoffice (champs
  obligatoires, publication, cohérence de la caisse) ; un contenu invalide fait échouer le premier
  chargement. Aux démarrages suivants, la base contient aussi des saisies du backoffice : un contenu incomplet est
  signalé dans le journal et MUST NOT empêcher le démarrage (correction du 2026-12-25).
- **FR-010**: Un chargement en échec MUST laisser la base dans son état précédent et nommer la donnée en cause.
- **FR-011**: Le développeur MUST pouvoir remettre l'environnement de démonstration à zéro (base vidée, données
  rechargées au démarrage suivant) : en local par suppression du volume de la base, en recette par le workflow de
  remise à zéro de la SPEC 024 ; aucune remise à zéro n'est exposée dans l'application.
- **FR-012**: Le script `scripts/seed-demo.mjs` MUST être retiré, et la documentation (CLAUDE.md, skill `demo-local`,
  exploitation) MUST désigner le nouveau mode de chargement.

### Key Entities

- **Jeu de données de démonstration** : contenu de la maquette, versionné avec le code, découpé par spec ; jamais
  appliqué en production.
- **Mode démonstration** : réglage d'environnement qui active le chargement ; incompatible avec la configuration de
  production.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Sur base vide, en mode démonstration, `/fr` et `/ar` affichent dès le premier démarrage le même contenu
  qu'après le script de la SPEC 020 (SC-001 de la SPEC 020), sans aucune commande supplémentaire.
- **SC-002**: Mise en place d'un environnement de démonstration réduite à une seule étape (démarrer l'application), au
  lieu de quatre (base, API, compte administrateur, script).
- **SC-003**: Deux démarrages consécutifs laissent le même nombre d'actions, de membres, de partenaires et de médias.
- **SC-004**: 0 donnée de démonstration en production, vérifié par un test qui démarre la configuration de production.
- **SC-005**: 100 % des photos de démonstration ont toutes leurs variantes.

## Assumptions

- **Photos** : les fichiers de démonstration restent dans le dépôt ; le chargement les fait passer par le traitement du
  module médias (variantes) plutôt que d'écrire des variantes figées : c'est l'objection de la SPEC 020, levée ici.
- **Mode démonstration** : activé par un réglage d'environnement (profil ou variable), dans le fichier de variables de
  la recette (SPEC 024) et dans la configuration locale.
- **Compte administrateur** : non créé par la démonstration ; `create-admin` (SPEC 012) reste la seule voie. En local,
  la connexion reste par lien magique lu dans Mailpit.
- **Modifications à la main** : conservées au redémarrage (FR-007) ; la remise à zéro est le moyen de revenir à l'état
  de la maquette.
- **Bases déjà remplies par le script** : non migrées ; on les remet à zéro une fois.

## Dependencies

- SPEC 020 (contenu de démonstration, qu'elle remplace pour le mode de chargement) ; SPEC 003 (variantes des médias) ;
  SPEC 012 (configuration de production, `create-admin`) ; SPEC 024 (recette remplie au démarrage, remise à zéro). La recette tourne sous le profil Spring `staging` (pas `prod`) : la garde de FR-005 doit autoriser le mode démonstration sous `staging` et le refuser sous `prod` (SPEC 024, T008).

## Out of Scope

- Changement du contenu de démonstration lui-même.
- Données de démonstration en production, même temporaires.
- Copie ou anonymisation de données de production.
