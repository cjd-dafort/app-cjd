# Bilan des revues — SPEC 002 (2026-10-09)

Revues lancées sur l'arbre de travail de la branche `002-parametres-site` (rien n'était encore commité).
Aucun point bloquant ni critique dans les trois revues.

## revue-spec

Toutes les exigences FR-001 à FR-014 et SC-001 à SC-006 sont couvertes, aux reports près déjà écrits dans le plan
(intégration dans les pages du site : SPEC 004/008 ; envoi de la copie des messages : SPEC 009 ; tableau de bord : SPEC 011).

| Constat | Suite donnée |
|---|---|
| `PUT {"logo": ""}` vidait le logo, contrairement au contrat | Corrigé : `Normaliseurs` refuse le logo avant le cas « vide » ; test `lAdresseDuLogoVideNePasseJamaisParLeLot` ; contrat précisé |
| Message « doit commencer par 2, 3 ou 4 » absent de la spec | Ajouté aux hypothèses de `spec.md` |
| Lien « Paramètres du site » + badge ajouté à l'accueil | Conservé : minime, cohérent avec FR-005 ; le vrai tableau de bord reste à la SPEC 011 |
| `required=false` sur `lang` trompeur | Commentaire ajouté (le 400 en français vient de `Langue.depuis`) |
| SC-001 sans mesure chronométrée | Parcours E2E vérifie < 2 min à titre indicatif |

## revue-securite

| Constat | Gravité | Suite donnée |
|---|---|---|
| Image très compressée (8000 × 8000) : mémoire | Moyen | Corrigé : plafond de 16 millions de pixels avant décodage ; test `uneImageAuxTresNombreusPixelsEstRefuseeAvantDecodage` |
| Pas de limite de débit sur le téléversement | Moyen | Corrigé : au plus 2 décodages simultanés, sinon 429 |
| Caractères de contrôle dans les textes libres (journal) | Faible | Corrigé : refusés par `NormaliseurTexte` |
| Course lecture/éviction du cache public | Faible | Corrigé : `expireAfterWrite=30s` (borne la durée d'une valeur périmée) |
| `http://` accepté puis non rendu en lien | Faible | Corrigé : promu en `https://` |
| Test d'un éditeur avec fichier > 2 Mo | Faible | Ajouté : reste un 403 |
| Fichiers de logo orphelins après un arrêt brutal | Faible | Accepté (inoffensif) ; nettoyage périodique à prévoir avec la SPEC 003 |

## revue-a11y-rtl

| Constat | Suite donnée |
|---|---|
| Section repliée contenant une erreur : focus perdu | Corrigé : la section est dépliée avant le focus ; test ajouté |
| Bouton collant pouvant masquer le champ focalisé (WCAG 2.4.11) | Corrigé : `scroll-padding-bottom: 6rem` dans `admin/src/styles.css` |
| Région d'avertissements créée déjà remplie | Corrigé : région toujours présente, `empty:hidden` |
| Erreur d'un champ persistante après correction | Corrigé : effacée à la saisie ; test ajouté |
| Minuteur de « Numéro copié » jamais annulé | Corrigé : nettoyé à la destruction |
| `aria-disabled` sur le champ fichier | Conservé : le blocage du double envoi est fait par le code et « Envoi du logo… » est annoncé |
| Deux boutons « Copier le numéro » au même nom accessible (Bankily / Masrvi) | **Reporté aux SPEC 004/008** (placement dans les pages) : prévoir un libellé distinct par moyen de don |
| Libellés arabes `نسخ الرقم` / `تم نسخ الرقم` | **À faire valider par le bureau** (traduction du développeur) |
| Repère `[…]` forcé en `ltr` dans une page arabe ; pas de repère arabe | À traiter en SPEC 004/008 si le bureau fournit des repères arabes |
| Flèches « ← » / « → » en dur | Sans effet (backoffice en français) ; à revoir si le backoffice devient bilingue |
| `aria-controls` vers un id absent quand la section est repliée | Accepté, sans gravité |

## Écart avec la maquette

La maquette « BO mobile · Paramètres » place « Recevoir les messages du formulaire sur » sous *Contact* et n'a ni
nom de l'association, ni date de création, ni logo. La spec (FR-002) prévaut : ces champs sont ajoutés et
« Recevoir les messages… » reste dans *Réseaux et notifications*. Les sections suivent l'ordre de la maquette.
La section « Utilisateurs » de la maquette est un lien vers l'écran de la SPEC 001 (`/parametres/utilisateurs`).
