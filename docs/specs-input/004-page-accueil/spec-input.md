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
