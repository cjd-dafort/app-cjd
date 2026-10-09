### SPEC 017 — Parité desktop des écrans livrés (rattrapage v1.2)

**Branche** `017-parite-desktop-ecrans` · **Priorité** P1 · **Dépend de** 001, 002, 003, 016 · **Origine** : spec fonctionnelle v1.2, principe II « Mobile et desktop à égalité ».

**Maquettes (source de vérité)** : artifact des maquettes — `BO-PC-Connexion`, `BO-PC-Parametres` (section Utilisateurs), `BO-Mobile-Plus`/coque 016 ; planches à créer ou confirmer : état « lien envoyé » et « mot de passe » en desktop, sélecteur de média desktop. Les deux versions ont la même priorité.

#### User Scenarios & Testing

**US1 — Se connecter sur ordinateur (P1)**
*Test indépendant* : à 1440 px, l'écran de connexion, l'ouverture d'un lien magique, l'invitation et le changement de mot de passe suivent `BO-PC-Connexion`.
1. **Étant donné** un écran ≥ 1024 px, **quand** j'ouvre `/admin/connexion`, **alors** la mise en page desktop de la maquette s'affiche, et la version mobile en dessous de 1024 px.
2. **Quand** je navigue au clavier, **alors** l'ordre de tabulation est logique et le focus visible.

**US2 — Gérer paramètres et utilisateurs sur ordinateur (P1)**
1. **Quand** j'ouvre `/admin/parametres` à ≥ 1024 px, **alors** les sections s'affichent en colonnes (pas en sections repliées) selon `BO-PC-Parametres`, avec un bouton « Enregistrer » adapté au desktop ; le comportement mobile (sections repliables, bouton collant) est inchangé.
2. **Quand** je gère les utilisateurs (inviter, rôle, désactiver) à ≥ 1024 px, **alors** la liste prend la forme de tableau de la maquette.

**US3 — Ajouter une photo à la souris et au clavier (P1)**
1. **Étant donné** que je suis sur ordinateur, **quand** je glisse une image dans la zone du sélecteur, **alors** elle est téléversée comme si je l'avais choisie.
2. **Quand** je recadre, **alors** je peux le faire à la souris et au clavier (flèches, +/−), en plus du geste tactile (WCAG 2.5.7).

**US4 — Écrans complémentaires (P2)**
1. Les planches asymétriques sont complétées : `BO-PC-Action`, `BO-PC-Message` (avant les specs 006 et 009).

#### Edge Cases
Redimensionnement 1023 ↔ 1024 px sans perte de saisie ; 360 px et 1920 px sans défilement horizontal ; arabe (RTL) en desktop.

#### Requirements
- **FR-001** : chaque écran livré (login, link, password, settings, more, media-picker, media-crop) DOIT avoir une mise en page desktop conforme à sa planche, bascule à 1024 px.
- **FR-002** : le sélecteur de média DOIT accepter le glisser-déposer et le recadrage clavier/souris.
- **FR-003** : aucun défilement horizontal de 360 à 1920 px (NFR-07).
- **SC-001** : un administrateur renseigne les numéros de don en moins de 2 minutes sur ordinateur comme au téléphone (mise à jour SPEC 002).
- **SC-002** : une photo est ajoutée en moins de 1 minute sur ordinateur comme au téléphone (mise à jour SPEC 003).
