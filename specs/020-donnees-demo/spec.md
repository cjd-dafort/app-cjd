# Spécification : Données de démonstration (dev et recette)

**Branche** : `020-donnees-demo` · **Statut** : en cours · **Origine** : demande du bureau — « intégrer les informations de la maquette comme données de test, accessibles en dev et en recette ».

## Contexte

La spec technique (§14) prévoit un jeu de données de démonstration issu des maquettes pour les environnements local et recette. Il n'existait pas : un site fraîchement démarré affiche uniquement des repères `[À CONFIRMER]`. Le chargement passe par l'API d'administration (pas par une migration Flyway) : les photos doivent être traitées par le module médias (variantes WebP/JPEG), et les validations, caches et règles de publication des modules restent ceux de la production.

## Exigences

- **FR-001** Une commande unique (`npm run seed:demo` dans `scripts/`, ou `node scripts/seed-demo.mjs`) charge le contenu de la maquette dans l'environnement visé par `CJD_API_URL` (défaut `http://localhost:8080`).
- **FR-002** Le chargement est **rejouable** : un second passage met à jour sans créer de doublon (actions, membres, partenaires reconnus par leur titre ou leur nom ; médias reconnus par leur nom d'origine).
- **FR-003** Contenu chargé, en FR **et** AR : paramètres (nom, récépissé, date de création, siège, téléphones, e-mail, réseaux, logo), accroche, constat (chiffres et résultats), actions 2024-2025 et 2025-2026 avec photos et résultats, « Qui sommes-nous », bureau (6 membres, portraits), partenaires (3 logos), textes « Devenir partenaire », trois messages de test dans la messagerie. Tout est publié.
- **FR-004** Principe V : une donnée absente de la maquette n'est **pas inventée** : numéros Bankily et Masrvi, bénéficiaire, e-mail de réception des messages restent vides (repère `[À CONFIRMER]` sur le site). Les chiffres non officiels restent marqués (`[57]` → « à confirmer »).
- **FR-005** Refus de s'exécuter si `CJD_API_URL` ressemble à la production (variable `CJD_ENV=production`, ou domaine listé dans `CJD_SEED_FORBIDDEN_HOSTS`) : aucune donnée de démonstration en production.
- **FR-006** Connexion : lien magique d'un compte administrateur existant (`CJD_SEED_EMAIL`, défaut `admin@cjd.local`), lu dans Mailpit (`CJD_MAILPIT_URL`, défaut `http://localhost:8025`). Aucun mot de passe ni secret dans le dépôt.
- **Hors périmètre** : actualités (spec 010) et transparence financière (specs 013-015), non encore construites ; elles seront ajoutées au script par leur spec.

## Critères de réussite

- **SC-001** Sur base vide, après `seed-demo`, `/fr` et `/ar` du site affichent accroche, constat, actions, « Qui sommes-nous », bureau et partenaires sans aucun repère `[À CONFIRMER]` autre que ceux de FR-004.
- **SC-002** Deux exécutions consécutives laissent le même nombre d'actions, de membres, de partenaires et de médias.
- **SC-003** Le script refuse de s'exécuter contre la production.
