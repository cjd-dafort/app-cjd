# Research — SPEC 011.1 Journal d'activité

Décisions prises d'après la spec, la SPEC 011 livrée, la spec technique et les planches. Aucun point [NEEDS CLARIFICATION]
ne reste ouvert.

## R-01 Étendre `audit_log`, sans second journal

- **Décision** : ajouter à `audit_log` trois colonnes facultatives : `detail`, `changes` (jsonb) et `search_text` (calculée).
  `label` reste écrit par tous les modules et inchangé.
- **Raison** : le fil de l'accueil, l'historique d'une opération et la purge lisent déjà cette table (FR-025). `label` est une
  phrase complète (« Action « X » : publiée ») : seule, elle ferait doublon avec la colonne « Action » des planches.
- **Écarté** : table fille `audit_log_change` (jointure pour chaque page, l'export et la recherche, sans bénéfice à cette
  échelle) ; tout écrire dans `label` (ni valeurs isolables, ni sens d'écriture correct, voir R-07).

## R-02 Événement `ActivityPerformed` enrichi

- **Décision** : deux composants de plus, `detail` (texte ou `null`) et `changes` (liste d'`ActivityChange`), et un constructeur à
  six arguments conservé. Méthodes `withDetail(…)` et `withChanges(…)`.
- **Raison** : la quarantaine d'appels existants compile sans retouche ; seuls les modules concernés évoluent.
- `ActivityChange(field, from, to, masked)` : `field` est un libellé français (« catégorie »), prêt à afficher. Valeur absente :
  « (vide) » à l'affichage. Donnée sensible, texte long ou image : `from` et `to` à `null` avec `masked = true`, donc
  « photo modifiée » sans valeur.

## R-03 Opérations de caisse : valeurs copiées dans le journal

- **Décision** (plan relu par le porteur de projet, 2026-12-24) : `TransactionService.update` passe à l'événement les
  changements qu'il calcule déjà pour `cash_transaction_change` (SPEC 013.1). Montant, date, compte, catégorie et libellé
  avec leurs valeurs ; bénéficiaire et justificatif sans valeur (FR-005).
- **Raison** : la recherche (FR-017) et l'export (FR-020) portent sur une seule table. Une lecture de la table de la caisse à
  l'affichage rendrait introuvables les anciennes valeurs.
- **Conséquence** : un effacement sur demande concerne deux tables (procédure dans [data-model.md](data-model.md)).
- **Dépendance** : PR #66 (SPEC 013.1) à fusionner avant ce lot.

## R-04 Recherche : colonne calculée par PostgreSQL

- **Décision** : `search_text` est `GENERATED ALWAYS … STORED`, à partir de `coalesce(detail, label)` et des changements, repliés
  par une fonction SQL `audit_fold` : décomposition Unicode, minuscules, retrait des accents et des voyelles arabes, espaces
  entre chiffres supprimés. Chaque mot saisi reçoit le même repli, puis `LIKE` avec échappement de `%`, `_` et `\`.
- **Personne et action** ne sont pas dans la table : le service cherche le mot replié parmi les noms (`UserNames`, moins de dix
  comptes) et les phrases du catalogue, puis passe les identifiants et les codes trouvés à la requête. Pour chaque mot :
  `search_text LIKE … OR user_id = ANY(…) OR action = ANY(…)` ; les mots se cumulent. Un mot du libellé d'auteur automatique
  (« automatique ») ajoute `OR user_id IS NULL`. Pour comparer côté Java, un repli
  équivalent est testé contre la fonction SQL.
- **« 8 500 »** : avant le découpage en mots, seuls les groupes de milliers de la saisie sont collés (un à trois chiffres, puis
  des groupes d'exactement trois : `(?<!\d)\d{1,3}([\s\u00a0\u202f]\d{3})+(?!\d)`). Coller tous les nombres voisins, comme dans
  `search_text`, rendrait « CJD-0009 2026 » ou « 8500 9000 » introuvables (analyse du 2026-12-24).
- **Vérifié le 2026-12-24** sur `postgres:18` jetable : 50 000 lignes, ajout de la colonne en 0,6 s, recherche en 10 ms environ ;
  « 8 500 », « ÉLÈVE » et l'arabe vocalisé sont retrouvés ; une insertion qui ignore les nouvelles colonnes fonctionne.
- **Écarté** : extensions `unaccent` ou `pg_trgm` (à installer sur le serveur, inutiles à cette échelle) ; `label` dans la recherche
  quand un détail existe (résultat sans raison visible).

## R-05 Catalogue des activités

- **Décision** : `ActivityCatalog` (module `dashboard`) associe chaque code d'action à une phrase française et à un domaine. L'API
  renvoie phrase et domaine ; le front et le CSV n'ont aucune table de correspondance.
- **Raison** : une seule source pour l'écran, l'export et la recherche. Le domaine dépend du **code d'action**, pas du type de
  contenu : `report.exported` porte sur `DUES` ou `GRANT` mais relève de « Rapports ».
- Code inconnu : domaine `OTHER`, phrase « a effectué une action » ; jamais masqué. Filtre `OTHER` : codes absents du catalogue.
- **Test de complétude** (SC-007) : `ActivityCatalogTests` relève dans les sources les littéraux ayant la forme d'un code. Tout
  littéral absent du catalogue et de la courte liste des exceptions du test (`title.fr`, `cjd.demo.mode`…) le fait échouer.

## R-06 Données personnelles

- **Membres** : le détail est `CJD-0009`, ou « un membre » sans numéro. Le format vit dans `cards` : `MembershipCard.formatNumber`
  est repris dans `members.api` pour que les deux modules l'utilisent, sans dépendance inverse.
- **Utilisateurs** : nom d'affichage, jamais l'e-mail. **Messages** : rien d'autre que le fait. **Membres du bureau et
  partenaires** : nom affiché, déjà public sur le site.
- **Connexions** : « Mot de passe · Chrome · Android », avec le `DeviceLabel` déjà utilisé par « Mon compte ». Le contrôleur lit
  l'en-tête ; seul le libellé court est enregistré, jamais l'en-tête ni l'adresse IP.
- `ActivityPrivacyTests` déclenche chaque type d'activité avec des données repères et vérifie leur absence.

## R-07 Sens d'écriture des valeurs

- **Décision** : l'API renvoie les changements structurés ; le front met champ, ancienne et nouvelle valeur dans des `<bdi>` séparés.
- **Raison** : dans un texte d'un seul bloc, « نقل → مدرسة » s'affiche à l'envers et l'ancienne valeur semble la nouvelle.
- Le lecteur d'écran entend « remplacé par » (texte masqué), la flèche est décorative.
- **CSV** : `champ : ancienne → nouvelle`, avec les isolats Unicode U+2068 / U+2069 autour d'une valeur contenant de l'arabe.

## R-08 Dates

- **Décision** : nouvelle fonction `activityMoment(iso, now, { grouped })` à côté de `relativeDate`, sans changer celle-ci (accueil).
  Tableau : « lundi à 09:12 », « 28 sept. 2026 à 16:02 ». Sous un intitulé de jour passé : « 09:12 ». `dayHeading` donne
  « Aujourd'hui », « Hier », « Lundi », puis la date.
- Les périodes sont converties en `from` / `to` par le front, en jours de Nouakchott (`period.ts`, testé en fin de mois).

## R-09 Export

- **Décision** : `GET /api/admin/audit-log/export.csv`, comme les autres exports ; lecture et inscription dans la même transaction.
  L'activité d'export est écrite juste avant la validation : elle n'est donc pas dans le fichier.
- Le front le demande par `HttpClient` (pas un simple lien) pour montrer l'attente et l'échec (FR-022). `saveBlob` passe de
  `pages/cards` à `shared`.
- Texte de l'activité : « 124 lignes · Caisse · du 24 nov. au 24 déc. 2026 ». Une recherche est signalée par « avec
  recherche », sans le mot (FR-021).

## R-10 Écran

- **Décision** : la page actuelle est découpée en filtres, tableau (à partir de 1024 px), liste par jour (au-dessous) et détail
  partagé. Le balisage diffère : signal `wide` existant, une seule des deux formes dans le DOM.
- Pagination conservée dans la page (seul usage du dépôt). `ui-activity-feed` n'est plus utilisé ici ; son mode `exact`, sans
  autre usage, est retiré.
- **Écarts avec les planches**, soumis à `verification-maquette` : recherche et export sur mobile ; membre désigné par son
  numéro ; mention de conservation complétée ; nombre d'activités, pagination, états vide et erreur.
