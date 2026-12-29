# Feature Specification: Modifier une action avec aperçu en direct

**Feature Branch**: `006.3-editer-action-pc`

**Created**: 2026-12-27

**Status**: Clarifiée

**Input**: `docs/specs-input/006.3-editer-action-pc/spec-input.md` (enfant de la SPEC 006, US1 à US4 ; priorité P1 ; dépend des SPEC 006, 003.1 et 011.3).

## Maquettes de référence *(mandatory for UI features)*

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Éditeur d'une action (textes FR / AR, statut, photo, aperçu de la carte) | `BO-Mobile-Action` | `BO-PC-Action` (vue « éditeur ») |
| Fiche d'une action (à la une, ordre, historique, suppression) | `BO-Mobile-Actions` puis `BO-Mobile-Action` | panneau de `BO-PC-Actions` |

Planches lues dans l'artifact le 2026-12-27. Les textes et chiffres dessinés sont des exemples, jamais recopiés.

## Existant réutilisé

La SPEC 006 a livré la saisie, le cycle Enregistrer / Aperçu / Publier, l'ordre et la mise en avant ; la 003.1 le
recadrage ; la 006.2 l'historique et la suppression. Cette spec sépare la **fiche** (réglages) de l'**éditeur**
(contenu), ajoute l'aperçu en direct, remplace les résultats « admis / total » par des chiffres libres et permet de
publier sans version arabe.

## Clarifications

### Session 2026-12-27

Réponses prises par défaut, appuyées sur la spec fonctionnelle, l'entrée de spec ou les planches.

- Q: Publier sans version arabe ? → A: Oui (point ouvert n° 35, réponse par défaut) : l'action est masquée sur le site
  arabe. Remplace SPEC-006/FR-003 et SC-002 pour le titre arabe.
- Q: Quand la version arabe est-elle « incomplète » au point de ne pas être publiée ? → A: Quand le titre arabe est vide,
  ou la description arabe est vide alors que la description française est remplie (`BO-PC-Action` et US1-5). La planche
  mobile, qui annonce une carte sans description, est un écart. Un lieu, une mention ou un libellé arabe vide reste
  simplement non affiché (SPEC-006/FR-015).
- Q: Combien de chiffres ? → A: 3 au plus (point ouvert n° 34, « Retenues »), au lieu de 4.
- Q: Que deviennent les résultats « 11 admis sur 34 » déjà saisis ? → A: Ils deviennent le chiffre « 11 / 34 », même
  libellé ; « 23 sur 23 » devient « 23 », comme le site l'affichait. Rien n'est perdu, historique compris.
- Q: Mention et chiffres ensemble ? → A: Les deux s'affichent (planches) ; la mention n'est plus remplacée par les chiffres.
- Q: Choisir « Brouillon » pour une action en ligne la retire-t-elle du site ? → A: Non : la version de travail est
  enregistrée et le site garde la version publiée (SPEC-006/FR-004). « Dépublier » reste l'action explicite.
- Q: La mise à la une passe-t-elle par « Publier » ? → A: Depuis la fiche, non : réglage appliqué directement, comme
  l'ordre. Pour un brouillon, elle prend effet à la publication. Dans l'éditeur du téléphone, l'interrupteur suit le
  cycle de publication (planche mobile).
- Q: « Date affichée » en texte libre (planche PC) ou date ? → A: Date (planche mobile et SPEC-006) ; l'année scolaire et
  le tri en dépendent. Écart signalé.

### Session 2026-12-29 (vérification de maquette)

- Q: Écarts avec les planches dans le backoffice ? → A: Suivre la planche : « Enregistrer sans publier », encart « Modifications non publiées / Publier » sur la fiche, fiche à 348 px, barre d'onglets masquée dans l'éditeur au téléphone.
- Q: Pastille « À la une » sur la photo du site ? → A: Dans cette spec (la mise en page du grand format reste à la SPEC 008.3).
- Q: Polices du site dans le backoffice ? → A: Ticket à part.
- Non repris : le bouton « ⋯ » de `BO-Mobile-Action`, sans contenu sur la planche.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Écrire une action et la voir comme sur le site (Priority: P1)

L'éditeur modifie une action et voit la carte du site changer pendant la saisie.

**Why this priority**: c'est le contenu le plus souvent mis à jour ; l'aperçu évite de publier pour vérifier.

**Independent Test**: ouvrir une action, changer le titre ; la carte d'aperçu change pendant la saisie ; publier ; le site suit.

**Acceptance Scenarios**:

1. **Given** la fiche d'une action, **When** je clique « Modifier », **Then** l'éditeur s'ouvre sur cette action, avec ses textes, sa photo et son statut. Au téléphone, toucher l'action dans la liste ouvre directement l'éditeur.
2. **Given** l'éditeur, **When** je saisis un texte, **Then** l'aperçu montre la carte du site dans la langue en cours (FR ou AR).
3. **Given** l'éditeur sur ordinateur, **When** je choisis « Brouillon », **Then** le bouton devient « Enregistrer le brouillon » ; avec « Publié », « Publier » (jamais en ligne) ou « Publier les modifications » (déjà en ligne). Au téléphone, les deux boutons « Enregistrer » et « Publier » sont présents (planche).
4. **Given** un titre, une description, une photo ou la description de la photo qui manque en français, **Then** la publication est bloquée et la raison s'affiche à côté du bouton.
5. **Given** une version arabe incomplète, **Then** un avertissement précise qu'elle ne sera pas publiée ; la version française peut l'être et l'action n'apparaît pas sur le site arabe.

### User Story 2 - Ajouter une mention et des chiffres sur la carte (Priority: P2)

**Why this priority**: les chiffres prouvent l'effet de l'action, sans se limiter aux examens.

**Independent Test**: saisir une mention et « 34 — candidats », publier ; la carte du site montre les deux.

**Acceptance Scenarios**:

1. **Given** l'éditeur, **When** je saisis une mention courte, **Then** elle apparaît en bas de la carte, dans l'aperçu puis sur le site.
2. **Given** l'éditeur, **When** je saisis jusqu'à trois chiffres avec leur libellé FR et AR, **Then** ils apparaissent sur la carte ; un quatrième est refusé.

### User Story 3 - Mettre une action à la une (Priority: P2)

**Why this priority**: valorise l'action la plus marquante de l'année.

**Independent Test**: dans une année où une action est à la une, activer « Mettre en avant » sur une autre ; elle passe en tête, la première redevient une carte normale.

**Acceptance Scenarios**:

1. **Given** la fiche d'une action en ligne, **When** j'active « Mettre en avant », **Then** elle passe en tête de son année, en grand format.
2. **Given** une autre action déjà à la une cette année-là, **Then** la fiche nomme celle qui sera remplacée, avant l'activation ; après, elle redevient une carte normale.

### Edge Cases

- **Nouvelle action fermée sans enregistrer** : elle n'est pas créée ; une saisie en cours demande d'abord confirmation.
- **Quitter avec une saisie non enregistrée** (Fermer, menu, retour du navigateur) : « Quitter sans enregistrer ? », « Des modifications ne sont pas enregistrées. » ; « Continuer » garde la saisie, « Abandonner » quitte (garde commune de la SPEC 011.3).
- **Action déplacée dans une autre année** : elle quitte la une de l'ancienne année ; elle ne prend la une de la nouvelle année que si celle-ci est libre.
- **« Publier » depuis la fiche avec un manque en français** : l'éditeur s'ouvre et dit ce qui manque ; rien n'est publié.
- **Mise à la une d'une action modifiée ailleurs entre-temps** : refusée, avec l'auteur et l'heure (SPEC-006/FR-006).
- **Action en ligne à quatre chiffres** (règle précédente) : elle reste affichée ; au prochain enregistrement il faut en retirer un.
- **Action déjà en ligne sans description arabe** : elle disparaît du site arabe tant que la description n'est pas complétée ; la liste la signale « AR incomplet ».
- **Chiffre sans libellé, ou libellé sans chiffre** : signalé sur le champ ; une ligne entièrement vide est ignorée.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Il DOIT y avoir au plus une action à la une par année scolaire ; en choisir une autre remplace la précédente en une seule opération, inscrite au journal.
- **FR-002**: Une action DOIT pouvoir porter 0 à 3 chiffres (valeur de 15 caractères au plus, libellé FR, libellé AR) et une mention courte FR / AR, affichés ensemble.
- **FR-003**: L'aperçu DOIT utiliser le même composant que le site public.
- **FR-004**: « Publier » depuis la fiche DOIT ouvrir l'éditeur si un élément français obligatoire manque.
- **FR-005**: La publication DOIT exiger en français le titre, la description, la photo et sa description ; elle NE DOIT PAS exiger l'arabe. L'API applique la même règle que l'écran.
- **FR-006**: Une action dont la version arabe est incomplète (voir Clarifications) NE DOIT PAS apparaître sur le site arabe, et l'écran DOIT le dire avant la publication.
- **FR-007**: Un bouton principal désactivé DOIT avoir sa raison écrite à côté (« Titre manquant », « Description manquante », « Photo manquante », « Description de la photo manquante », « Aucune modification »).
- **FR-008**: Quitter l'éditeur avec une saisie non enregistrée DOIT demander confirmation.
- **FR-009**: Les résultats déjà saisis DOIVENT être conservés, y compris dans l'historique des versions.
- **FR-010**: Seuls les éditeurs et administrateurs DOIVENT pouvoir régler la une ; un visiteur ou un autre rôle est refusé.
- **FR-011**: Sur ordinateur, l'éditeur DOIT tenir dans l'écran sans défilement de page de 1180 × 760 à 1920 × 1080 (les colonnes défilent à l'intérieur) ; au téléphone, le défilement est normal.

### Key Entities

- **Chiffre d'une action** : valeur courte affichée telle quelle, libellé FR / AR, ordre (0 à 2). Remplace « admis / total ».
- **Action à la une** : réglage unique par année scolaire.

## Success Criteria *(mandatory)*

- **SC-001**: L'aperçu reflète la saisie en moins d'une seconde.
- **SC-002**: 0 action publiée sans titre, description ou photo en français après la livraison (contrôle à la publication).
- **SC-003**: 0 carte sans titre sur le site arabe.
- **SC-004**: 0 année scolaire avec deux actions à la une.
- **SC-005**: 100 % des résultats saisis avant la livraison restent affichés avec la même valeur et le même libellé.

## Assumptions

- La **SPEC 011.3** (modèle commun de saisie), livrée pendant cette spec, fournit la garde de sortie et son message. La raison à côté du bouton reste celle de FR-007. « Annuler » pendant 8 secondes n'est pas repris ici : il relève des lots de vues.
- La liste en tableau de `BO-PC-Actions` relève de la **SPEC 011.2** : la liste actuelle reste, la fiche prend la place du panneau.
- La mise en page du grand format sur le site relève de la **SPEC 008.3** ; le rendu actuel est conservé.
- Les libellés d'interface du backoffice sont en français ; les champs arabes gardent leur libellé arabe au téléphone et sur ordinateur (planches).
