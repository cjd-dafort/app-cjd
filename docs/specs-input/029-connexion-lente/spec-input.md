### SPEC 029 — Écrans fiables sur connexion lente

**Branche** `029-connexion-lente` · **Priorité** P1 · **Dépend de** 006.2, 008, 022, 027

Demande de l'utilisateur du 2026-12-25 : corriger les trois défauts relevés pendant l'intégration des SPEC 011.1 et 027. Chacun
a été reproduit en ralentissant le chargement, puis relu dans le code de `main` (6287b5e). Aucun nouvel écran, aucune planche
modifiée.

### Constats

1. **Barème des cotisations** : les champs acceptent la saisie avant l'arrivée des montants enregistrés ; à leur arrivée, la
   saisie est effacée sans avertissement. La lecture du code montre le même effet pour une saisie faite pendant
   l'enregistrement, et des champs encore modifiables après un chargement en échec.
2. **Menu du site au téléphone** : le bouton est affiché avant de pouvoir répondre. Un appui fait trop tôt est perdu ; avec un
   chargement retardé de 400 ms, 0 premier appui sur 8 a ouvert le menu.
3. **Historique d'une action, sur ordinateur** : pendant tout chargement d'une action, donc aussi juste après sa création, le
   lien « Historique » est affiché mais ne mène pas à l'historique : il demande « Quitter sans enregistrer ? » sans aucune saisie,
   et « Quitter » ferme seulement la boîte. Sur téléphone, le lien n'apparaît qu'une fois l'action chargée.

### Contrainte connue

Le rejeu des clics fourni par le cadre applicatif du site a été écarté (`site/src/app/app.config.ts`) : il ajoute des scripts
en ligne, que la politique de sécurité de production bloque. Celle-ci n'admet que deux scripts en ligne, au contenu fixe et
reconnus par leur empreinte (`infra/snippets.caddy`). La correction du menu ne doit pas affaiblir cette politique.

### Hors périmètre

Autres écrans du backoffice qui remplissent un formulaire après un chargement (non vérifiés) ; autres boutons du site
(copier un numéro ou un lien, imprimer) ; formulaire de contact, qui fonctionne déjà pendant le chargement ; travail hors
connexion.
