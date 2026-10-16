# Plan : Données de démonstration (spec 020)

- **Choix** : script Node 24 sans dépendance (`scripts/seed-demo.mjs`, client dans `scripts/lib/client.mjs`, contenu dans `scripts/demo/data.mjs`) qui appelle l'API d'administration, plutôt qu'une migration `R__demo.sql` (§14 de la spec technique) : les photos doivent passer par le module médias (variantes, recadrage), et les validations, caches et règles de publication restent ceux de la production. Écart consigné ici ; la spec technique en dit « migration », l'intention (jeu de données de démonstration en dev et recette) est tenue.
- **Connexion** : lien magique lu dans Mailpit (dev et recette relaient vers Mailpit, §14), ou mot de passe via `CJD_SEED_PASSWORD`.
- **Rejouable** : singletons (paramètres, accroche, constat, « Qui sommes-nous », textes partenaires) mis à jour par version ; actions, membres et partenaires reconnus par titre / nom ; médias réutilisés quand le nom d'origine est identique ; messages de test ajoutés une seule fois.
- **Sources** : planches `Desktop`, `Desktop-AR`, `BO-PC-Bureau` de l'artifact des maquettes ; photos de `docs/design/images/`.
- **Hypothèses** : dates des actions sans jour précis (démonstration) ; une action « en vedette » par année scolaire (recensement 2024-2025, soutien au bac 2025-2026).
- **Dépendances** : aucune.
