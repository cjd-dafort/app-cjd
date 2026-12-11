# Feature Specification: Rapports, subventions et transparence

**Feature Branch**: `015-rapports-transparence`

**Created**: 2026-11-01 (mise à jour le 2026-12-11)

**Status**: Draft

**Input**: `docs/specs-input/015-rapports-transparence/spec-input.md` (SPEC 015, priorité P2 du module Finances, dépend de SPEC 013, 014 / 022, 008, et 006 pour le rattachement à une action). Décisions déjà prises : §6 de la spec fonctionnelle, points 27 à 29 ; clarifications des SPEC 013 (exercice, catégories, options de don reportées ici), 014 et 022 (cotisation mensuelle).

## Maquettes de référence *(mandatory for UI features)*

Une planche mobile (390 px) ET une planche desktop (1440 px) par écran ; même priorité, acceptées ensemble. Aucun défilement horizontal de 360 à 1920 px.

Planches lues dans l'artifact de maquette le 2026-12-11 :

| Écran | Mobile | Desktop |
|---|---|---|
| Rapports financiers (backoffice) | `BO-Mobile-Rapports` | `BO-PC-Rapports` |
| Section « Transparence » du site | `Site-Transparence` | `Site-Transparence-Desktop` |

Écrans **sans planche** dans la maquette : formulaire de subvention, rapport d'une subvention, préparation de la synthèse publique (texte, aperçu, publication), rattachement d'une opération. Ils reprennent les motifs des planches existantes (formulaires de BO-*-Operation, listes et cartes de BO-*-Rapports) ; voir *Assumptions*.

## Contexte

Module Finances : produire les bilans demandés par l'assemblée générale et par les bailleurs, suivre les subventions et publier, si le bureau le souhaite, une synthèse chiffrée sur le site. La publication est **toujours volontaire** et **agrégée**. Les rapports se calculent à partir de la caisse (SPEC 013) et des cotisations (SPEC 014, cotisation mensuelle de la SPEC 022) ; ils ne créent aucune opération.

## Clarifications

### Session 2026-12-11

Questions posées au porteur de projet pendant `/speckit-specify` (conflits entre la maquette et spec-input).

- Q: La maquette annonce « Bilan de l'AG · PDF signable » et « Bilan complet (PDF) » sur le site, alors que la décision n° 27 retient CSV + impression. Que veut-on ? → A: Impression navigateur : une page mise en page que le navigateur imprime ou enregistre en PDF, sans bibliothèque PDF ; sur le site, « Bilan complet (PDF) » ouvre la version publique imprimable de la synthèse. Les libellés « PDF » de la maquette sont gardés.
- Q: La section « Ils ont financé cette année » cite des bailleurs et des donateurs particuliers consentants ; spec-input interdit toute donnée nominative de donateur. Que publie-t-on ? → A: Les bailleurs organisations (logo ou nom) des subventions de l'exercice et le nombre de donateurs particuliers, sans aucun nom de particulier. L'option « nom cité dans le bilan public » reportée par la SPEC 013 n'est pas reprise.

Questions tranchées par l'agent pendant `/speckit-clarify` (option recommandée, conforme aux SPEC 008 et 013 et aux principes de sobriété et de simplicité) ; le bureau peut les revoir.

- Q: Si plusieurs exercices ont une synthèse publiée, laquelle le site montre-t-il ? → A: Une synthèse par exercice ; le site montre seulement la plus récente publiée (exercice le plus récent). Publier un exercice plus récent la remplace sur le site ; les précédentes restent consultables au backoffice, sans archive publique.
- Q: La caisse n'enregistre pas l'identité des donateurs : comment obtenir le « nombre de donateurs particuliers » ? → A: On publie le nombre de recettes validées de catégorie « Don » de l'exercice, sous la forme « Et N dons de particuliers. Merci. » ; aucun chiffre saisi à la main, aucun champ « donateur » ajouté à la caisse.
- Q: D'où vient le logo d'un bailleur cité sur le site ? → A: Une subvention peut être liée à un partenaire existant (SPEC 007) ; le site montre alors son logo, sinon le nom du bailleur en texte. Aucun téléversement de logo dans cette spec.
- Q: Une subvention peut-elle être supprimée ? → A: Seulement si aucune opération n'y est rattachée ; sinon elle se clôture. Comme les catégories et les comptes de la SPEC 013, rien de ce qui a servi n'est effacé.
- Q: Les groupes publics de dépenses et les catégories « directement aux élèves » se règlent-ils une fois pour toutes ou par synthèse ? → A: Par synthèse, pré-remplis avec les réglages de la synthèse précédente (ou ceux de la maquette pour la première) ; une catégorie de dépense absente de tout groupe tombe dans le dernier groupe, pour que le total publié reste égal au total des dépenses.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Voir le bilan de l'exercice (Priority: P1)

Le trésorier ouvre « Rapports », choisit un exercice et voit d'un coup d'œil les recettes, les dépenses, le résultat et l'argent disponible, la répartition par catégorie, l'évolution mois par mois et les soldes de chaque compte.

**Why this priority**: c'est l'obligation envers l'assemblée générale et l'écran d'entrée du module ; toutes les autres histoires s'y rattachent.

**Independent Test**: sur un jeu d'opérations connu, les quatre totaux, les répartitions par catégorie, les barres mensuelles et le tableau des soldes correspondent à un calcul fait à la main.

**Acceptance Scenarios**:

1. **Given** un exercice choisi dans le sélecteur (libellé « Exercice 2025-2026 », suivi de « (clôturé) » si l'exercice est terminé ou « (en cours) » sinon), **When** l'écran s'affiche, **Then** je vois quatre chiffres : Recettes, Dépenses, Résultat de l'exercice (recettes − dépenses, signé et coloré) et « Disponible au [dernier jour de l'exercice ou aujourd'hui] » (somme des soldes de tous les comptes à cette date), en MRU.
2. **Given** le bilan affiché, **When** je regarde « Recettes par catégorie » et « Dépenses par catégorie », **Then** chaque catégorie montre son montant et sa part en pourcentage, triées de la plus grande à la plus petite, avec une barre proportionnelle.
3. **Given** le bilan affiché, **When** je regarde « Recettes et dépenses par mois », **Then** un graphique montre, pour chaque mois de septembre à août, une barre de recettes et une barre de dépenses ; toucher ou survoler une barre donne le montant exact, et le détail chiffré est aussi accessible sans le graphique.
4. **Given** un écran d'ordinateur, **When** je regarde « Soldes par compte », **Then** chaque compte montre son solde au début de l'exercice, ses entrées, ses sorties et son solde à la fin ; une ligne « Total » les additionne. Entrées et sorties comprennent les transferts entre comptes, mais le total n'en tient pas compte. Au téléphone, ce tableau est remplacé par une liste de cartes, sans défilement horizontal.
5. **Given** des dépenses « À valider » datées de l'exercice, **When** j'ouvre le bilan, **Then** une mention indique leur nombre (« Les opérations à valider sont exclues des rapports (N sur cet exercice) ») et elles ne comptent dans aucun total.
6. **Given** un exercice en cours, **When** j'ouvre le bilan, **Then** il est signalé comme provisoire (« Exercice non clôturé »).

---

### User Story 2 - Suivre une subvention ou un don d'un bailleur (Priority: P1)

Le trésorier crée la subvention « Bailleur X » de 500 000 MRU, y rattache une recette de 250 000 MRU et une dépense de 80 000 MRU ; l'écran affiche reçu 250 000, dépensé 80 000 (32 %), reste 170 000.

**Why this priority**: les bailleurs exigent un suivi par subvention ; c'est la donnée de base du rapport bailleur (US3).

**Independent Test**: le scénario ci-dessus donne exactement les montants annoncés, sur la liste « Subventions » de l'écran Rapports comme sur la fiche.

**Acceptance Scenarios**:

1. **Given** je crée une subvention (bailleur, intitulé, montant accordé, période, référence de la convention, action concernée facultative), **When** je l'enregistre, **Then** elle apparaît dans la liste « Subventions » avec le bailleur, l'intitulé, une barre « % du reçu dépensé » et la ligne « Reçu X · dépensé Y (P %) · reste Z MRU », où reste = reçu − dépensé.
2. **Given** une opération de la caisse, **When** je la rattache à une subvention et/ou à une action (SPEC 006), **Then** le rattachement est enregistré et tracé ; une opération validée peut être rattachée, détachée ou rattachée ailleurs après coup sans que son montant, sa date, son compte, sa catégorie ou son justificatif changent.
3. **Given** des dépenses rattachées dont le total dépasse le montant accordé, **When** j'ouvre la subvention, **Then** un avertissement « Dépassement de N MRU » s'affiche.
4. **Given** une convention au format PDF, **When** je la joins à la subvention, **Then** elle est stockée dans l'espace privé et lisible seulement par un administrateur ou un trésorier.
5. **Given** une subvention dont la période est terminée, **When** je la marque « Clôturée », **Then** elle quitte la liste par défaut des subventions en cours mais reste consultable et son rapport reste disponible.

---

### User Story 3 - Produire un rapport pour un bailleur (Priority: P2)

Je choisis une subvention et je vois ses opérations rattachées, leurs justificatifs, les totaux par catégorie et le solde de la subvention.

**Why this priority**: demande explicite des bailleurs, mais elle suppose US2.

**Independent Test**: sur la subvention de US2, le rapport liste les 2 opérations et un solde de 170 000 MRU ; l'export CSV contient les mêmes lignes.

**Acceptance Scenarios**:

1. **Given** une subvention, **When** je touche « Rapport », **Then** je vois l'en-tête de la subvention (bailleur, intitulé, période, référence, accordé, reçu, dépensé, reste, à recevoir = accordé − reçu), la liste des opérations rattachées (date, libellé, catégorie, montant, référence du justificatif) et les totaux par catégorie.
2. **Given** le rapport ouvert, **When** j'exporte, **Then** je télécharge un CSV des opérations rattachées et je peux obtenir une version imprimable qui liste les justificatifs référencés ; l'export est inscrit au journal d'activité.

---

### User Story 4 - État des cotisations de l'exercice (Priority: P2)

J'ouvre l'état des cotisations de l'exercice et je vois combien de membres sont à jour, partiels, en retard ou exemptés, le total encaissé et le total attendu. Avec « Version publique », aucun nom n'apparaît.

**Why this priority**: information demandée par l'assemblée générale.

**Independent Test**: sur un jeu de membres connu, les compteurs et les totaux correspondent à l'écran Cotisations (SPEC 022) ; la version publique ne contient aucun nom.

**Acceptance Scenarios**:

1. **Given** un exercice, **When** j'ouvre l'état des cotisations, **Then** je vois le nombre de membres par statut (À jour, Partiel, En retard, Exempté, Montant à confirmer, définis par la SPEC 022), le total encaissé, le total dû à ce jour et le total attendu sur l'exercice entier.
2. **Given** « Version publique » choisie, **When** j'affiche ou j'imprime l'état, **Then** seuls les compteurs et les totaux apparaissent, sans aucun nom de membre.
3. **Given** l'écran Rapports, **When** je touche « Cotisations par membre », **Then** je télécharge l'export nominatif de la SPEC 022 (réservé au bureau) ; l'export est inscrit au journal d'activité.

---

### User Story 5 - Exporter les documents de l'assemblée générale (Priority: P2)

Depuis l'écran Rapports, j'obtiens en un geste le bilan de l'AG, le journal des opérations de l'exercice et les cotisations par membre.

**Why this priority**: l'AG a besoin de documents à distribuer ; la maquette en fait un bloc « Exports ».

**Independent Test**: chaque export de l'exercice choisi contient exactement les chiffres affichés à l'écran, et chacun apparaît au journal d'activité.

**Acceptance Scenarios**:

1. **Given** un exercice choisi, **When** je touche « Bilan de l'AG », **Then** j'obtiens le bilan de US1 mis en page pour l'assemblée générale (en-tête de l'association, exercice, totaux, répartitions, soldes par compte, mention provisoire si l'exercice est en cours, emplacements de signature du trésorier et du président), dans une page imprimable que le navigateur imprime ou enregistre en PDF (voir *Clarifications*).
2. **Given** un exercice choisi, **When** je touche « Journal des opérations », **Then** je télécharge le CSV du journal de caisse (SPEC 013) filtré sur cet exercice.
3. **Given** n'importe quel export, **When** il est produit, **Then** il est inscrit au journal d'activité (qui, quoi, quel exercice, quand).

---

### User Story 6 - Publier une synthèse sur le site (Priority: P2)

L'administrateur prépare la synthèse de l'exercice, la prévisualise puis la publie ; sur `/fr` et `/ar`, la section « Transparence » apparaît. Il la dépublie, elle disparaît.

**Why this priority**: transparence envers les membres, les donateurs et le public, si le bureau le souhaite.

**Independent Test**: publier, vérifier la section sur le site dans les deux langues et dans les deux formats ; dépublier, vérifier qu'elle disparaît de la page, de la navigation et du plan du site.

**Acceptance Scenarios**:

1. **Given** l'administrateur prépare la synthèse d'un exercice, **When** il l'ouvre, **Then** elle est pré-remplie avec des chiffres **agrégés** de l'exercice : total des ressources et leur répartition par grande catégorie (montant et pourcentage), total des dépenses et leur répartition par grand poste (montant et pourcentage), montant restant disponible (résultat), et la part des dépenses « allées directement aux élèves ».
2. **Given** la synthèse en préparation, **When** l'administrateur regroupe les postes de dépenses, **Then** il peut réunir plusieurs catégories sous un intitulé public FR et AR (ex. « Fonctionnement, communication et frais ») et indiquer quelles catégories comptent comme « directement aux élèves ».
3. **Given** la synthèse en préparation, **When** il rédige les textes FR et AR (introduction, phrase sur la part aux élèves, phrase sur l'argent restant disponible), **Then** ils sont enregistrés dans la version de travail ; un avertissement rappelle qu'aucun nom de membre ou de donateur particulier ne doit y figurer.
4. **Given** une synthèse en préparation, **When** il touche « Aperçu », **Then** la section s'ouvre avec la version de travail, signalée par un bandeau « Aperçu — non publié ».
5. **Given** une synthèse prête, **When** il touche « Publier », **Then** la section « Transparence » apparaît sur le site dans la minute, conforme à `Site-Transparence` et `Site-Transparence-Desktop`, avec la mention « Bilan publié le [date] » ; l'écran Rapports montre la carte « Transparence sur le site » avec la pastille « Publié », la date, « Voir sur le site » et « Republier ».
6. **Given** aucune synthèse publiée, **When** un visiteur consulte le site, **Then** la section n'apparaît pas et aucun lien n'y mène (navigation, plan du site).
7. **Given** une synthèse publiée, **When** les opérations de l'exercice changent ensuite, **Then** la synthèse publiée ne change pas tant que l'administrateur ne la republie pas ; l'écran Rapports signale que les chiffres ont changé depuis la publication.
8. **Given** une synthèse sans texte AR, **When** un visiteur consulte le site arabe, **Then** la section est masquée en arabe (comme le reste du site, SPEC 008) ; la publication avertit l'administrateur de ce manque.
9. **Given** une synthèse publiée, **When** l'administrateur la dépublie, **Then** la section disparaît du site dans la minute.
10. **Given** la section publiée, **When** un visiteur la consulte, **Then** il voit les boutons « Faire un don » (vers la section de soutien) et « Bilan complet (PDF) », qui ouvre la version publique imprimable de la synthèse (le navigateur l'imprime ou l'enregistre en PDF), et la mention « Les montants individuels des dons ne sont jamais publiés ».
11. **Given** la section publiée, **When** un visiteur regarde « Ils ont financé cette année », **Then** il voit le logo (ou à défaut le nom) des bailleurs organisations dont une subvention a reçu un versement validé sur l'exercice, puis « Et N dons de particuliers. Merci. » (N = nombre de recettes « Don » validées de l'exercice), sans aucun nom de particulier ; l'administrateur peut retirer un bailleur de cette liste avant la publication (voir *Clarifications*).

---

### Edge Cases

- Subvention versée en plusieurs fois : plusieurs recettes rattachées ; le « reçu » est leur somme.
- Subvention sans aucune recette rattachée : reçu 0, la barre « % dépensé » affiche 0 % (pas de division par zéro), « reste » peut être négatif si des dépenses sont déjà rattachées et s'affiche alors comme avertissement.
- Opération annulée (SPEC 013, US7) et sa contre-passation se neutralisent dans tous les rapports ; l'originale reste listée dans le rapport bailleur avec la mention « Annulée ». Une contre-passation hérite du rattachement de l'originale.
- Dépense « À valider » ou « Rejetée » rattachée à une subvention : visible dans le rapport avec son statut, exclue des totaux.
- Transfert entre comptes : ne compte ni en recette ni en dépense ; il n'est pas rattachable à une subvention.
- Exercice sans aucune opération : le bilan affiche des zéros et « Aucune opération sur cet exercice » ; la synthèse ne peut pas être publiée.
- Résultat nul ou négatif : la synthèse publique ne dit pas « restent disponibles » ; elle affiche le texte prévu pour ce cas (rédigé par l'administrateur), sans montant négatif mis en avant.
- Pourcentages arrondis : la somme affichée fait toujours 100 % (la dernière part absorbe l'écart d'arrondi) ; une part inférieure à 1 % s'affiche « < 1 % ».
- Montant élevé : séparateur de milliers (« 1 250 000 MRU »), chiffres occidentaux sur les deux langues.
- Catégorie renommée ou désactivée après la publication : la synthèse publiée garde les intitulés figés au moment de la publication.
- Deux administrateurs publient en même temps : une seule publication est prise en compte, l'autre voit « Rechargez » (même règle de version que la SPEC 013).
- Subvention avec opérations rattachées : « Supprimer » n'est pas proposé, seulement « Clôturer ».
- Nouvelle catégorie de dépense créée après la préparation de la synthèse : elle rejoint le dernier groupe et l'écran le signale avant la publication.
- Exercice choisi qui n'est pas encore commencé : il n'est pas proposé dans le sélecteur.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: L'accès aux rapports et aux subventions DOIT être réservé aux rôles Administrateur et Trésorier ; seul l'administrateur DOIT préparer, publier, republier ou dépublier la synthèse publique (le trésorier voit son état). Un Éditeur reçoit un refus (403) et ne voit pas l'entrée « Rapports ».
- **FR-002**: Les totaux des rapports DOIVENT être calculés uniquement à partir des opérations validées et non neutralisées par une annulation ; les transferts NE DOIVENT compter ni en recette ni en dépense. L'exercice est l'année scolaire (1er septembre → 31 août), comme en SPEC 013.
- **FR-003**: Le bilan d'exercice DOIT fournir : recettes, dépenses, résultat, disponible à la fin de l'exercice (ou à aujourd'hui pour l'exercice en cours), recettes et dépenses par catégorie (montant et pourcentage), recettes et dépenses par mois, soldes par compte (début, entrées, sorties, fin, avec total hors transferts), et le nombre de dépenses « À valider » exclues.
- **FR-004**: Le système DOIT gérer des subventions (bailleur, intitulé, montant accordé, période, référence de convention, convention en fichier privé, action facultative, statut En cours / Clôturée) et calculer reçu, dépensé, part du reçu dépensée, reste (reçu − dépensé), à recevoir (accordé − reçu) et dépassement (dépensé − accordé quand il est positif) à partir des opérations validées rattachées.
- **FR-005**: Le rattachement d'une opération à une subvention et/ou à une action DOIT pouvoir être ajouté, changé ou retiré sans modifier le montant, la date, le compte, la catégorie ni le justificatif d'une opération validée (immuabilité de la SPEC 013). Chaque changement DOIT être tracé (qui, quand, avant, après).
- **FR-006**: Le système DOIT fournir le rapport par subvention et l'état des cotisations de l'exercice (compteurs par statut de la SPEC 022, encaissé, dû à ce jour, attendu sur l'exercice), avec une « Version publique » de l'état des cotisations sans aucun nom.
- **FR-007**: Le bilan, le rapport par subvention et l'état des cotisations DOIVENT être exportables en CSV (UTF-8 avec BOM, séparateur `;`, ouvrable dans Excel) et disponibles en version mise en page pour l'impression. L'écran Rapports DOIT regrouper les exports « Bilan de l'AG », « Journal des opérations » (journal de la SPEC 013 filtré sur l'exercice) et « Cotisations par membre » (export de la SPEC 022).
- **FR-008**: La synthèse publique DOIT suivre le cycle version de travail / version publiée (Enregistrer / Aperçu / Publier, §3.4 de la spec fonctionnelle). Le contenu publié est une copie figée (chiffres agrégés, intitulés des groupes et textes FR et AR) indépendante des opérations, des catégories et des réglages ultérieurs.
- **FR-009**: La synthèse publique DOIT contenir : l'exercice, le total des ressources et sa répartition par grande catégorie, le total des dépenses et sa répartition par groupe défini par l'administrateur (montant et pourcentage), la part des dépenses « directement aux élèves », le montant restant disponible, les bailleurs cités (nom et logo du partenaire lié, s'il existe) et le nombre de dons de particuliers, les textes FR et AR et la date de publication. Une version imprimable publique de la synthèse DOIT être accessible depuis la section (« Bilan complet (PDF) »).
- **FR-010**: La synthèse publique NE DOIT contenir aucune donnée nominative de membre ni de bénéficiaire de dépense, aucun justificatif, aucune référence de convention, et NE DOIT PAS exposer le montant d'une opération individuelle. Les seuls noms publiés sont ceux des bailleurs organisations retenus par l'administrateur ; aucun nom de donateur particulier n'est publié, seulement le nombre de recettes « Don » validées de l'exercice.
- **FR-011**: Le site DOIT afficher la section « Transparence » (page d'accueil, navigation et plan du site) seulement quand une synthèse est publiée dans la langue consultée, et la retirer dans la minute qui suit une dépublication.
- **FR-012**: L'écran Rapports DOIT montrer l'état de la synthèse (Non publiée, Publiée le [date], Modifiée depuis la publication) avec « Voir sur le site » et, pour l'administrateur, « Republier ».
- **FR-013**: Chaque création, modification et clôture de subvention, chaque rattachement, chaque export, chaque publication, republication et dépublication DOIT être inscrit au journal d'activité, sans contenu de justificatif ni de convention.
- **FR-014**: Tous les écrans de cette spec DOIVENT exister au téléphone et sur ordinateur, conformes aux planches citées ; les graphiques DOIVENT avoir une alternative textuelle et le détail chiffré DOIT rester accessible sans eux.
- **FR-015**: Une subvention NE DOIT être supprimable que si aucune opération n'y est rattachée ; sinon elle se clôture.
- **FR-016**: Le site NE DOIT montrer qu'une synthèse : la plus récente publiée. Chaque groupe public de dépenses DOIT réunir des catégories distinctes, et toute catégorie de dépense de l'exercice DOIT appartenir à un groupe (le total des groupes égale le total des dépenses).

### Key Entities

- **Subvention**: bailleur, intitulé, montant accordé (entier MRU), début, fin, référence de convention, convention (fichier privé), action facultative, partenaire facultatif (SPEC 007, pour le logo), statut (En cours `ONGOING`, Clôturée `CLOSED`), créée par, date.
- **Rattachement d'opération**: opération, subvention facultative, action facultative, modifié par, date ; historique des changements.
- **Synthèse publique**: une par exercice ; exercice, version de travail et version publiée, chiffres agrégés figés, groupes de dépenses (intitulés FR et AR, catégories réunies, « directement aux élèves »), textes FR et AR, statut (brouillon, publiée), publiée par, date de publication.
- **Bilan d'exercice** (calculé, non stocké) : totaux, répartitions, séries mensuelles, soldes par compte.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Le bilan d'un exercice de 500 opérations s'affiche en moins de 3 secondes, et ses totaux égalent la somme des opérations validées non annulées (contrôle automatisé sur un jeu d'opérations aléatoires, transferts et annulations compris).
- **SC-002**: Un administrateur publie la synthèse au téléphone en moins de 3 minutes une fois les textes rédigés.
- **SC-003**: Aucune réponse publique ni aucune page publique ne contient de nom de membre, de bénéficiaire de dépense, de justificatif ou de montant d'opération individuelle (test automatisé sur les pages rendues et les réponses).
- **SC-004**: Sans synthèse publiée, le site ne contient ni section « Transparence », ni lien vers elle, ni entrée dans le plan du site (test automatisé).
- **SC-005**: Le trésorier produit le rapport d'un bailleur (CSV et version imprimable) en moins de 1 minute à partir de l'écran Rapports.
- **SC-006**: 100 % des actions de rapports et de subventions refusent un Éditeur et une requête sans session ; 100 % des exports et des publications apparaissent au journal d'activité (tests automatisés).

## Assumptions

- **Exercice** : année scolaire, bascule au 1er septembre (SPEC 013). Un exercice est dit « clôturé » quand son 31 août est passé ; il n'y a pas d'acte de clôture ni de verrouillage de la saisie en V1 (décision n° 28) ; le bilan reste recalculable.
- **Chiffres** : occidentaux sur `/ar`, comme dans le reste du site (décision n° 29).
- **Excel** : les exports « Excel » de la maquette sont des CSV ouvrables dans Excel, comme pour la caisse (clarification de la SPEC 013 du 2026-12-04).
- **Modèle des bailleurs** : pas de modèle imposé ; rapport générique.
- **Part « directement aux élèves »** : calculée à partir des catégories que l'administrateur désigne comme telles dans la synthèse (pré-cochées : « Cours et fournitures », « Transport », « Restauration ») ; jamais saisie à la main.
- **Groupes publics de dépenses** : pré-remplis comme dans la maquette (« Cours et fournitures » ; « Transport des enseignants et des élèves » ; « Repas pendant les sessions » ; « Fonctionnement, communication et frais » réunissant Fonctionnement, Communication, Frais financiers et Autre) ; les intitulés arabes ne sont pas inventés : laissés vides et signalés `[À CONFIRMER]` jusqu'à leur saisie par le bureau, ce qui bloque la publication en arabe (le français peut être publié seul, US6.8) ; voir research R-07.
- **Nombre de membres** : cité par spec-input dans la synthèse publique mais absent de la maquette ; la maquette fait foi, il n'est pas publié en V1.
- **« Validé par le trésorier et le président »** : la maquette porte cette mention ; elle est reprise comme texte fixe, sans nom de personne et sans circuit de validation supplémentaire.
- **Écrans sans planche** (formulaire de subvention, rapport bailleur, état des cotisations, préparation de la synthèse, rattachement, pages d'impression) : écart à la constitution II déclaré dans `plan.md` (*Complexity Tracking*) par le porteur de projet le 2026-12-11 ; composés à partir des motifs des planches existantes, livrés dans les deux formats ; validation du bureau `[À CONFIRMER]` à la relecture de la livraison.
- **Fichiers privés** : la convention suit les règles des justificatifs de la SPEC 013 (espace privé, PDF, 15 Mo au maximum).
- **Version obligatoire** : modifier une subvention, publier ou dépublier exige la version affichée (règle de la SPEC 013) ; une version périmée renvoie « Rechargez ».

## Dependencies

- SPEC 013 (opérations, comptes, catégories, journal, justificatifs, journal d'activité), SPEC 014 et 022 (statuts et export des cotisations), SPEC 006 (actions), SPEC 008 (section du site, déjà prévue et masquée tant qu'aucun bilan n'est publié), SPEC 003 (espace privé), SPEC 007 (logos des partenaires, réutilisés pour les bailleurs cités quand le bailleur y figure).
