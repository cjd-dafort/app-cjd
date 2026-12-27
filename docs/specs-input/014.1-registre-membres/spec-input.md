### SPEC 014.1 — Vue « Registre des membres »

**Spec parente** SPEC 014 (US1) · **Branche** `036-vues-membres-cotisations` · **Priorité** P1 · **Dépend de** 014, 011.2

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Registre | BO-PC-Registre |

#### Contenu de la vue

**Ordinateur**

- En-tête « Membres », bouton « Ajouter un membre ».
- Onglets « Actifs », « Anciens », « Tous ». Filtres « Catégorie » (« Bureau », « Membre actif », « Étudiant·e », « Sympathisant ») et « Cotisation » (« À jour », « Partiel », « En retard », « Exempté »). Recherche « Nom, téléphone ou n° CJD ».
- Colonnes : « Membre », « N° », « Catégorie », « Téléphone », « Cotisation ». Tri par nom.
- Sélection : « Encaisser », « Relancer », « Générer les cartes ».

**Téléphone** : bouton « Ajouter » ; recherche « Nom, téléphone ou n° CJD » ; « Actifs · {n} », « Anciens · {n} » ; nom, numéro, catégorie, cotisation ; « Coordonnées visibles par les trésoriers et les administrateurs seulement. »

#### Messages

« Membre ajouté : {nom} », « Aucun membre en retard dans la sélection », « {n} cartes générées, à retrouver dans Cartes de membre », « Aucune carte générée : ces membres doivent d'abord être à jour ».

#### User Scenarios & Testing

*Test indépendant* : ajouter un membre et le retrouver par son numéro.

1. **Quand** je clique « Ajouter un membre », **alors** la fiche « Nouveau membre » s'ouvre avec son numéro « · numéro attribué » et la date du jour.
2. **Quand** je sélectionne des membres et clique « Encaisser » ou « Relancer », **alors** seuls ceux qui doivent quelque chose se présentent, un par un (SPEC 014.4).

#### Différences

- Aucune : la recherche porte sur le nom, le numéro et le téléphone aux deux tailles, avec ou sans espaces.

#### Non dessiné

- Doublon de numéro de téléphone (annoncé par un texte dans la fiche du téléphone).

#### Requirements

- **FR-001** : L'export DOIT être réservé aux administrateurs.
- **FR-002** : Un numéro de membre NE DOIT jamais être réutilisé.
