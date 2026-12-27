### SPEC 007.4 — Vue « Anciens membres »

**Spec parente** SPEC 007 (US1) · **Branche** `033-vues-bureau-partenaires` · **Priorité** P2 · **Dépend de** 007.1 · **Accès** administrateur, éditeur

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Anciens | `BO-PC-Anciens` (onglet « Anciens ») |

#### Contenu de la vue

**Téléphone** : « Un ancien membre n'apparaît plus sur le site. Son nom reste dans l'historique et dans le journal d'activité. » ; une ligne par personne avec fonction et années (« Trésorier · 2023-2025 ») et le bouton « Réactiver ».

**Ordinateur** : même tableau que la SPEC 007.3, onglet « Anciens ». La colonne « Fonction » ajoute les années (« {fonction} · 2023-2025 »). La fiche affiche « Absent du site · {années} », le « Statut » « Ancien » et le champ « Années au bureau ».

#### User Scenarios & Testing

*Test indépendant* : réactiver un ancien membre ; il revient sur le site.

1. **Quand** je touche « Réactiver » au téléphone, ou que je choisis « Actif » puis « Enregistrer » sur ordinateur, **alors** la personne revient sur le site et dans « Bureau actuel ».

#### Différences

- Les années se lisent aux deux tailles ; elles se saisissent seulement sur ordinateur. À ajouter au téléphone.

#### Requirements

- **FR-001** : Un ancien membre NE DOIT PAS apparaître sur le site.
