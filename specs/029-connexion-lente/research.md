# Research: Écrans fiables sur connexion lente

Mesures du 2026-12-25, sur une copie jetable du front et une base neuve, dans Chromium seulement.

| Mesure | Résultat |
|---|---|
| Prototype du menu, scripts retardés de 400 ms, un seul appui | ouvert tout de suite 8 sur 8, encore ouvert une fois la page prête 8 sur 8, refermé au second appui 8 sur 8, en FR et en AR |
| Prototype du menu : page chargée sans appui, contrôle axe, Entrée, Échap | menu fermé ; aucun défaut ; ouvre ; ferme et rend le focus au bouton |
| Barème : 999 tapé pendant un enregistrement de 210 retardé de 1,5 s | le champ revient à 210 sans message |
| « Historique » pendant un chargement retardé de 1,5 s, ordinateur | « Quitter sans enregistrer ? » s'ouvre sans aucune saisie ; « Quitter » ferme la boîte et ne mène nulle part |
| « Historique » pendant le même chargement, téléphone | lien absent |

## R-01 — Bouton du menu qui répond avant que la page soit prête

- **Decision** : remplacer le `<button>` par `<details>` / `<summary>`, avec les mêmes classes. Le menu reste à sa place dans la
  page ; une règle CSS `:has(details[open])` sur l'en-tête l'affiche sous 1024 px.
- **Rationale** : le navigateur ouvre l'élément lui-même, sans script. L'effet est immédiat, l'état ouvert est natif, un nombre
  pair d'appuis le referme, et la CSP ne change pas (FR-006 à FR-009). Le menu s'ouvre même si les scripts n'arrivent jamais.
- **Alternatives considered** :
  - rejeu des clics d'Angular (`withEventReplay`) : script en ligne de plus dans la CSP, menu ouvert seulement une fois la page
    prête, et tous les autres clics rejoués aussi ;
  - petit script maison : en ligne, il faut une empreinte de plus ; en fichier, un appui peut encore le précéder ;
  - `popover` natif : l'élément sort de la page et perd sa position quand la bannière d'aperçu décale l'en-tête ;
  - masquer le bouton jusqu'à ce que la page soit prête : contraire à FR-006 et fait bouger l'en-tête.

## R-02 — Accord entre l'élément natif et le composant

- **Decision** : `details.open` fait foi. Le signal `open` le recopie à l'événement `toggle` et une fois au démarrage dans le
  navigateur ; fermer (lien, Échap, clic extérieur) modifie `details.open`. Les classes liées au signal restent, comme repli
  des navigateurs sans `:has()`. `aria-expanded` disparaît, car `<summary>` annonce déjà son état.
  Le bouton est en `display: block`, par précaution : d'après le ticket WebKit 230408, VoiceOver tait cet état sur iOS 17.1 si le
  résumé est en `inline-block` (le nôtre était en `inline-flex`, cas voisin non documenté), et le tait toujours avant iOS 17.1.
  Une fois la page prête, le nom du bouton (« Menu », « Fermer le menu ») donne aussi l'état. Rien de cela n'a été essayé sur un iPhone (T017).
- **Rationale** : une seule source d'état évite un bouton annoncé fermé avec un menu ouvert (FR-007).
- **À respecter** : le focus passe au premier lien à l'ouverture, comme aujourd'hui. Pour un menu ouvert avant que la page soit
  prête, il y passe dès qu'elle l'est, si le focus est encore sur le bouton (revue d'accessibilité). Entre-temps, Tab va dans
  le contenu placé sous le menu : fenêtre brève, acceptée. Sans JavaScript, `<details>` est masqué comme l'était le bouton (SPEC 027).
- **Limite** : mesuré dans Chromium et dans WebKit 27.2 (Playwright). Safari sur iPhone, avec VoiceOver, reste à contrôler (T017).

## R-03 — Champs du barème

- **Decision** : attribut `readonly` sur les cinq champs tant que `scale()` est vide ou que `busy()` est vrai.
  Fond gris (`read-only:bg-neutral-bg`) pendant ce temps, pour que le blocage se voie.
- **Rationale** : couvre le chargement, son échec et l'enregistrement (FR-001, FR-003). Contrairement à `disabled`, `readonly` garde
  le focus et laisse lire la valeur (FR-005). Après un refus, la saisie est toujours dans le formulaire.
- **Alternatives considered** : `disabled` (perd le focus) ; fusionner la saisie et les montants reçus (écarté dans la spec) ;
  masquer le formulaire (fait bouger la page).

## R-04 — Message de chargement et exercice abandonné

- **Decision** : « Chargement du barème… » dans la zone `role="status"` déjà présente. La zone reste
  dans la page quand elle est vide (`empty:sr-only`) et le texte y entre 100 ms après le premier affichage : arrivé en même temps
  que la zone, il risque de ne pas être annoncé.
  Chaque demande est numérotée ; seule la réponse de la dernière compte, montants ou erreur.
- **Rationale** : FR-002, FR-004 et premier cas limite. Comparer l'exercice ne suffit pas : en changeant puis en revenant, deux
  demandes portent sur le même, et la seconde réponse effacerait la saisie.

## R-05 — « Historique » pendant le chargement

- **Decision** : naviguer avec l'identifiant de l'adresse (`id()`), et ne demander « Quitter sans enregistrer ? » que si l'action
  chargée est celle de l'adresse et a été modifiée. `isUpdated()` ne change pas : l'enregistrement s'en sert pour une nouvelle action.
- **Rationale** : `isUpdated()` répond « modifié » quand aucune action n'est chargée, d'où la confirmation à tort ; `goToHistory()`
  lit ensuite une action absente, d'où l'absence de navigation. Le formulaire étant masqué pendant le chargement, aucune saisie
  ne peut être perdue (FR-010, FR-011). Si le chargement échoue, le formulaire s'affiche : une saisie faite là demande aussi la
  confirmation.
- **Correction de la spec** : l'entrée et la US3 disaient que le clic « ne fait rien » ; elles décrivent maintenant la
  confirmation sans objet. Les exigences n'ont pas changé.

## R-06 — Contrôles qui échouent si le défaut revient

- **Decision** : retarder les réponses dans Playwright (`page.route`), par une fonction partagée de `support.ts` : 1,5 s pour le
  barème et l'action, 400 ms pour les scripts du site. `openMenu` ne réessaie plus : un seul appui.
- **Rationale** : FR-012 et SC-001 à SC-003. La boucle actuelle de `openMenu` cacherait le retour du défaut.
- **Conséquence** : `site-header.spec.ts`, `site.spec.ts` et `widths.spec.ts` désignent le bouton par
  `button[aria-controls="site-menu"]` ou `aria-expanded` : à adapter sans retirer de vérification.
