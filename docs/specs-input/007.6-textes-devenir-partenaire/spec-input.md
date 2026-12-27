### SPEC 007.6 — Vue « Textes Devenir partenaire »

**Spec parente** SPEC 007 (US3) · **Branche** `033-vues-bureau-partenaires` · **Priorité** P2 · **Dépend de** 007.3, 011.3 · **Accès** administrateur

| Téléphone | Ordinateur |
|---|---|
| `BO-Mobile-Bureau` (onglet « Partenaires · {n} », feuille d'édition) | `BO-PC-Bureau` (rubrique « Textes « Devenir partenaire » ») |

#### Contenu de la vue

- Quatre publics fixes : « Grand public et diaspora », « ONG et bailleurs de fonds », « Entreprises privées », « Institutions publiques ».
- **Ordinateur** : onglet « Publics visés » ; recherche « Public ou texte » ; colonnes « Ordre » (avec la poignée « Glisser pour déplacer »), « Public », « Texte en français », « Texte en arabe » ; fiche « Titre en français », « Texte en français », « Titre en arabe », « Texte en arabe », « Monter », « Descendre », « Annuler », « Enregistrer ».
- **Téléphone** : section « Textes « Devenir partenaire » » avec la pastille « Administrateur » ; chaque public indique « FR et AR renseignés » ; une feuille propose « Titre », « Texte », « العنوان », « النص », « Annuler », « Enregistrer ».

#### Messages

« Enregistré et visible sur le site ».

#### User Scenarios & Testing

*Test indépendant* : modifier le texte des entreprises ; la carte du site change.

1. **Quand** j'enregistre, **alors** le site change tout de suite dans les deux langues.

#### Requirements

- **FR-001** : Un public NE DOIT être ni ajouté ni supprimé ; seul son ordre peut changer.
