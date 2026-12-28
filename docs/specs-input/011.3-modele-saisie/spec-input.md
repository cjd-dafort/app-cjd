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
