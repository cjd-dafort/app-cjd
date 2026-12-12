---
paths:
  - "web/**"
  - "api/**"
---
# Bilingue FR/AR et écriture de droite à gauche

## Bilingue à égalité (constitution I)

- Tout texte visible du site existe en FR et AR.
- Aucun texte d'interface codé en dur dans `site` : dictionnaires `web/projects/site/src/i18n/fr.json` **et**
  `ar.json`, mêmes clés dans les deux **(hook : i18n-keys)** — clé ajoutée au FR seul = avertissement ; écriture
  de `ar.json` qui laisse une divergence = refus.
- Contenus éditoriaux en paires `*_fr` / `*_ar` ; côté API, `@Embeddable BilingualText(fr, ar)` → colonnes
  `xxx_fr`, `xxx_ar`.

## RTL

- Uniquement des utilitaires et propriétés CSS logiques **(hook : rtl)** : `ms-*`, `me-*`, `ps-*`, `pe-*`,
  `start-*`, `end-*`, `text-start`, `margin-inline-*`, `inset-inline-*`.
- Interdits dans `web/projects/**` : `ml-*`, `mr-*`, `pl-*`, `pr-*`, `left-*`, `right-*`, `text-left`, `text-right`,
  `margin-left/right`, `padding-left/right`.
- La langue et `dir` sont posés par `LangueService` dans le résolveur de route du site, pour que le HTML serveur
  soit déjà correct.
