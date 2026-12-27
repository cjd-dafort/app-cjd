### SPEC 007.2 — Vue « Partenaires »

**Spec parente** SPEC 007 (US2) · **Branche** `033-vues-bureau-partenaires` · **Priorité** P1 · **Dépend de** 007, 011.2, 011.3 · **Accès** administrateur, éditeur

| Téléphone | Ordinateur |
|---|---|
| `BO-Mobile-Bureau` (onglet « Partenaires · {n} »), `BO-Mobile-Bureau-Partenaire` | BO-PC-Bureau-Partenaire |

#### Contenu de la vue

**Ordinateur**

- Même en-tête que la SPEC 007.3, avec le bouton « Ajouter un partenaire ». Onglet « Partenaires ».
- Colonnes : « Ordre » (avec la poignée « Glisser pour déplacer »), « Logo », « Partenaire », « Site web » (« Pas de lien » si vide), « Sur le site » (« Visible », « Masqué »). Sélection : « Exporter la sélection ».
- Fiche : « Position {n} sur le site » ou « Masqué du site » ; logo avec « Remplacer » ou « Ajouter un logo » ; « Nom » ; « Site web (facultatif) » ; interrupteur « Visible sur le site » (« Logo affiché dans « Ils nous soutiennent ». » ou « Masqué du site, gardé ici. ») ; note « Ce partenaire est aussi bailleur de la subvention « {objet} » : le nom reste lié dans les rapports financiers. » si c’est le cas ; « Monter », « Descendre » ; « Supprimer » ; « Annuler », « Enregistrer ».
- Ajout : « Nouveau partenaire », « Le nom et le logo sont obligatoires. », bouton « Ajouter ».

**Téléphone**

- Liste avec « Pas de lien », « + Ajouter un partenaire », « Logo PNG ou SVG sur fond transparent, carré de préférence. »
- Écran « Modifier un partenaire » : « Logo » avec « Remplacer » et « SVG ou PNG transparent » ; « Nom » ; « Lien (facultatif) » avec « Sans lien, le logo n'est pas cliquable. » ; interrupteur « Visible sur le site » (« Logo affiché dans « Ils nous soutiennent ». » ou « Masqué du site, gardé ici. ») ; note « Ce partenaire est aussi bailleur de la subvention « {objet} » : le nom reste lié dans les rapports financiers. » si c'est le cas ; « Supprimer (administrateur) », « Annuler », « Enregistrer ».

#### Messages

« Ajouté et visible sur le site », « Enregistré et visible sur le site », « {nom} supprimé du site ».

#### User Scenarios & Testing

*Test indépendant* : ajouter un partenaire avec son logo, changer l'ordre, le voir sur le site.

1. **Étant donné** un nouveau partenaire sans nom ou sans logo, **alors** « Ajouter » est grisé.
2. **Quand** je clique « Supprimer » sur ordinateur, **alors** la fiche prévient : « Le logo et le lien disparaissent du site. Réservé aux administrateurs, inscrit au journal. »
3. **Quand** je le fais au téléphone, **alors** « Supprimer ce partenaire ? » dit : « Le logo d'{nom} disparaît du site. Pour le masquer sans le supprimer, désactivez plutôt « Visible sur le site ». »

#### Différences

- « Visible sur le site » et la note de subvention existent aux deux tailles.
- Formats du logo : SVG ou PNG au téléphone ; JPG, PNG ou WebP sur ordinateur. Retenu : accepter les quatre.

#### Requirements

- **FR-001** : Le nom et le logo DOIVENT être obligatoires.
- **FR-002** : Un partenaire sans lien NE DOIT PAS être cliquable sur le site.
