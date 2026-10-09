# Quickstart — Page d'accueil : accroche

Guide de validation de bout en bout. Les détails d'API sont dans [contracts/accroche-api.yaml](contracts/accroche-api.yaml),
ceux des données dans [data-model.md](data-model.md).

## Prérequis

```bash
docker compose -f infra/compose.dev.yml up -d          # PostgreSQL, Mailpit
export CJD_APERCU_SECRET=$(openssl rand -hex 32)       # facultatif en développement (clé aléatoire sinon)
cd api && ./mvnw spring-boot:run                        # applique V004__accroche.sql
cd web && npm run start:site                            # http://localhost:4200
cd web && npm run start:admin                           # http://localhost:4300
```

Un compte administrateur existe (SPEC 001). Un Éditeur sert aux tests de refus.

## Parcours de validation (US1 à US4)

1. **Rien de publié** — ouvrir `http://localhost:4200/fr` et `/ar` : titre, introduction, boutons et photo affichent le
   repère `[À CONFIRMER]` (`[بانتظار التأكيد]` en arabe). *(cas limite « première mise en ligne »)*
2. **Enregistrer ne publie pas** — connecté en administrateur, ouvrir `/page-accueil`, saisir un titre FR, le mot
   « réussir » (présent dans le titre), l'introduction, les deux libellés, choisir une photo 3:2 avec ses descriptions
   FR et AR, cliquer « Enregistrer ». Le site reste inchangé ; l'état affiche « Brouillon ». *(US1-1, US1-4)*
3. **Aperçu** — cliquer « Aperçu » : la page d'accueil s'ouvre avec la version de travail et le bandeau « Aperçu — non
   publié ». Retirer `?apercu=…` de l'adresse : le site montre la version publiée. *(US1-3, US1-5)*
4. **Mot en valeur** — dans l'aperçu, le mot est en or. Saisir un mot absent du titre : le message « Doit apparaître tel
   quel dans le titre » apparaît et rien n'est enregistré. *(US2)*
5. **Publier** — cliquer « Publier » ; si l'arabe est incomplet, l'avertissement liste les champs vides et propose de
   confirmer. Rechargez `/fr` : le nouveau titre s'affiche dans la minute ; l'état passe à « Publié ». *(US1-2, US4)*
6. **Modifications non publiées** — modifier le titre, enregistrer : l'état affiche « Modifications non publiées », la date
   et l'auteur ; le site garde l'ancien titre. *(US4-3, US4-4)*
7. **Conflit** — ouvrir l'écran dans deux navigateurs, enregistrer dans le premier puis dans le second : le second reçoit
   « Une autre personne a modifié l'accroche. Rechargez la page. » *(FR-016)*
8. **Éditeur** — connecté en Éditeur : `GET /api/admin/accroche` répond 403 « Accès réservé aux administrateurs ».
   *(FR-001)*

Contrôle sans interface :

```bash
curl -s 'http://localhost:8080/api/public/accroche?lang=fr'              # version publiée
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:8080/api/admin/accroche   # 401 sans session
```

## Commandes de test

```bash
cd api && ./mvnw verify                     # Testcontainers : intégration + Modulith verify
cd web && npm run build && npm test         # Vitest + axe
cd web && npx playwright test e2e/accroche.spec.ts
```

## Scénarios d'acceptation → tests

| Scénario | Test (emplacement) | Niveau |
|---|---|---|
| US1-1 Enregistrer ne change pas le site | `EnregistrementAccrocheTests.siteInchange` | API (intégration) |
| US1-2 Publier → visible dans la minute | `PublicationAccrocheTests.visibleApresPublication` (cache vidé après commit) | API |
| US1-3 Aperçu avec bandeau | `ApercuAccrocheTests.brouillonAvecJetonValide` + `accueil.spec.ts` (bandeau) | API + composant |
| US1-4 Brouillon jamais visible d'un visiteur | `PublicationAccrocheTests.visiteurNeVoitQueLePublie` | API |
| US1-5 Jeton invalide, expiré ou absent → version publiée sans bandeau ni erreur | `ApercuAccrocheTests.jetonExpire` / `jetonFalsifie` / `finaliteInconnue` / `apercuSansJeton` | API |
| US1-6 Lien d'aperçu valide ouvert sans session → version de travail | `ApercuAccrocheTests.jetonValideSansSession` | API |
| US2-1 Mot en or | `decouper-titre.spec.ts` + `accroche.spec.ts` | Unitaire + composant |
| US2-2 Mot absent du titre refusé | `MotValeurAccrocheTests.motAbsentDuTitre` + `ValidationAccrocheTests` + écran (message par champ) | Unitaire + API + composant |
| US2-3 Mot vide : titre entier | `decouper-titre.spec.ts` | Unitaire |
| US2-4 Première occurrence seulement | `decouper-titre.spec.ts` | Unitaire |
| US3-1 Photo 3:2 + descriptions | `page-accueil.spec.ts` (sélecteur `ACCROCHE`) ; `PhotoAccrocheTests.emplacementImpose` | Composant + API |
| US3-2 Description FR ou AR absente → publication refusée | `PhotoAccrocheTests.descriptionFrManquante` / `descriptionArManquante` | API |
| FR-018 Description de la photo en ligne modifiée → effet immédiat, avertissement à l'écran | `PhotoAccrocheTests.descriptionDeLaPhotoEnLigne` / `photoPublieeId` + `page-accueil.spec.ts` (avertissement) | API + composant |
| US3-3 Nouvelle photo non publiée : l'ancienne reste visible | `PhotoAccrocheTests.anciennePhotoTantQueNonPublie` | API |
| US4-1/2/3 États Brouillon / Publié / Modifications non publiées | `EtatAccrocheTests` (5 lignes du tableau de `data-model.md`) | API + composant |
| US4-4 Date et auteur | `EtatAccrocheTests.auteurEtDate` | API |
| US4-5 Avertissement arabe incomplet | `ArabeIncompletTests.arabeIncompletAvertit` + écran (confirmation) | API + composant |
| US4-7 Accroche jamais publiée : le site affiche des repères, l'écran le dit | `EtatAccrocheTests.repereTantQueJamaisPubliee` + `page-accueil.spec.ts` (encadré) | API + composant |
| US4-6 Journal | `JournalAccrocheTests` (enregistrée, publiée) | API |
| Cas : intro > 220 | `EnregistrementAccrocheTests.limites` + `ValidationAccrocheTests` (+ compteur rouge à l'écran, `champ-compteur.spec.ts`) | API + unitaire + composant |
| Cas : libellé de bouton FR vide non publiable, AR vide publiable | `PublicationAccrocheTests.boutons` | API |
| Cas : balisage affiché comme texte | `accroche.spec.ts.texteBrut` ; `EnregistrementAccrocheTests.controlesBidiRefuses` | Composant + unitaire |
| Cas : conflit simultané (409) | `ConcurrenceAccrocheTests` (deux versions, course réelle à deux threads) | API |
| Cas : photo supprimée → emplacement de repli | `accroche.spec.ts.photoIntrouvable` | Composant |
| Cas : repère visible pour un champ AR vide | `accroche.spec.ts.repereArabe` | Composant |
| Cas : première mise en ligne | `AffichageAccrocheTests.rienDePublie` | API |
| FR-001 / SC-005 Éditeur et visiteur refusés | `AutorisationsAccrocheTests` : 401 et 403 sur les 4 routes admin, corps invalide compris | API |
| FR-017 Publication incomplète en français | `PublicationAccrocheTests.champsFrancaisObligatoires` | API |
| SC-002 Publication < 60 s | `PublicationAccrocheTests.visibleApresPublication` (contrôle du cache) + E2E | API + E2E |
| SC-003 Brouillon jamais visible | `PublicationAccrocheTests.visiteurNeVoitQueLePublie` | API |
| SC-006 Journal à chaque enregistrement et publication | `JournalAccrocheTests` | API |
| Garde de la SPEC 003 (nettoyage des médias) | `AccrocheMediaUsageTests` : photo publiée **et** photo du brouillon comptent comme usage | API |
| Modularité | `ModulesContenusTests` : `contenus` ne dépend que de `commun`, `medias.api`, `auth.api` ; `modules.verify()` | Modulith |
| Migration | `MigrationV004Tests` (base vide, ligne unique, contraintes de longueur) | API |
| Accessibilité | `a11y.spec.ts` (écran en FR, bloc du site en FR et AR, bandeau d'aperçu) | axe |
| SC-001 3 minutes au téléphone | `e2e/accroche.spec.ts` (390 px) : modifier et publier en 10 interactions au plus (14 avec la photo, T058) ; chronométrage manuel à la recette (T070) | E2E + manuel |
| Contrat | `ContratAccrocheTests` (routes et champs de `accroche-api.yaml`) ; `accroche.contrat.spec.ts` (types TypeScript) | API + unitaire |

## Mesures de recette (2026-10-09)

**T066 — poids et vitesse** (build de production du site, serveur de rendu derrière un relais qui joue le rôle de Caddy, photo de **5,1 Mo** téléversée par le sélecteur ; profil réseau « 4G lente » de Lighthouse émulé avec le protocole Chrome DevTools — 150 ms d'aller-retour, 1,6 Mbit/s, processeur ralenti 4 fois, cache désactivé, écran de 390 px). Lighthouse lui-même n'a pas été lancé : à refaire sur le VPS avec Caddy (compression activée).

| Page | Poids au premier chargement | LCP | Détail |
|---|---|---|---|
| `/fr` | **481 Ko** (0,47 Mo) | **1 876 ms** | HTML 13,5 Ko · CSS 22,4 Ko · JS 300 Ko (non compressé : le relais ne compresse pas) · photo WebP 960 px **143,5 Ko** · API 1,1 Ko |
| `/ar` | **481 Ko** (0,47 Mo) | **1 876 ms** | idem |

Objectifs : poids < 1 Mo ✅ ; LCP < 2,5 s ✅. La photo de 5 Mo n'est jamais servie telle quelle : le navigateur charge la variante de 143 Ko. La photo est chargée en priorité (`loading="eager"`, `fetchpriority="high"`).

**T067 — sans JavaScript** (JavaScript désactivé dans le navigateur, même build) : le HTML rendu par le serveur contient déjà
- en **français** (`lang="fr"`, `dir="ltr"`) : le titre, le mot en or (`#accroche-mot-valeur`), l'introduction, les deux boutons, la photo (`<picture>`) et sa description ;
- en **arabe** (`lang="ar"`, `dir="rtl"`) : la photo avec sa **description arabe**, et, pour les champs arabes non renseignés, le repère `[بانتظار التأكيد]` (jamais le texte français).
