### SPEC 009.1 — Vue « Messages »

**Spec parente** SPEC 009 (US2, US4) · **Branche** `034-vues-messages` · **Priorité** P1 · **Dépend de** 009, 011.2 · **Accès** administrateur, éditeur

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Messages | `BO-PC-Messages` (liste) |

#### Contenu de la vue

**Ordinateur**

- En-tête « Messages », « Reçus par le formulaire de contact du site · copie envoyée à clubjd2025@gmail.com ».
- Onglets « Tous », « Non lus », « À traiter », « Traités ». Filtres « Profil » (« Parent ou élève », « Futur bénévole », « Donateur », « ONG ou bailleur », « Entreprise ») et « Langue » (« Français », « Arabe »). Recherche « Nom ou mot ».
- Colonnes : « De », « Profil » (masquée quand la fiche est ouverte), « Message » (en gras si non lu), « Reçu », « Statut » (« Non lu », « À traiter », « Traité »).
- Sélection : « Marquer traités », « Supprimer ».

**Téléphone** : bouton « Export CSV » ; recherche « Rechercher un nom, un mot… » ; filtres « Tous ({n}) », « Non lus ({n}) », « Traités » ; « Chaque message est aussi envoyé à {adresse} » ; par message : nom, heure, profil, début du texte, « Traité ».

#### Messages

« {n} messages traités », « {n} messages supprimés », annulables 8 secondes.

#### User Scenarios & Testing

*Test indépendant* : envoyer un message depuis le site ; il arrive en tête, « Non lu ».

1. **Quand** je clique sur un message, **alors** la SPEC 009.2 s'ouvre.
2. **Quand** je recherche un mot, **alors** la liste cherche dans le nom, le texte et le profil, sans tenir compte des accents.
3. **Quand** je sélectionne des messages, **alors** je peux les traiter ou les supprimer ensemble.

#### Différences

- Le téléphone n'a pas l'onglet « À traiter » : à ajouter.
- Export : CSV au téléphone, Excel et PDF sur ordinateur. Retenu : Excel et PDF.

#### Non dessiné

- Passage de « Non lu » à « À traiter » à l'ouverture d'un message. Retenu : oui, le nombre du menu baisse.
- Liste vide avant le premier message.
- Le profil *Institution publique* du formulaire (SPEC 009) manque dans le filtre : à ajouter.

#### Requirements

- **FR-001** : L'export et la suppression DOIVENT être réservés aux administrateurs.
- **FR-002** : Statuts de l'API : `NOUVEAU` (« Non lu »), `LU` (« À traiter »), `TRAITE` (« Traité »).
