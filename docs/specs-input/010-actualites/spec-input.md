### SPEC 010 — Actualités

**Branche** `010-actualites` · **Priorité** P2 · **Dépend de** 001, 003, 008

#### User Scenarios & Testing

**US1 — Rédiger et publier une actualité (P1 de la spec, éditeur)**
*Test indépendant* : créer « Les cours de vacances ont démarré », publier ; elle apparaît sur le site et a sa propre page partageable.

1. **Quand** je crée une actualité avec image, date, titre, résumé et texte en FR et AR, puis publie, **alors** elle apparaît en tête de la section « Actualités » du site et a une page `/fr/actualites/<slug>`.
2. **Quand** je mets du gras, de l'italique, une liste ou un lien dans le texte, **alors** la mise en forme apparaît sur le site, rien d'autre (pas de HTML libre).

**US2 — Programmer une publication (P2)**
1. **Quand** je choisis « Programmé » avec une date et une heure, **alors** l'actualité se publie seule à ce moment.

**US3 — Partager sur WhatsApp (P1 de la spec)**
1. **Quand** je consulte l'aperçu de partage dans le backoffice, **alors** je vois l'image, le titre et le résumé tels qu'ils apparaîtront dans WhatsApp et Facebook.
2. **Quand** un visiteur partage la page, **alors** l'aperçu correspond.

#### Edge Cases
- Aucune actualité publiée : la section est masquée sur le site.
- Slug : généré depuis le titre FR, unique, figé après la première publication ; slug AR = même slug.
- Actualité dépubliée : sa page renvoie 404 `[NEEDS CLARIFICATION: ou 410 / redirection vers l'accueil ?]`.
- Date programmée dans le passé : refusée.

#### Requirements
- **FR-001** : Une actualité DOIT avoir : image de couverture (facultative), date affichée, titre FR/AR (≤ 100), résumé FR/AR (≤ 200), texte FR/AR (texte enrichi limité), statut `BROUILLON` / `PROGRAMME` / `PUBLIE`, auteur.
- **FR-002** : Le site DOIT afficher les 3 dernières actualités sur la page d'accueil et une page par actualité.
- **FR-003** : Le système DOIT publier les actualités programmées à la minute près.
- **FR-004** : Le texte enrichi DOIT être stocké dans un format structuré (Markdown restreint) et nettoyé à l'affichage.
- **FR-005** : Chaque page d'actualité DOIT avoir ses balises Open Graph (titre, résumé, image 1200 × 630).

**Key Entities**
- **Actualité** : champs ci-dessus, slug, publiée le, programmée pour.

#### Success Criteria
- **SC-001** : Un éditeur publie une actualité au téléphone en moins de 5 minutes.
- **SC-002** : L'aperçu WhatsApp affiche image et titre pour 100 % des actualités publiées avec image.
