# Feature Specification: Constat et résultats

**Feature Branch**: `005-constat-resultats`

**Created**: 2026-10-11

**Status**: Draft

**Input**: User description: "docs/specs-input/005-constat-resultats/spec-input.md (SPEC 005 — priorité P1, dépend de la SPEC 001)"

## Maquettes de référence

Les deux versions ont la même priorité (constitution, principe II). Source primaire : artifact de maquettes, planches `project/<nom>.dc.html`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Édition du constat | `BO-Mobile-Constat` | `BO-PC-Constat` |
| Constat sur le site (FR / AR) | `Main`, `Mobile-AR` (section `#constat`) | `Desktop`, `Desktop-AR` (section `#constat`) |

## Clarifications

### Session 2026-10-11

Réponses prises par défaut (option recommandée, appuyée sur la maquette, la constitution ou la SPEC 004) ; réexaminables par le bureau.

- Q: Un chiffre de départ peut-il aussi être marqué « à confirmer » ? → A: Non. Seuls les résultats portent l'indicateur (maquettes `BO-*-Constat` et spec d'entrée) ; un chiffre de départ inconnu n'est simplement pas saisi.
- Q: Comment s'anime un chiffre de départ dont la valeur est un texte libre ? → A: Si la valeur est un nombre suivi éventuellement d'une unité (`14 %`, `120`), sa partie numérique est comptée de 0 à la valeur ; sinon, ou si la valeur vaut zéro (`0 %`), elle apparaît d'un coup avec un effet d'impact (« slam »), comme sur la maquette.
- Q: Que montre l'aperçu du constat pour les autres sections de la page d'accueil ? → A: Seule la section « Constat » est en version de travail ; l'accroche et les autres sections restent dans leur version publiée.
- Q: Peut-on publier une section sans chiffre de départ ni résultat ? → A: Oui, si le titre et le texte d'explication français sont renseignés ; le site masque alors les blocs vides (FR-014).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Modifier le titre, le texte et les chiffres de départ (Priority: P1)

Un administrateur modifie, en français et en arabe, le titre de la section « Constat », son texte d'explication et les deux grands chiffres de départ (valeur et libellé), puis les met en ligne, au téléphone comme sur ordinateur.

**Why this priority**: le constat est le temps fort qui justifie l'action du club ; ses chiffres doivent pouvoir changer sans intervention technique et sans que le site bouge avant la validation du bureau (constitution, principe VI).

**Independent Test**: passer « 14 % » à « 15 % », publier, voir le grand chiffre du site passer à 15 %.

**Acceptance Scenarios**:

1. **Given** l'écran « Constat et résultats » ouvert, **When** je modifie la valeur ou le libellé FR/AR d'un chiffre de départ et clique « Enregistrer », **Then** la version de travail est sauvegardée et le site public ne change pas.
2. **Given** une version de travail enregistrée, **When** je clique « Publier », **Then** le site affiche le nouveau chiffre en grand, dans la minute.
3. **Given** 2 chiffres de départ, **When** j'essaie d'en ajouter un troisième, **Then** le bouton d'ajout est désactivé avec le message « 2 maximum ».
4. **Given** une version de travail enregistrée, **When** je clique « Aperçu », **Then** j'ouvre la page d'accueil sur la section « Constat » avec la version de travail, sous un bandeau « Aperçu — non publié ».
5. **Given** une version de travail non publiée, **When** un visiteur ouvre le site, **Then** il voit la version publiée, jamais la version de travail.

---

### User Story 2 - Gérer les premiers résultats (Priority: P1)

Un administrateur ajoute, modifie, supprime et réordonne les résultats obtenus (« 11 admis sur 34 ») avec leur libellé en français et en arabe.

**Why this priority**: les résultats sont la preuve de l'efficacité des cours de soutien ; ils évoluent à chaque session d'examen.

**Independent Test**: ajouter « 11 admis sur 34 » avec ses libellés FR/AR, publier, le voir sur le site.

**Acceptance Scenarios**:

1. **Given** l'écran ouvert, **When** j'ajoute un résultat « 11 admis sur 34 » avec libellés FR/AR et publie, **Then** il apparaît sur le site, avec une animation de comptage du nombre d'admis.
2. **Given** plusieurs résultats, **When** je fais glisser un résultat sur ordinateur, ou utilise les boutons « Monter » / « Descendre » (au téléphone, ou au clavier), puis publie, **Then** l'ordre du site suit.
3. **Given** un nombre d'admis supérieur au nombre de candidats, **When** j'enregistre, **Then** l'erreur « Le nombre d'admis ne peut pas dépasser le total » s'affiche à côté du champ et rien n'est enregistré.
4. **Given** 8 résultats, **When** j'essaie d'en ajouter un neuvième, **Then** le bouton d'ajout est désactivé avec le message « 8 maximum ».
5. **Given** un résultat, **When** je le supprime puis publie, **Then** il disparaît du site.

---

### User Story 3 - Signaler un chiffre à confirmer (Priority: P1)

Un administrateur marque un résultat dont le nombre d'admis n'est pas encore officiel, pour le publier sans jamais le présenter comme certain (principe « rien d'inventé »).

**Why this priority**: les résultats d'examen arrivent parfois incomplets ; afficher une valeur plausible comme sûre serait contraire à la constitution (principe V).

**Independent Test**: cocher « À confirmer » sur un résultat 57 / 73, publier, voir « [57] / 73 » sur le site.

**Acceptance Scenarios**:

1. **Given** un résultat, **When** je coche « À confirmer » et publie, **Then** le site affiche son nombre d'admis entre crochets (ex. `[57] / 73`) et sans animation de comptage.
2. **Given** un résultat à confirmer, **When** j'ouvre l'écran, **Then** le résultat est surligné en orange avec le message « Nombre d'admis à confirmer avant publication », et l'en-tête affiche le nombre de chiffres à confirmer (ex. « 1 à confirmer »).
3. **Given** au moins un résultat à confirmer, **When** je clique « Publier », **Then** une confirmation m'avertit et liste les résultats à confirmer ; je peux publier quand même ou annuler.
4. **Given** des résultats à confirmer dans la version publiée, **When** le tableau de bord (SPEC 011) interroge le système, **Then** le nombre de chiffres à confirmer lui est fourni.

---

### User Story 4 - Savoir où en est la section (Priority: P2)

Un administrateur voit si la section en ligne est à jour, qui l'a modifiée en dernier et quand, et si la version arabe est complète.

**Why this priority**: évite de croire qu'un chiffre est en ligne alors qu'il ne l'est pas ; cohérent avec l'accroche (SPEC 004).

**Independent Test**: enregistrer une modification sans publier ; l'écran affiche « Modifications non publiées », la date et l'auteur.

**Acceptance Scenarios**:

1. **Given** une section jamais publiée, **When** j'ouvre l'écran, **Then** l'état affiché est « Brouillon » et un message indique que le site affiche des repères provisoires.
2. **Given** une section publiée sans modification depuis, **When** j'ouvre l'écran, **Then** l'état affiché est « Publié ».
3. **Given** une version de travail différente de la version publiée, **When** j'ouvre l'écran, **Then** l'état affiché est « Modifications non publiées ».
4. **Given** n'importe quel état, **When** j'ouvre l'écran, **Then** la date et l'auteur de la dernière modification sont affichés.
5. **Given** des libellés ou textes arabes vides alors que leur équivalent français est rempli, **When** je clique « Publier », **Then** un avertissement les liste ; je peux confirmer et publier quand même.
6. **Given** un enregistrement ou une publication, **When** il est validé, **Then** une entrée est ajoutée au journal d'activité (auteur, action, horodatage).

---

### Edge Cases

- **Résultat sans libellé AR** : la publication avertit (US4, scénario 5) ; sur le site AR, ce résultat est masqué (point ouvert n° 6 de la spec fonctionnelle).
- **Chiffre de départ sans libellé AR** : même règle que pour un résultat : avertissement à la publication, chiffre masqué sur le site AR.
- **Titre ou texte d'explication AR vide** : avertissement à la publication ; sur le site AR, chaque champ vide affiche son repère provisoire `[À CONFIRMER]`, jamais le texte français (comme pour l'accroche, SPEC 004).
- **Zéro résultat publié** : la sous-section « Les premiers résultats » est masquée sur le site.
- **Zéro chiffre de départ publié** : le bloc des grands chiffres est masqué sur le site.
- **Valeurs** : la valeur d'un chiffre de départ est un texte libre court (ex. `0 %`, `14 %`, `120`), 12 caractères au plus ; les admis et le total d'un résultat sont des entiers positifs ou nuls, avec `0 ≤ admis ≤ total` et un total d'au moins 1.
- **Champs vides d'une ligne** : un chiffre de départ sans valeur, ou un résultat sans admis ou sans total, est refusé à l'enregistrement avec un message sur le champ.
- **Textes trop longs** : au-delà de la limite (titre 140, texte d'explication 600, libellé de chiffre de départ 80, libellé de résultat 160), le compteur passe au rouge et l'enregistrement est refusé.
- **Texte contenant du balisage** : affiché comme du texte brut, jamais interprété ; les caractères de contrôle et les caractères invisibles d'inversion du sens d'écriture sont refusés (comme pour l'accroche).
- **Animations** : si le visiteur a demandé moins d'animations (`prefers-reduced-motion`), les nombres s'affichent directement à leur valeur finale ; sans JavaScript, les valeurs finales sont présentes dans le HTML.
- **Éditeur** : un Éditeur n'a pas accès à l'écran ni aux valeurs de travail (« Accès réservé aux administrateurs »).
- **Modifications simultanées** : si deux administrateurs modifient la version de travail en même temps, l'enregistrement du second est refusé avec un message l'invitant à recharger ; rien n'est écrasé.
- **Aperçu et publication avec saisie non enregistrée** : l'écran enregistre d'abord ; si l'enregistrement est refusé (champ invalide, conflit), l'aperçu ou la publication ne s'ouvre pas et les erreurs s'affichent.
- **Première mise en ligne** : tant que rien n'est publié, le site affiche des repères provisoires `[À CONFIRMER]` à la place du titre et du texte, et masque chiffres et résultats (rien d'inventé).
- **Publication incomplète en français** : la publication est refusée tant que le titre et le texte d'explication français ne sont pas renseignés, ou qu'un chiffre de départ ou un résultat présent n'a pas son libellé français ; l'enregistrement reste possible.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Seul un administrateur DOIT pouvoir consulter et modifier la section « Constat et résultats » dans le backoffice ; un Éditeur ou un visiteur non connecté DOIT être refusé.
- **FR-002**: La section DOIT comporter : un titre FR/AR, un texte d'explication FR/AR, 0 à 2 chiffres de départ (valeur, libellé FR/AR, ordre) et 0 à 8 résultats (admis, total, libellé FR/AR, ordre, « à confirmer »).
- **FR-003**: La section DOIT suivre le cycle de publication transverse : « Enregistrer » sauvegarde la version de travail sans modifier le site ; « Aperçu » montre la version de travail ; « Publier » remplace la version publiée par la version de travail, de façon atomique.
- **FR-004**: Le système DOIT refuser à l'enregistrement un résultat qui ne respecte pas `0 ≤ admis ≤ total` (total ≥ 1), avec le message « Le nombre d'admis ne peut pas dépasser le total » quand admis > total.
- **FR-005**: L'écran DOIT empêcher d'ajouter plus de 2 chiffres de départ ou plus de 8 résultats (bouton désactivé, message « 2 maximum » / « 8 maximum ») ; le système DOIT refuser une version de travail qui dépasse ces bornes.
- **FR-006**: L'administrateur DOIT pouvoir réordonner les résultats par glisser-déposer sur ordinateur, et les résultats comme les chiffres de départ par boutons « Monter » / « Descendre » utilisables au toucher et au clavier ; le site DOIT respecter l'ordre publié.
- **FR-007**: Un résultat marqué « à confirmer » DOIT s'afficher sur le site avec son nombre d'admis entre crochets (`[57] / 73`), sans animation de comptage ; dans le backoffice, il DOIT être surligné et compté dans l'en-tête de l'écran.
- **FR-008**: La publication d'une version contenant au moins un résultat à confirmer DOIT demander une confirmation qui liste ces résultats.
- **FR-009**: Le système DOIT fournir au tableau de bord (SPEC 011) le nombre de chiffres à confirmer de la version publiée.
- **FR-010**: L'écran DOIT afficher l'état « Brouillon », « Publié » ou « Modifications non publiées », la date et l'auteur de la dernière modification ; tant que la section n'a jamais été publiée, il DOIT signaler que le site affiche des repères provisoires.
- **FR-011**: L'aperçu DOIT afficher la page d'accueil réelle, positionnée sur la section « Constat », avec la version de travail du constat (les autres sections restant publiées) sous un bandeau « Aperçu — non publié », selon les mêmes règles de lien d'aperçu que l'accroche (SPEC 004, FR-005).
- **FR-012**: À la publication, le système DOIT signaler les champs arabes vides dont l'équivalent français est rempli, sans empêcher la publication ; il DOIT refuser la publication, avec la liste des manques, tant que le titre et le texte d'explication français ou le libellé français d'un chiffre de départ ou d'un résultat présent sont vides.
- **FR-013**: Le site public DOIT afficher uniquement la version publiée, dans la langue demandée, et refléter une publication au plus 60 secondes après le clic sur « Publier ».
- **FR-014**: Sur le site, un titre ou un texte d'explication vide dans la langue affichée DOIT produire un repère provisoire visible ; un chiffre de départ ou un résultat sans libellé dans la langue affichée DOIT être masqué ; la sous-section « Les premiers résultats » DOIT être masquée s'il n'y a aucun résultat affichable, et le bloc des chiffres de départ s'il n'y a aucun chiffre affichable.
- **FR-015**: Le site DOIT animer le comptage des nombres d'admis (hors résultats à confirmer) et l'apparition des chiffres de départ (comptage de la partie numérique d'une valeur comme `14 %`, effet d'impact pour une valeur nulle ou non numérique), sauf si le visiteur a demandé moins d'animations ; les valeurs finales DOIVENT être présentes dans la page rendue côté serveur.
- **FR-016**: Un texte dépassant la limite de son champ DOIT être refusé à l'enregistrement, un compteur de caractères visible signalant le dépassement.
- **FR-017**: L'enregistrement DOIT être atomique : si un champ est invalide, rien n'est modifié et chaque erreur apparaît à côté du champ concerné, sans perte du reste de la saisie.
- **FR-018**: Si la version de travail a été modifiée par un autre administrateur depuis son chargement, l'enregistrement ou la publication DOIT être refusé avec un message invitant à recharger ; aucune modification n'est écrasée.
- **FR-019**: Les textes saisis DOIVENT être affichés comme du texte brut ; les caractères de contrôle et les caractères invisibles d'inversion du sens d'écriture DOIVENT être refusés à l'enregistrement.
- **FR-020**: Chaque enregistrement et chaque publication DOIT être inscrit au journal d'activité (auteur, action, horodatage).
- **FR-021**: L'écran DOIT être utilisable au téléphone (libellés en onglets FR / AR, barre d'actions collante, cartes) et sur ordinateur (colonnes FR et AR côte à côte, tableaux), conformément aux deux maquettes.

### Key Entities *(include if feature involves data)*

- **Constat** (une seule pour tout le site) : version publiée et version de travail, chacune composée du titre FR/AR, du texte d'explication FR/AR, des chiffres de départ et des résultats ; statut (brouillon, publié, modifications non publiées) ; auteur et date de dernière modification ; auteur et date de dernière publication.
- **Chiffre de départ** : valeur (texte court), libellé FR/AR, ordre ; appartient à une version du constat.
- **Résultat** : nombre d'admis, total, libellé FR/AR, ordre, indicateur « à confirmer » ; appartient à une version du constat.
- **Entrée du journal** : trace d'un enregistrement ou d'une publication, rattachée au journal d'activité de la SPEC 001.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Les chiffres affichés sur le site correspondent à 100 % aux valeurs publiées, en FR comme en AR (test E2E).
- **SC-002**: Un administrateur modifie un chiffre et publie la section, au téléphone comme sur ordinateur, en moins de 3 minutes.
- **SC-003**: Une modification enregistrée mais non publiée n'est jamais visible par un visiteur (0 cas sur l'ensemble des tests).
- **SC-004**: Un résultat où les admis dépassent le total n'est jamais enregistré (0 cas) ; l'administrateur voit l'erreur sans perdre le reste de sa saisie.
- **SC-005**: 100 % des résultats marqués « à confirmer » s'affichent entre crochets sur le site, et aucune publication contenant un tel résultat ne se fait sans confirmation explicite.
- **SC-006**: Un Éditeur ne peut ni lire ni modifier la version de travail, ni par l'interface ni par l'API.
- **SC-007**: 100 % des enregistrements et publications laissent une entrée dans le journal d'activité.

## Assumptions

- Les SPEC 001 (authentification, rôles, journal d'activité), 004 (accroche, cycle Enregistrer / Aperçu / Publier, lien d'aperçu, verrou optimiste, règles de saisie) et 016/017 (coque du backoffice mobile et desktop) sont livrées ; cette spec réutilise leurs mécanismes sans les redéfinir.
- **Champ « texte d'explication »** : il figure dans FR-002 et sur le site (`Main`, `Desktop`), mais pas sur les planches `BO-Mobile-Constat` et `BO-PC-Constat`. On l'ajoute sous le titre, dans le même style que le titre (zone de texte FR/AR) ; l'écart est signalé pour mise à jour de la maquette.
- **Bouton « Enregistrer » au téléphone** : la planche mobile ne montre que « Aperçu » et « Publier » ; comme pour l'accroche (SPEC 004), la barre d'actions mobile reçoit aussi « Enregistrer », car le cycle transverse l'exige.
- **Réordonner les chiffres de départ** : non montré sur les maquettes ; avec 2 chiffres au plus, les boutons « Monter » / « Descendre » suffisent, sans poignée de glisser-déposer.
- **Suppression** : la planche desktop montre une corbeille par ligne ; la même action existe sur mobile (bouton « Supprimer » dans la carte). La suppression ne touche que la version de travail ; elle prend effet sur le site à la publication.
- **Tableau de bord** : la SPEC 011 n'est pas livrée ; cette spec fournit le compteur de chiffres à confirmer (FR-009), l'affichage sur le tableau de bord relève de la 011.
- **Masquage d'un élément sans libellé AR** : appliqué aux résultats (spec d'entrée) et étendu aux chiffres de départ par cohérence ; titre et texte suivent la règle de repère provisoire de l'accroche.
- Les limites de longueur (titre 140, texte 600, libellés 80 / 160, valeur 12) sont déduites des contenus de la maquette avec une marge ; elles pourront être ajustées au plan sans changer le comportement.
- Le contenu de départ n'est pas inventé : les valeurs de la maquette (0 %, 14 %, 57 / 73…) ne sont que des exemples ; le bureau saisit les vrais chiffres.
- L'interface d'administration est en français seulement ; l'arabe n'y concerne que les valeurs saisies.
- Le lien « Voir toutes nos actions » de la section mène vers la section « Actions » (SPEC 006) ; il est fixe et non modifiable.
