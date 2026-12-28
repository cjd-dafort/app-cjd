### SPEC 015.2 — Vue « Publier la transparence »

**Spec parente** SPEC 015 (US3) · **Branche** `037-vues-rapports` · **Priorité** P2 · **Dépend de** 015, 011.3 · **Accès** administrateur

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Transparence | BO-PC-Transparence |

#### Contenu de la vue

**Ordinateur**

- En-tête : « Fermer », « Publier sur le site ».
- « Exercice publié » avec « Seul un exercice clôturé peut être publié. » ; « Phrase de résultat » modifiable ; « Bailleurs et donateurs cités » : cases avec « Bailleur », « Donateur, accord reçu » ou « Donateur, accord non reçu » (case grisée) ; « Seuls les noms avec accord sont publiés. Le montant d'un don ne l'est jamais. » ; « Version en ligne : 15 septembre 2026. »
- « Aperçu sur le site » : « Ressources » et sa répartition (« Dons », « Subventions », « Cotisations », « Autres »), « Dépenses », « Directement pour les élèves », la phrase, « Merci à {noms} » ou « Aucun nom cité ».

**Téléphone** : « Exercice » ; « Version en ligne : publiée le 15 septembre 2026. Republier remplace cet instantané par les chiffres actuels, en français et en arabe. » ; « Ce qui sera publié » avec les mêmes chiffres et la phrase ; « Bailleurs et donateurs cités » avec « Seuls les noms avec accord sont publiés. Les montants individuels des dons ne le sont jamais. » ; « Publier sur le site », confirmé par « Le site affichera ces chiffres figés, en français et en arabe. L'action est inscrite au journal. », « Retour » et « Publier ».

#### Messages

« Bilan 2025-2026 publié en français et en arabe ».

#### User Scenarios & Testing

*Test indépendant* : publier 2025-2026 ; le site affiche les mêmes totaux que l'aperçu.

1. **Quand** je coche ou décoche un nom, **alors** la ligne « Merci à » de l'aperçu change.
2. **Quand** je clique « Publier sur le site » sur ordinateur, **alors** « Publier le bilan 2025-2026 ? » dit : « Il remplace la version du 15 septembre, en français et en arabe. L'action est inscrite au journal. », avec « Retour » et « Confirmer ».
3. **Quand** je confirme, **alors** « Publié aujourd'hui. La section Transparence du site affiche ce bilan. » s'affiche.

#### Différences

- La phrase de résultat n'est modifiable que sur ordinateur. Retenu : modifiable partout.

#### Non dessiné

- Phrase de résultat en arabe : à ajouter, car le bilan est publié dans les deux langues.
- Exercice en cours : la maquette l'interdit.

#### Requirements

- **FR-001** : Aucun montant individuel de don NE DOIT être publié.
- **FR-002** : La version publiée DOIT rester figée jusqu'à la suivante.
