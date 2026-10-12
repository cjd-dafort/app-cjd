# Feature Specification: Bureau et partenaires

**Feature Branch**: `007-bureau-partenaires`

**Created**: 2026-10-12

**Status**: Draft

**Input**: User description: "docs/specs-input/007-bureau-partenaires/spec-input.md (SPEC 007 — priorité P1, dépend des SPEC 001 et 003)"

## Maquettes de référence

Les deux versions ont la même priorité (constitution, principe II). Source primaire : artifact de maquettes, planches `project/<nom>.dc.html` (lues le 2026-10-12).

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Bureau actuel, anciens membres | `BO-Mobile-Bureau` (onglet « Bureau ») | `BO-PC-Bureau` (carte « Bureau actuel ») |
| Partenaires | `BO-Mobile-Bureau` (onglet « Partenaires ») | `BO-PC-Bureau` (carte « Partenaires ») |
| Textes « Devenir partenaire » | *(pas de planche — voir Hypothèses)* | `BO-PC-Bureau` (carte « Textes … ») |
| Formulaires membre et partenaire | *(pas de planche — voir Hypothèses)* | *(pas de planche — voir Hypothèses)* |
| « L'équipe » et « Ils nous accompagnent » sur le site (FR / AR) | `Main`, `Mobile-AR` (sections `#equipe`, partenaires) | `Desktop`, `Desktop-AR` |

## Clarifications

### Session 2026-10-12

Réponses prises par défaut (appuyées sur la spec fonctionnelle et la maquette) ; réexaminables par le bureau.

- Q: Faut-il une graphie arabe des noms de membres ? → A: Non : un seul champ « nom », identique dans les deux langues (les noms propres ne sont pas traduits), comme le montre la maquette (nom unique, fonction FR et AR).
- Q: Le cycle Enregistrer / Aperçu / Publier des SPEC 004 à 006 s'applique-t-il ? → A: Non : FR-002 de la spec fonctionnelle et le bandeau de la maquette (« Les changements sont publiés immédiatement ») imposent une publication immédiate, sans brouillon.
- Q: « Archiver » un membre ou un partenaire ? → A: Membre : statut « Ancien » (retiré du site, conservé dans « Anciens membres », réversible). Partenaire : bascule « visible » à non (retiré du site, conservé dans la liste).
- Q: Nombre maximal de membres et de partenaires ? → A: Pas de limite métier ; l'affichage est prévu pour une vingtaine de membres actifs et une vingtaine de partenaires visibles.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Gérer les membres du bureau (Priority: P1)

Un éditeur ou un administrateur ajoute, modifie, réordonne et passe en « Ancien » les membres du bureau, au téléphone comme sur ordinateur.

**Why this priority**: le bureau change chaque année et l'équipe affichée doit refléter la réalité ; c'est le besoin principal de l'écran.

**Independent Test**: ajouter un membre avec portrait, fonction FR et AR ; il apparaît dans « L'équipe » du site, dans les deux langues.

**Acceptance Scenarios**:

1. **Given** l'onglet « Bureau » (mobile) ou la carte « Bureau actuel » (ordinateur), **When** je choisis « Ajouter un membre » et saisis nom, fonction FR, fonction AR et portrait, **Then** le membre apparaît en dernier dans « L'équipe » du site, FR et AR, dans la minute.
2. **Given** un formulaire sans nom ou sans fonction FR, **When** j'enregistre, **Then** l'erreur s'affiche sur le champ et rien n'est enregistré.
3. **Given** la liste des membres actifs, **When** je réordonne (glisser-déposer sur ordinateur ; maintien d'une ligne, ou boutons « Monter » / « Descendre » au toucher et au clavier), **Then** l'ordre du site suit.
4. **Given** un membre actif, **When** je le passe en « Ancien », **Then** il disparaît du site et figure dans « Anciens membres (n) » ; je peux le remettre « Actif » (il reprend la dernière place).
5. **Given** un membre sans portrait, **When** le site l'affiche, **Then** ses initiales apparaissent sur fond bleu.
6. **Given** un portrait téléversé ou choisi dans la médiathèque (SPEC 003), **When** il n'est pas carré, **Then** il est affiché en 1:1, recadré au centre, sans déformation.

---

### User Story 2 - Gérer les partenaires (Priority: P1)

Un éditeur ou un administrateur ajoute, modifie, réordonne et masque les partenaires dont les logos apparaissent dans « Ils nous accompagnent ».

**Why this priority**: les logos des partenaires sont la reconnaissance publique de leur soutien.

**Independent Test**: ajouter un partenaire avec logo et lien ; son logo apparaît sur le site et mène au lien.

**Acceptance Scenarios**:

1. **Given** l'onglet « Partenaires » ou la carte « Partenaires », **When** j'ajoute un partenaire (nom, logo, lien facultatif), **Then** son logo apparaît dans « Ils nous accompagnent », en dernier, dans la minute.
2. **Given** un partenaire sans lien, **When** le site l'affiche, **Then** le logo n'est pas cliquable.
3. **Given** un partenaire avec lien, **When** un visiteur clique son logo, **Then** le lien s'ouvre dans un nouvel onglet, sans transmettre l'origine du site.
4. **Given** un partenaire, **When** je le passe à « visible : non », **Then** il disparaît du site mais reste dans la liste ; la liste indique « Pas de lien » ou le lien, et « Masqué ».
5. **Given** un lien saisi, **When** il n'est pas une adresse `http` ou `https` valide, **Then** l'enregistrement est refusé avec l'erreur sur le champ.
6. **Given** un logo, **When** je le choisis, **Then** il est affiché en entier (sans rognage) ; l'écran rappelle « Logo PNG ou SVG sur fond transparent, carré de préférence ».

---

### User Story 3 - Textes « Devenir partenaire » (Priority: P2)

Un administrateur modifie le titre et le texte, FR et AR, des quatre publics de la section « Devenir partenaire » : grand public et diaspora, ONG et bailleurs de fonds, entreprises privées, institutions publiques.

**Why this priority**: ces textes changent rarement ; c'est un réglage réservé aux administrateurs.

**Independent Test**: modifier le texte FR du public « Entreprises privées » ; la carte correspondante du site change.

**Acceptance Scenarios**:

1. **Given** les quatre publics listés, **When** je modifie le titre ou le texte FR/AR d'un public et j'enregistre, **Then** la carte correspondante du site change dans la minute.
2. **Given** un éditeur (non administrateur), **When** il ouvre l'écran, **Then** les textes sont visibles en lecture seule, sans bouton de modification.
3. **Given** les publics, **Then** il n'existe pas de moyen d'en ajouter, d'en supprimer ou de les réordonner : les quatre lignes sont fixes.
4. **Given** un public dont le titre ou le texte AR est vide, **When** le site AR l'affiche, **Then** le champ vide n'est pas affiché (jamais de repli sur le français) ; l'écran signale « AR incomplet ».

---

### User Story 4 - Retrouver et supprimer (Priority: P2)

Un administrateur supprime définitivement un membre ou un partenaire ; un éditeur ne peut qu'archiver.

**Why this priority**: évite de perdre l'historique par erreur tout en permettant de corriger une saisie erronée.

**Independent Test**: en tant qu'éditeur, aucun bouton « Supprimer » ; en tant qu'administrateur, la suppression demande une confirmation puis retire l'élément.

**Acceptance Scenarios**:

1. **Given** un éditeur, **When** il ouvre un membre ou un partenaire, **Then** aucune action de suppression n'est proposée et l'API la refuse.
2. **Given** un administrateur, **When** il choisit « Supprimer », **Then** une confirmation nomme l'élément ; après confirmation il disparaît du site et des listes.
3. **Given** un administrateur, **When** il ouvre « Anciens membres (n) », **Then** il retrouve les membres archivés, peut les remettre « Actif » ou les supprimer.

---

### Edge Cases

- **Membre sans portrait** : initiales (première lettre du prénom et du nom) sur fond bleu.
- **Nom identique en FR et AR** : un seul champ « nom », non traduit.
- **Fonction AR vide** : avertissement à l'enregistrement, sans blocage ; sur le site AR, la fonction n'est pas affichée (jamais de repli sur le français). La fonction FR est obligatoire.
- **Aucun membre actif / aucun partenaire visible** : la section correspondante du site affiche un repère `[À CONFIRMER]` plutôt qu'une liste inventée.
- **Modifications simultanées** : la seconde personne à enregistrer reçoit « Cet élément a été modifié par <prénom nom> à <hh:mm>. Recharger ? » ; rien n'est écrasé.
- **Réordonnancement simultané** : l'ordre appliqué est celui du dernier enregistrement ; aucun membre n'est perdu ni dupliqué.
- **Textes trop longs** : au-delà de la limite (nom 80, fonction 80, nom de partenaire 80, lien 300, titre de public 80, texte de public 300), le compteur passe au rouge et l'enregistrement est refusé.
- **Texte contenant du balisage** : affiché comme texte brut ; caractères de contrôle et caractères invisibles d'inversion du sens d'écriture refusés.
- **Portrait ou logo supprimé de la médiathèque** : refusé tant qu'il est utilisé (règle SPEC 003) ; le site n'affiche jamais d'image cassée.
- **Texte alternatif** : le portrait a pour alternative le nom du membre ; le logo, le nom du partenaire (jamais vide).
- **Suppression définitive** : administrateur seulement (interface et API).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Les éditeurs et administrateurs DOIVENT pouvoir ajouter, modifier, réordonner et archiver membres et partenaires ; seuls les administrateurs DOIVENT pouvoir les supprimer définitivement (interface et API). Un visiteur non connecté DOIT être refusé.
- **FR-002**: Les changements DOIVENT être publiés immédiatement sur le site (au plus 60 secondes), sans brouillon ni aperçu ; l'écran DOIT l'indiquer (« Les changements sont publiés immédiatement sur le site »).
- **FR-003**: Un membre DOIT avoir : nom (unique, non traduit), fonction FR, fonction AR, portrait facultatif (affiché en 1:1), statut (`ACTIF` ou `ANCIEN`), ordre. L'enregistrement DOIT exiger le nom et la fonction FR.
- **FR-004**: Un partenaire DOIT avoir : nom, logo, lien facultatif, ordre, visible (oui/non). L'enregistrement DOIT exiger le nom et le logo.
- **FR-005**: Les quatre publics « Devenir partenaire » (grand public et diaspora, ONG et bailleurs de fonds, entreprises privées, institutions publiques) DOIVENT avoir chacun : clé fixe, titre FR/AR, texte FR/AR. Seuls les administrateurs DOIVENT pouvoir les modifier ; les éditeurs les voient en lecture seule. On NE DOIT PAS pouvoir en ajouter ni en supprimer.
- **FR-006**: L'utilisateur DOIT pouvoir réordonner membres actifs et partenaires par glisser-déposer sur ordinateur, et par maintien d'une ligne ou boutons « Monter » / « Descendre » au toucher et au clavier ; l'ordre s'applique au site immédiatement.
- **FR-007**: Passer un membre en « Ancien » DOIT le retirer du site en le conservant dans « Anciens membres (n) » ; il DOIT pouvoir être remis « Actif » (dernière place). Passer un partenaire à « visible : non » DOIT le retirer du site en le conservant dans la liste.
- **FR-008**: Le lien d'un partenaire DOIT être une adresse `http` ou `https` valide, sinon refusé ; sans lien, le logo NE DOIT PAS être cliquable ; avec lien, il s'ouvre dans un nouvel onglet sans transmission de l'origine.
- **FR-009**: Le système DOIT détecter les modifications concurrentes : un enregistrement sur une version périmée DOIT être refusé avec un message nommant l'auteur et l'heure, et proposant de recharger.
- **FR-010**: Un texte dépassant la limite de son champ DOIT être refusé, avec un compteur de caractères visible ; l'enregistrement DOIT être atomique et afficher chaque erreur à côté de son champ sans perte du reste de la saisie.
- **FR-011**: Les textes DOIVENT être affichés comme du texte brut ; les caractères de contrôle et d'inversion invisible du sens d'écriture DOIVENT être refusés.
- **FR-012**: Le portrait et le logo DOIVENT être choisis dans la médiathèque ou téléversés (SPEC 003), avec ses règles de format et de poids.
- **FR-013**: Le site public DOIT afficher « L'équipe » (membres actifs, dans l'ordre : portrait ou initiales, nom, fonction dans la langue demandée) et « Ils nous accompagnent » (partenaires visibles, dans l'ordre), ainsi que les quatre cartes « Devenir partenaire » dans la langue demandée. Un champ vide dans la langue affichée NE DOIT PAS être remplacé par l'autre langue.
- **FR-014**: L'écran DOIT proposer, mobile et ordinateur : la liste des membres actifs, celle des anciens membres, celle des partenaires et celle des quatre publics, avec un lien « Voir sur le site » sur ordinateur.
- **FR-015**: La suppression définitive DOIT demander une confirmation nommant l'élément.

### Key Entities *(include if feature involves data)*

- **Membre du bureau** : nom, fonction FR/AR, portrait facultatif, statut (actif / ancien), ordre, auteur et date de dernière modification.
- **Partenaire** : nom, logo, lien facultatif, ordre, visible, auteur et date de dernière modification.
- **Public cible** : 4 lignes fixes ; clé, titre FR/AR, texte FR/AR.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Lors d'un changement de bureau, l'administrateur met à jour l'équipe complète (6 membres : anciens passés en « Ancien », nouveaux ajoutés, ordre fixé) en moins de 10 minutes.
- **SC-002**: Un ajout, archivage ou réordonnancement est visible sur le site au plus 60 secondes après l'enregistrement.
- **SC-003**: Tout le parcours (liste, ajout, modification, réordonnancement, archivage) est réalisable au téléphone (390 px) comme sur ordinateur (1440 px), sans défilement horizontal de 360 à 1920 px, et au clavier seul.
- **SC-004**: 100 % des tentatives de suppression par un éditeur ou un visiteur non connecté sont refusées.
- **SC-005**: Le site n'affiche jamais de texte français dans une page arabe (ni l'inverse) à la place d'un champ vide.

## Assumptions

- **Maquette incomplète** : les planches ne montrent que les listes. Les formulaires d'ajout et de modification (membre, partenaire, public) et l'édition des publics au téléphone n'ont pas de planche ; ils sont construits avec les composants de `web/projects/ui` et les motifs des écrans voisins (Action, Page, Paramètres), et signalés à corriger dans la maquette.
- La publication immédiate (FR-002) ne passe pas par le cycle brouillon / aperçu des SPEC 004 à 006.
- Les textes de la maquette (noms, fonctions, textes des publics) sont des exemples ; aucune donnée réelle n'est inventée : un champ manquant s'affiche en `[À CONFIRMER]`. Le texte de la carte « Grand public et diaspora » mentionne des moyens de don : à ne reprendre qu'après confirmation.
- Le sélecteur de portrait et de logo réutilise la médiathèque de la SPEC 003 ; les rôles (éditeur, administrateur) viennent de la SPEC 001.
- Le journal d'audit éventuel suit les règles de la SPEC 001 (auteur et date de dernière modification affichés).
