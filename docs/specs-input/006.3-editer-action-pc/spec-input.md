### SPEC 006.3 — Vue « Modifier une action »

**Spec parente** SPEC 006 (US1, US3) · **Branche** `006.3-editer-action-pc` · **Priorité** P1 · **Dépend de** 006.1, 011.3 · **Accès** administrateur, éditeur

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Action | BO-PC-Action |

#### Contenu de la vue

**Ordinateur**

- Titre « Modifier l'action » ou « Nouvelle action ». En-tête : « Aperçu », « Fermer », bouton principal.
- Langues, avec « FR complet » ou « FR à compléter », « AR complet » ou « AR à compléter ».
- Français : « Titre », « Lieu », « Date affichée » (aide « ex. 4 juillet 2026, ou 2025-2026 »), « Description », « Mention courte (facultatif) », « Chiffres sur la carte (facultatif) » avec trois paires valeur et libellé.
- Arabe : « العنوان », « المكان والتاريخ », « الوصف », « ملاحظة قصيرة », « أرقام على البطاقة ».
- À droite : « Statut » (« Brouillon », « Publié »), « Année scolaire », « Photo et aperçu » avec « Recadrer » et « Remplacer », ou « Ajouter une photo » et « Aucune photo ». La carte du site suit la saisie.

**Téléphone**

- États « Publié » et « Modifications non publiées » ; « Plus d'options » ; photo avec « Recadrer », « Remplacer » et « Compressée automatiquement (≈ 180 Ko). Commune aux deux langues. »
- « Date », « Année », interrupteur « Mettre en avant » (« En premier dans son année · une seule par année »).
- Langues « Français » et « العربية · 3/4 » : « Titre », « Lieu », « Description », « Mention courte », puis « Résultats chiffrés » (« 3 maximum », « + Ajouter un résultat »).
- « Rendu sur le site » (« Mis à jour pendant la saisie, avant « Publier ». ») avec « Téléphone », « Ordinateur » et « Aperçu complet ».
- « Dernière modification », « Historique », « Supprimer l'action » ; en bas « Enregistrer » et « Publier ».

#### Bouton principal (ordinateur)

| Statut choisi | Action déjà en ligne | Bouton |
|---|---|---|
| « Brouillon » | oui ou non | « Enregistrer le brouillon » |
| « Publié » | non | « Publier » |
| « Publié » | oui | « Publier les modifications », avec « Enregistrer sans publier » à côté |

Raisons du blocage, dans cet ordre : « Titre manquant », « Français incomplet », « Photo manquante », « Aucune modification ». Un brouillon n'a besoin que du titre français.

#### Messages

« Brouillon enregistré », « Action publiée », « Modifications enregistrées, pas encore publiées ». Arabe incomplet : « La version arabe est incomplète : elle ne sera pas publiée. » (ordinateur) ; « Version arabe incomplète : la description arabe est vide, la carte arabe s'affichera sans description. » et « Compléter l'arabe » (téléphone).

#### User Scenarios & Testing

*Test indépendant* : créer une action, la compléter en français, la publier.

1. **Quand** je saisis, **alors** la carte change dans la langue affichée ; à la une, elle est en 16:9, sinon en 12:7.
2. **Quand** je clique « Fermer » avec des changements, **alors** « Des modifications ne sont pas enregistrées. » propose « Continuer » ou « Abandonner ».
3. **Quand** je ferme une nouvelle action sans l'enregistrer, **alors** elle n'est pas créée. « Enregistrer sans publier » garde l’ancienne version sur le site ; l’action porte « Modifications non publiées » jusqu’à « Publier ».
4. **Quand** je supprime au téléphone, **alors** « Supprimer cette action ? » dit : « « {titre} » disparaît du site, en français et en arabe. Ses photos restent dans la médiathèque. Pour la retirer sans la perdre, repassez-la plutôt en brouillon. », avec « Annuler » et « Supprimer ».
5. **Étant donné** une description arabe vide au téléphone, **alors** « Champ vide : la version arabe du site n'affichera pas de description. » s'affiche sous le champ.
6. **Étant donné** aucun chiffre au téléphone, **alors** « Aucun résultat chiffré pour cette action. La mention courte s'affiche à la place sur le site. » s'affiche.

#### Différences

- Arabe incomplet : l'ordinateur ne publie pas la version arabe, le téléphone la publie sans description. Retenu : l'ordinateur.
- Le lieu et la date arabes sont un seul champ sur ordinateur (« المكان والتاريخ »), le lieu seul au téléphone (« المكان »). Retenu : l'ordinateur.
- La date est un texte libre sur ordinateur, une date au téléphone. Retenu : le texte libre.

#### Requirements

- **FR-001** : Une action DOIT porter 0 à 3 chiffres.
- **FR-002** : L'aperçu DOIT utiliser le composant du site public.
