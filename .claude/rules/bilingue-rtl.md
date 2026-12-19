---
paths:
  - "web/**"
  - "api/**"
---
# Bilingue FR/AR et écriture de droite à gauche

## Bilingue à égalité (constitution I)

- Tout texte visible du site existe en FR et AR.
- Aucun texte d'interface codé en dur dans `site` : dictionnaires `web/projects/site/src/i18n/fr.json` **et**
  `ar.json`, mêmes clés dans les deux **(hook : i18n-keys)** : écriture de `ar.json` qui laisse une divergence =
  refus ; clé ajoutée au FR seul = avertissement.
- Contenus éditoriaux en paires `*_fr` / `*_ar` ; côté API, `@Embeddable BilingualText(fr, ar)` → colonnes
  `xxx_fr`, `xxx_ar`.

## RTL

- Uniquement des utilitaires et propriétés CSS logiques **(hook : rtl)** : `ms-*`, `me-*`, `ps-*`, `pe-*`,
  `start-*`, `end-*`, `text-start`, `margin-inline-*`, `inset-inline-*`.
- Interdits dans `web/projects/**` : `ml-*`, `mr-*`, `pl-*`, `pr-*`, `left-*`, `right-*`, `text-left`, `text-right`,
  `rounded-tl/tr/bl/br-*`, `float-left/right`, `scroll-ml-*`…, `margin-left/right`, `padding-left/right`.
- Exception admise : les variantes `ltr:` / `rtl:` (surcharge explicite d'un sens, ex. icône directionnelle).
- Limite du hook : en `.ts`, seules les chaînes `class`/`host`/`template` sont analysées ; une constante de classes
  (`const BTN = 'ml-2…'`) lui échappe : la revue `revue-a11y-rtl` reste le filet.
- La langue et `dir` sont posés par `LanguageService` dans le résolveur de route du site, pour que le HTML serveur
  soit déjà correct.
