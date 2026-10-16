# Planches desktop à concevoir (demande à la personne qui tient l'artifact)

Constat du 2026-10-10 : la spec fonctionnelle v1.2 exige une planche mobile (390 px) et une planche desktop (1440 px) par écran. Deux écrans de détail n'ont que la version mobile. **Cette demande ne modifie pas l'artifact** (règle du projet : jamais sans demande explicite).

## `BO-PC-Action` — Modifier une action (spec 006)

- Mobile de référence : `BO-Mobile-Action` (onglets FR / AR, photo, titre, résumé, barre d'actions collante Enregistrer / Aperçu / Publier).
- À décliner à 1440 px : en-tête de page (titre, état « Publié » / « Modifications non publiées », actions), éditeur en **deux colonnes FR | AR** (spec fonctionnelle, SPEC 006), sélecteur de photo avec zone de dépôt (glisser-déposer, spec 017), menu latéral `BoSidebar`.
- Contenus : repères `[À CONFIRMER]`, aucune donnée de démonstration reprise comme contenu.

## `BO-PC-Message` — Détail d'un message (spec 009)

- Mobile de référence : `BO-Mobile-Message`.
- À décliner à 1440 px : volet de détail à droite de la liste (comme `BO-PC-Messages`, « panneau de droite »), actions Répondre / Marquer comme traité.

## À valider en même temps (planches absentes, mise en page reprise de `BO-PC-Connexion`)

- Ouverture du lien magique et invitation (`/admin/login/link/:token`), états « Connexion en cours… » et « Lien expiré ou déjà utilisé ».
- Écart de libellé entre `BO-Mobile-Connexion` (« Utiliser un mot de passe ») et `BO-PC-Connexion` (« Se connecter avec un mot de passe »), et phrases présentes seulement sur la planche desktop (« Utilisez l'adresse e-mail enregistrée… », « Pas de mot de passe à retenir… »).
- Ordre des cartes de `BO-PC-Parametres` (Association avant Réseaux) et étiquette de rôle « Administrateur » vs « Admin ».
