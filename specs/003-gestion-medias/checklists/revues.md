# Revues avant fusion — SPEC 003 (2026-10-09)

| Revue | État | Constats | Suite |
|---|---|---|---|
| `revue-securite` | terminée | 1 bloquant, 4 importants, 5 mineurs | tous traités (voir ci-dessous) |
| `revue-a11y-rtl` | terminée | 2 bloquants, 6 à corriger, remarques | tous traités sauf 2 remarques mineures |
| `revue-spec` | terminée (relancée) | aucun bloquant ; 5 points à corriger, remarques | points 1 à 5 traités (voir ci-dessous) |

## Sécurité

| ID | Constat | Réponse |
|---|---|---|
| B1 | Décodeur WebP natif de 2020 (CVE-2023-4863) | Lecteur natif désenregistré (`LecteursSurs`), WebP reçus lus par `imageio-webp` en Java pur ; test `LecteursSursTests` |
| I1 | Un éditeur pouvait modifier ou supprimer le logo du club | Contrôle ADMIN dans `modifier` et `supprimer` ; test `unEditeurNePeutNiModifierNiSupprimerLeLogoDuClub` |
| I2 | `prive/` protégé par une seule règle Caddy | Vérifié en vrai : 15 chemins détournés → 404/400. Second volume non servi : à reprendre en SPEC 012 |
| I3 | Mémoire / concurrence / recadrage non limité | Permis pris avant la lecture du fichier, `OutOfMemoryError` → 503, recadrage soumis à `LimiteEnvois` |
| I4 | Pas de limite de corps sur le logo des paramètres | Caddy : 3 Mo sur `/api/admin/parametres/logo` ; Tomcat vide jusqu'à 20 Mo |
| M1 | Fonctions CSS sans `url(` (`image-set()`, `src()`…) | Refusées dans les valeurs et feuilles de style SVG |
| M2 | Récursion non bornée dans l'assainisseur | 32 niveaux et 5 000 éléments au plus, 422 (jamais 500) |
| M3 | Caractères bidirectionnels dans le nom d'origine | Retirés (types Unicode FORMAT et séparateurs) |
| M4 | Chemin disque dans les journaux | Aucun changement : un 500 n'expose pas son message |
| M5 | Filtre `prive/` sensible à la casse (développement) | Comparaison en minuscules |

## Accessibilité, RTL, maquettes

| # | Constat | Réponse |
|---|---|---|
| 1 | Repère arabe de `cjd-image` écrit en français | Traduction arabe `[الوصف بانتظار التأكيد]` — **à faire valider par le bureau** |
| 2 | Barre de progression recouverte par les boutons | Boutons masqués pendant l'envoi |
| 3 | Anneau de focus du cadre rogné | `outline-offset` négatif + liseré intérieur blanc |
| 4 | Boutons sans lien avec la photo concernée | `aria-describedby` vers le libellé du bloc |
| 5 | Ordre et forme des boutons ≠ maquette | « Changer » (icône appareil photo) puis « Recadrer », pilules arrondies |
| 6 | `aria-live` relisant chaque pourcentage | Texte fixe annoncé, pourcentage `aria-hidden` |
| 7 | Erreurs de description non reliées aux champs | `aria-invalid` + `aria-describedby` vers l'erreur |
| 8 | Repli de `cjd-image` avec `aria-label` vide | `role`/`aria-label` seulement s'il y a une description, sinon `aria-hidden` |
| Remarques | `aria-describedby` du cadre, `aria-valuetext` du zoom, aide mentionnant Échap, défilement du fond verrouillé | faits |
| Remarques non traitées | annonce de la position du cadre dans une région `aria-live` ; trait intérieur contre les photos très claires (partiellement couvert par le liseré) | à évaluer en recette |

## Conformité à la spec

Verdict : FR-001 à FR-017 et SC-001 à SC-007 couverts ; aucun écart bloquant.

| # | Constat | Réponse |
|---|---|---|
| 1 | FR-004 / SC-004 : orientation EXIF redressée seulement pour les JPEG | `OrientationExif` : PNG (`eXIf`) et WebP (`EXIF`) ; 8 orientations testées contre le chemin JPEG |
| 2 | T060 cochée sans le test `unEchecDeSuppressionDeFichierEstRepris` | Test ajouté (dossier en lecture seule, puis balayage de la nuit suivante) |
| 3 | T070 cochée sans vérification automatique du contrat | `ContratMediasTests` (Java) et `media.contrat.spec.ts` (TypeScript) |
| 4 | T072 : contrôles Caddy et image Docker non faits | Faits avec le vrai `Caddyfile` et l'image `eclipse-temurin:25-jre` ; **a révélé et fait corriger** une CSP des SVG non appliquée |
| 5 | T075 : revue à consigner | Ce document |
| Remarques | `ServiceMediasLocal` hors tâches ; `imageio-webp` absente de T001 ; message du logo ; fichier sans type MIME ; risque des usages | `plan.md` « Périmètre » (service local, garde des fournisseurs d'usage), T001 et T003 annotées, extension acceptée sans type MIME |
| Remarque non traitée | La traduction arabe du repère reste à valider par le bureau | — |
