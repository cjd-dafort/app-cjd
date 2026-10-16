### SPEC 008 — Site public (landing page FR / AR)

**Branche** `008-site-public` · **Priorité** P1 · **Dépend de** 002 à 007 (la section transparence n'apparaît qu'une fois la SPEC 015 livrée : elle ne bloque pas le MVP)

#### User Scenarios & Testing

**US1 — Comprendre le club en 30 secondes (P1, visiteur mobile)**
*Test indépendant* : ouvrir le site sur un téléphone en 4G lente ; l'accroche, la photo et les deux boutons sont visibles en moins de 2,5 s.

1. **Quand** j'ouvre `/` depuis un navigateur en arabe, **alors** je suis redirigé vers `/ar`, sinon vers `/fr`.
2. **Quand** je fais défiler, **alors** je vois dans l'ordre : accroche, constat et résultats, actions par année, qui sommes-nous, l'équipe, nous soutenir (dons et partenariat), partenaires, contact, pied de page.
3. **Quand** j'arrive sur les résultats, **alors** les nombres s'animent de 0 à leur valeur, sauf si mon appareil demande de réduire les animations.

**US2 — Changer de langue (P1)**
1. **Quand** je touche « عربي », **alors** la même section s'affiche en arabe, de droite à gauche, et l'URL devient `/ar#…`.
2. **Étant donné** un contenu sans traduction AR publiée, **alors** il est masqué sur `/ar` (jamais affiché en FR au milieu de l'arabe).

**US3 — Faire un don (P1)**
1. **Quand** je touche « Faire un don », **alors** je descends au bloc des dons avec les numéros Bankily et Masrvi et le bénéficiaire.
2. **Quand** je touche « Copier » à côté d'un numéro, **alors** il est copié et le bouton affiche « Copié » pendant 2 s, avec annonce aux lecteurs d'écran.

**US4 — Parcourir les actions (P1)**
1. **Quand** je choisis l'onglet « 2024-2025 », **alors** seules les actions de cette année s'affichent, l'action mise en avant en premier.

**US5 — Contacter le club (P1)** — formulaire décrit en SPEC 009.
1. **Quand** je touche « Écrire sur WhatsApp », **alors** WhatsApp s'ouvre vers le téléphone principal avec un message prérempli dans la langue de la page.

**US6 — Partager le site (P2)**
1. **Quand** je partage le lien sur WhatsApp ou Facebook, **alors** l'aperçu montre le titre, la description et la photo de l'accroche dans la langue du lien.

#### Edge Cases
- JavaScript désactivé ou en échec : tout le contenu reste lisible (rendu serveur) ; seuls les onglets d'années deviennent une liste complète.
- API indisponible : le serveur SSR sert la dernière version mise en cache ; à défaut, une page « Site en maintenance » avec le lien WhatsApp.
- Repères provisoires `[…]` : affichés en l'état (constitution, principe 5).
- Écrans larges : mise en page « Desktop » des maquettes à partir de 1024 px.

#### Requirements
- **FR-001** : Le site DOIT exister en deux versions, `/fr` et `/ar`, avec `lang` et `dir` corrects, balises `hreflang` réciproques et un sélecteur de langue qui conserve la section en cours.
- **FR-002** : Le site DOIT afficher les sections : en-tête (logo, navigation, langue, « Faire un don »), accroche, constat, actions, qui sommes-nous (texte, vision, missions, fiche : création, siège, récépissé, zone d'action), équipe, nous soutenir (dons, publics cibles, « Proposer un partenariat »), transparence (si un bilan est publié, SPEC 015), partenaires, contact, pied de page (réseaux, liens, mentions).
- **FR-003** : Tous les contenus DOIVENT venir de l'API publique (SPEC 002 à 007, 010, 015) ; seuls les libellés d'interface (navigation, boutons fixes) sont dans les fichiers de traduction Angular.
- **FR-004** : Les animations d'apparition au défilement et les compteurs DOIVENT être désactivés si `prefers-reduced-motion: reduce`.
- **FR-005** : Le site DOIT fournir : titre et description par langue, balises Open Graph et Twitter, `sitemap.xml`, `robots.txt`, données structurées `NGO` (schema.org).
- **FR-006** : La section « Qui sommes-nous » `[NEEDS CLARIFICATION: texte, vision et missions modifiables dans le backoffice (nouvelle spec) ou fixes en V1 ? — hypothèse : modifiables, ajoutés à la SPEC 004 comme bloc « À propos »]`.
- **FR-007** : Le site NE DOIT déposer aucun cookie et ne charger aucun traceur tiers ; mesure d'audience `[NEEDS CLARIFICATION: aucune, ou un outil sans cookie type Plausible / Umami auto-hébergé ?]`.

#### Success Criteria
- **SC-001** : NFR-01 à NFR-03 respectés sur `/fr` et `/ar` (Lighthouse en intégration continue).
- **SC-002** : Un visiteur trouve un numéro de don en un geste depuis le haut de la page.
- **SC-003** : 0 erreur axe-core sur les deux langues.
