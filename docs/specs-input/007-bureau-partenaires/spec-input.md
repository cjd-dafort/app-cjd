### SPEC 007 — Bureau et partenaires

**Branche** `007-bureau-partenaires` · **Priorité** P1 · **Dépend de** 001, 003

#### User Scenarios & Testing

**US1 — Gérer les membres du bureau (P1)**
*Test indépendant* : ajouter un membre avec photo et fonction FR/AR ; il apparaît dans « L'équipe » du site.

1. **Quand** j'ajoute un membre (nom, fonction FR, fonction AR, portrait 1:1), **alors** il apparaît sur le site immédiatement.
2. **Quand** je réordonne les membres, **alors** l'ordre du site suit.
3. **Quand** je passe un membre en « Ancien », **alors** il disparaît du site mais reste listé dans « Anciens membres ».

**US2 — Gérer les partenaires (P1)**
1. **Quand** j'ajoute un partenaire (nom, logo, lien facultatif), **alors** son logo apparaît dans « Ils nous accompagnent ».
2. **Étant donné** un partenaire sans lien, **alors** le logo n'est pas cliquable.

**US3 — Textes « Devenir partenaire » (P2, administrateur)**
1. **Quand** je modifie le titre ou le texte FR/AR d'un des quatre publics (grand public et diaspora, ONG et bailleurs, entreprises privées, institutions publiques), **alors** la carte correspondante du site change.

#### Edge Cases
- Membre sans portrait : initiales sur fond bleu.
- Nom de membre identique dans les deux langues : saisi une seule fois (les noms propres ne sont pas traduits) `[NEEDS CLARIFICATION: faut-il une graphie arabe des noms ?]`.
- Suppression définitive d'un membre ou partenaire : administrateur seulement.

#### Requirements
- **FR-001** : Les éditeurs DOIVENT pouvoir ajouter, modifier, réordonner et archiver membres et partenaires ; seuls les administrateurs DOIVENT pouvoir les supprimer.
- **FR-002** : Les changements DOIVENT être publiés immédiatement (pas de brouillon), comme l'indique l'écran.
- **FR-003** : Un membre DOIT avoir : nom, fonction FR, fonction AR, portrait (facultatif), statut (`ACTIF`, `ANCIEN`), ordre.
- **FR-004** : Un partenaire DOIT avoir : nom, logo, lien (facultatif), ordre, visible (oui/non).
- **FR-005** : Les quatre textes « Devenir partenaire » (titre et texte FR/AR) DOIVENT être modifiables par un administrateur.

**Key Entities**
- **Membre du bureau**, **Partenaire**, **Public cible** (4 lignes fixes : clé, titre FR/AR, texte FR/AR).

#### Success Criteria
- **SC-001** : Lors d'un changement de bureau, l'administrateur met à jour l'équipe complète en moins de 10 minutes.
