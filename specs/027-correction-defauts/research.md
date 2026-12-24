# Research: Correction de défauts d'usage et d'accessibilité

## R-01 Navigation sans JavaScript

- **Decision**: supprimer le `<noscript><style>` de `index.html` ; styliser l'en-tête avec la variante Tailwind `noscript:`
  (`@media (scripting: none)`).
- **Rationale**: le rendu serveur échappe le contenu du `<noscript>`, qui devient du texte. La requête média n'ajoute ni script
  ni balise et ne provoque aucun clignotement. Vérifié le 2026-12-24 avec Playwright `javaScriptEnabled: false`, en format
  mobile et bureau : la règle s'applique, et seulement sans JavaScript.
- **Alternatives considered**: classe `no-js` retirée par un script en ligne (nouvelle empreinte dans la CSP) ; réécriture du HTML
  dans `server.ts` (traite le symptôme, coûte à chaque requête) ; feuille liée dans `<noscript>` (requête de plus, même risque
  d'échappement).
- **Limite**: Chrome < 120, Firefox < 113 et Safari < 17 ignorent la règle : menu fermé comme aujourd'hui, sans code affiché.

## R-02 Mise en page de l'en-tête sans JavaScript, sous 1024 px

- **Decision**: menu dans le flux (`static`, pleine largeur, liens à la ligne), en-tête non collé, bouton de menu masqué. L'ordre à
  l'écran suit le DOM : nom, liens, choix de la langue.
- **Rationale**: le menu actuel est en position absolue et couvrirait le titre ; un en-tête haut et collé cacherait le contenu
  pendant le défilement ; l'ordre du DOM garde un parcours au clavier logique (WCAG 2.4.3).
- **Alternatives considered**: lien vers une navigation en pied de page (un geste de plus).

## R-03 Focus initial des confirmations

- **Decision**: `bo-confirm-dialog` s'ouvre par défaut sur l'annulation ; les trois confirmations de publication demandent
  `initialFocus="confirm"`. `tone` ne règle plus que la couleur.
- **Rationale**: le choix sûr devient la règle : un futur écran qui n'indique rien ne peut pas recréer le défaut (FR-013).
- **Alternatives considered**: `tone="danger"` partout (change les couleurs, contraire à FR-008) ; option à poser sur les sept
  boîtes (oubli possible au prochain écran).

## R-04 Ordre des boutons de la feuille

- **Decision**: en mode feuille, écrire « Annuler » avant « Supprimer » dans le DOM, sans `order-*` ni `flex-row-reverse`. La boîte
  empilée garde confirmation puis annulation, déjà conforme à l'écran.
- **Rationale**: même rendu, ordre du clavier égal à l'ordre visuel sur les deux formats.

## R-05 Focus après « Voir les versions précédentes »

- **Decision**: donner le focus à la ligne (`tabindex="-1"`) de la première version ajoutée ; en cas d'échec, ou de page vide avec le
  bouton encore là, ne rien déplacer ; page vide et bouton retiré : dernière ligne de la liste.
- **Rationale**: le lecteur d'écran lit la version ajoutée et Tab continue vers son bouton « Restaurer ».
- **Alternatives considered**: focus sur « Restaurer » (absent des versions non restaurables).

## R-06 Phrases datées

- **Decision**: `datedVersion(iso)` dans `revision-summary.ts` : « version d'aujourd'hui à 09:40 », « version d'hier à 18:02 »,
  « version du 12 oct. 2026 à 18:02 ». Utilisée par le nom du bouton et le résumé d'une restauration.
- **Rationale**: une seule fonction pour les deux phrases ; `revisionDate` reste pour les dates seules.

## R-07 Lien « mon compte » du menu réduit

- **Decision**: nom annoncé « Salou Camara, mon compte (SC) ».
- **Rationale**: WCAG 2.5.3 demande que le nom contienne le texte visible, ici les initiales. Le nom complet reste en tête.
- **Alternatives considered**: masquer les initiales aux technologies d'assistance (le signalement disparaît, pas le défaut).

## R-08 Parcours Playwright

- **Decision**: tableau de bord : attendre l'affichage du message avant de quitter la page. Menu réduit : viser l'infobulle par son
  attribut `aria-hidden` et contrôler à part le nom annoncé.
- **Rationale**: le message passe à « Lu » quand l'API répond à son ouverture ; quitter avant annule la requête. Aucune
  vérification n'est retirée (FR-012).
