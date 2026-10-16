### SPEC 002 — Paramètres du site

**Branche** `002-parametres-site` · **Priorité** P1 · **Dépend de** 001

#### User Scenarios & Testing

**US1 — Renseigner les numéros de don (P1, administrateur)**
*Pourquoi* : sans numéros, le bloc « Faire un don » affiche des repères provisoires et ne collecte rien.
*Test indépendant* : saisir un numéro Bankily, enregistrer, voir le numéro sur le site public.

1. **Étant donné** le champ « Numéro Bankily » vide, **quand** j'ouvre le site, **alors** il affiche `[NUMÉRO BANKILY]`.
2. **Quand** je saisis `22 XX XX XX` et enregistre, **alors** le site affiche ce numéro dans la minute.
3. **Quand** je saisis un numéro qui n'a pas 8 chiffres, **alors** l'enregistrement est refusé avec le message « Le numéro doit contenir 8 chiffres ».

**US2 — Mettre à jour les coordonnées et réseaux (P1)**
1. **Quand** je modifie le téléphone principal, **alors** le lien « Écrire sur WhatsApp » du site utilise le nouveau numéro.
2. **Étant donné** le champ « Chaîne YouTube » vide, **alors** l'icône YouTube n'apparaît pas sur le site.

**US3 — Choisir qui reçoit les messages (P1)**
1. **Quand** je change l'adresse « Recevoir les messages du formulaire sur », **alors** les messages suivants sont copiés à cette adresse.

#### Edge Cases
- Numéro saisi avec espaces, tirets ou indicatif `+222` : normalisé (8 chiffres stockés, affichage groupé `XX XX XX XX`).
- URL de réseau social sans `https://` : complétée ; domaine incohérent (ex. lien Facebook dans le champ LinkedIn) : avertissement, pas de blocage.
- Le badge « N champs à compléter » compte les champs obligatoires vides ou contenant encore un repère `[…]`.

#### Requirements
- **FR-001** : Seul un administrateur DOIT pouvoir modifier les paramètres.
- **FR-002** : Le système DOIT gérer les groupes de paramètres suivants :
  - *Dons par mobile* : numéro Bankily, numéro Masrvi, nom du bénéficiaire ;
  - *Contact* : téléphone principal (utilisé pour WhatsApp), second téléphone, e-mail public, siège FR / AR ;
  - *Association* : nom FR / AR, récépissé, date de création, logo ;
  - *Réseaux et notifications* : Facebook, LinkedIn, YouTube (facultatif), e-mail destinataire des messages du formulaire.
- **FR-003** : Un paramètre vide DOIT produire sur le site le repère provisoire correspondant (ex. `[NUMÉRO MASRVI]`) ou masquer l'élément s'il est facultatif (réseaux).
- **FR-004** : Les modifications de paramètres DOIVENT être visibles sur le site sans étape de publication, au plus 60 s après l'enregistrement.
- **FR-005** : Le système DOIT afficher le nombre de champs obligatoires à compléter, en en-tête de page et sur le tableau de bord.
- **FR-006** : Chaque enregistrement DOIT être inscrit au journal (champ modifié, ancienne et nouvelle valeur, sauf pour les champs sensibles).

**Key Entities**
- **Paramètre** : clé, valeur, groupe, obligatoire (oui/non), repère provisoire, modifié par, modifié le. *(Ligne unique « paramètres du site » ou table clé/valeur — au choix du plan.)*

#### Success Criteria
- **SC-001** : Un administrateur renseigne les deux numéros de don au téléphone en moins de 2 minutes.
- **SC-002** : Après mise en ligne, le site ne contient plus aucun repère `[…]` lié aux paramètres (contrôle automatisé sur le HTML rendu).

#### Points ouverts
- `[NEEDS CLARIFICATION: nom exact du bénéficiaire affiché dans Bankily et Masrvi]`
- `[NEEDS CLARIFICATION: faut-il un numéro Sedad ou un RIB en plus de Bankily et Masrvi ?]`
