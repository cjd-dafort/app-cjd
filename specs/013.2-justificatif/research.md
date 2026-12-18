# Research — SPEC 013.2

## R-01 — Série de justificatifs : « 1 sur N »
- **Decision**: la série d'une opération = justificatif actuel (`transaction_id`) + versions remplacées
  (`replaced_from` = id de l'opération), triés par `uploaded_at` décroissant ; exposée par `receipts` dans le détail.
- **Rationale**: c'est la seule pluralité réelle de la SPEC 013 (FR-007 : un justificatif remplacé reste archivé) ; aucune
  migration, `replaced_from` existe (V013_1).
- **Alternatives**: plusieurs pièces actives par opération (changerait la SPEC 013, saisie, validation) → hors périmètre ;
  route `GET /transactions/{id}/receipts` dédiée → un champ du détail suffit, le détail est déjà chargé.

## R-02 — Lecture d'un PDF dans la visionneuse
- **Decision**: images en `<img>` (même origine, cookie de session) ; PDF rendus par `pdfjs-dist` (chunk chargé à la
  demande) sur `<canvas>`, page par page, avec le même zoom  ; en cas d’échec de chargement, message « Réessayer » (FR-007) avec « Télécharger » en complément.
  Dépendance > 20 ko **acceptée par le porteur le 2026-12-18** (`conventions.md`).
- **Rationale**: la CSP interdit `frame-ancestors` (donc `<iframe>`/`<object>` du justificatif) et les PDF intégrés ne
  s'affichent pas sur la plupart des navigateurs mobiles ; le moteur par canvas marche partout, hors ligne de
  rendu natif, sans `blob:`. Worker servi depuis `'self'`.
- **Alternatives**: iframe/`<object>` (bloqué par la CSP, absent sur mobile) ; assouplir la CSP (affaiblit la sécurité
  pour toute l'application) ; PDF ouvert dans un nouvel onglet comme aujourd'hui (ne satisfait pas la spec sur
  téléphone) ; convertir les PDF en images côté serveur (nouvelle dépendance serveur, altère le fichier).
- **Risque CSP (analyse C1)**: la CSP actuelle n'a ni `worker-src` ni `'wasm-unsafe-eval'` ; pdf.js récent charge un worker et des modules WebAssembly (JPX, couleurs). « CSP inchangée » n'est donc **pas démontré** : l'essai T012b tranche. La lecture du PDF dans la visionneuse est obligatoire (décision du porteur, 2026-12-18) : on cherche d'abord une configuration sans WebAssembly (pdf.js sans décodeurs WASM), puis `worker-src 'self'`, puis en dernier recours `'wasm-unsafe-eval'`, ce dernier changement de CSP étant soumis au porteur avant application.
- **Résultat de l'essai T012b (2026-12-18)**: avec la CSP exacte de `infra/snippets.caddy` (`default-src 'self'`, sans `blob:`, `worker-src` et `'wasm-unsafe-eval'` absents) et `pdfjs-dist` 6.5.438 configuré `useWasm: false`, worker, polices, cmaps et profils ICC servis depuis `/admin/assets/pdfjs/` : un PDF de 2 pages est ouvert et dessiné sur canvas (texte rendu), **aucune violation de CSP en console** (Chromium, Playwright). **La CSP reste inchangée.** Limite connue : sans WebAssembly, les images JPEG 2000 / JBIG2 d'un PDF se décodent par les replis JavaScript de pdf.js (plus lents), ce qui reste acceptable pour des reçus.
- **Exigence**: la lecture du PDF dans la visionneuse est obligatoire ; « Télécharger » reste un complément, jamais un remplacement.

## R-03 — Téléchargement et en-têtes
- **Decision**: `GET /receipts/{id}?download=1` renvoie `Content-Disposition: attachment` ; sans paramètre, `inline`
  comme aujourd'hui. `Cache-Control: private, no-store` et `nosniff` inchangés ; mêmes rôles (ADMIN, TREASURER).
  Le bouton « Télécharger » est un lien `download` vers cette adresse (pas de `blob:`, CSP inchangée).
- **Rationale**: aucune route nouvelle, droits hérités, pas de modification de CSP.
- **Alternatives**: attribut `download` seul (ignoré si en-tête inline sur certains navigateurs) ; route séparée.

## R-04 — Dialogue plein écran
- **Decision**: élément `<dialog>` natif (`showModal`) comme `bo-confirm-dialog` : focus piégé, Échap, fond inerte. Le
  bouton retour du navigateur ferme la visionneuse : une entrée d'historique est ajoutée à l'ouverture et retirée à la
  fermeture ; le composant rend le focus à la vignette appelante.
- **Rationale**: règles d'accessibilité du projet, comportement identique mobile et desktop.
- **Alternatives**: CDK Overlay (plus lourd pour le même résultat) ; route dédiée (perdrait la saisie en cours,
  contredit SC-005).

## R-05 — Gestes, RTL, mouvement
- **Decision**: zoom 25 % à 400 % (boutons, molette, pincement par Pointer Events), déplacement par glissement quand
  zoomé, rotation par quarts de tour ; flèches « Précédent/Suivant » inversées en RTL ; transitions désactivées sous
  `prefers-reduced-motion`. Réinitialisation du zoom et de la rotation à chaque changement de justificatif.
- **Alternatives**: bibliothèque de zoom d'image (dépendance inutile pour ce besoin).

## R-06 — Opération liée sur ordinateur
- **Decision**: la visionneuse reçoit un résumé (libellé, compte, montant signé, auteur, date, statut) tiré du détail
  déjà chargé ; depuis le panneau « À valider » (qui ne possède que `receiptId`), un appui charge le détail
  (`GET /transactions/{id}`) puis ouvre la visionneuse avec la série.
- **Rationale**: aucun nouvel appel API ; la série et le contexte viennent d'une seule source.
- **Alternatives**: élargir `TransactionSummary` (alourdit chaque ligne du journal).

## R-07 — Retour à l'écran d'origine
- **Decision**: la visionneuse est un enfant de l'écran appelant (pas de navigation) : l'état (saisie, filtre,
  défilement) est conservé par construction.

## R-08 — Maquettes
- **Decision**: planches lues dans `docs/design/sources/BO-Mobile-Justificatif.dc.html` et `BO-PC-Justificatif.dc.html`
  (copies de secours, synchronisation du 15/12/2026) : mobile « Justificatif · 1 sur N », fournisseur, montant, ligne
  d'infos (nom du fichier, « pincez pour zoomer ») ; PC « Fermer », nom du fichier, « Opération liée » (montant,
  libellé, compte · date · saisie par), mention « Justificatif privé… », « Retour à la dépense ». Les données de
  démonstration (« Librairie », 8 500 MRU) ne sont pas recopiées. Les planches de l'artifact vivant restent à
  confronter par `verification-maquette` avant l'implémentation (écarts soumis au porteur).
