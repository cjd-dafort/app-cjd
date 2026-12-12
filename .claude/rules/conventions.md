# Conventions transverses

S'applique à tout le dépôt.

## Langue

- **Langue du code : anglais** (ADR-0008). Tous les identifiants : classes, méthodes, variables, fichiers, paquets,
  sélecteurs, routes du backoffice, chemins REST (`/api/admin/news`), tables et colonnes SQL, champs JSON, valeurs
  d'énumération, propriétés `cjd.*`, variables d'environnement `CJD_*`, clés Transloco, noms de méthodes de test
  (`editorCannotDeleteAction()` ; `@DisplayName` en français autorisé).
- Restent en français : commentaires, messages utilisateur, libellés du backoffice, documentation, specs, commits.
- Les URL publiques du site (`/fr/…`, `/ar/…`) sont du contenu, pas du code.
- Traduction des termes métier : `docs/glossary.md`, une seule traduction par terme ; l'y ajouter avant de coder.

## Contenu

- **Rien d'inventé** : une donnée manquante s'affiche en repère `[À CONFIRMER]`. N'invente ni chiffres, ni noms, ni
  numéros de téléphone ou de don. Les données de démonstration de la maquette ne sont jamais recopiées comme contenu.

## Dépendances

- Préférer celles de la spec technique. Ajouter sans demander une dépendance standard, maintenue, sous licence
  permissive et utile à la spec en cours ; la justifier dans `plan.md` et dans le message de commit.
- Demander seulement si elle pèse > 20 ko côté front, est sous licence copyleft ou change l'architecture.

## Commits

- Conventional Commits en français, avec la spec en portée : `feat(006): publication d'une action`.
