### SPEC 010.2 — Vue « Modifier une actualité »

**Spec parente** SPEC 010 (US1, US2) · **Branche** `010.2-editer-actualite-pc` · **Priorité** P2 · **Dépend de** 010.3, 006.4, 011.3 · **Accès** administrateur, éditeur

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Actualite | BO-PC-Actualite |

#### Contenu de la vue

**Ordinateur**

- Titre « Modifier l'actualité » ou « Nouvelle actualité ». En-tête : « Aperçu », « Fermer », bouton principal.
- Langues avec leur état, comme la SPEC 006.3.
- Français : « Titre », « Résumé, pour la liste et le partage », « Texte » avec « Gras », « Italique », « Liste », « Lien ». Arabe : « العنوان », « الملخص », « النص ».
- À droite : « Statut » (« Brouillon », « Programmé », « Publié ») ; « Date affichée », ou « Date et heure de publication » si programmé ; « Photo et aperçu » avec « Recadrer », « Remplacer » ou « Ajouter une photo », et la carte du site (date, titre, résumé).

**Téléphone** : langues ; « Statut » ; date ; « Image de couverture » avec « Recadrer », « Changer » ; « Titre », « Résumé » (« (liste et partage WhatsApp) »), « Texte » avec « Gras », « Italique », « Liste », « Lien » ; en bas « Aperçu » et le bouton principal.

#### Bouton principal

| Statut | Ordinateur | Téléphone |
|---|---|---|
| « Brouillon » | « Enregistrer le brouillon » | « Enregistrer » |
| « Programmé » | « Programmer » | « Programmer » |
| « Publié » | « Publier », ou « Publier les modifications » si déjà en ligne | « Publier » |

Raisons du blocage : « Titre manquant », « Français incomplet », « Photo manquante », « Aucune modification ».

#### Messages

« Brouillon enregistré », « Publication programmée », « Actualité publiée ». Arabe incomplet : « La version arabe est incomplète : elle ne sera pas publiée. »

#### User Scenarios & Testing

*Test indépendant* : programmer une actualité ; elle se publie seule à l'heure dite.

1. **Quand** je choisis « Programmé », **alors** la date devient « Date et heure de publication ».
2. **Étant donné** un brouillon, **alors** le titre français suffit pour enregistrer.
3. **Étant donné** « Programmé » ou « Publié », **alors** titre, résumé, texte et photo sont exigés en français.
4. **Quand** je ferme avec des changements, **alors** l'avertissement de la SPEC 011.3 s'affiche.

#### Différences

- L'aperçu de la carte manque au téléphone : à ajouter.

#### Non dessiné

- Date de programmation passée.
