<!-- À coller dans /speckit.constitution -->

## 2. Constitution du projet

> À coller dans `/speckit.constitution`. Ces principes s'imposent à toutes les specs, plans et tâches.

1. **Bilingue à égalité.** Chaque texte visible du site existe en FR et en AR. L'AR s'affiche de droite à gauche (`dir="rtl"`, mise en page miroir), avec une police adaptée (Readex Pro). Aucune chaîne n'est codée en dur dans l'interface publique : tout vient des contenus ou des fichiers de traduction.
2. **Mobile et desktop à égalité.** Chaque écran du site et du backoffice a une maquette mobile (390 px) et une maquette desktop (1440 px), livrées, testées et acceptées ensemble ; la mise en page bascule à 1024 px. Toute fonction est réalisable au téléphone comme sur ordinateur. Zones tactiles d'au moins 44 × 44 px sur mobile ; clavier, souris et glisser-déposer sur desktop.
3. **Sobre en données.** Les visiteurs sont souvent sur réseau mobile lent. La page d'accueil pèse moins de 1 Mo au premier chargement, images comprises, et s'affiche sans JavaScript (rendu serveur).
4. **Accessible.** Niveau WCAG 2.2 AA : contrastes, libellés de champs, navigation au clavier, focus visible, `prefers-reduced-motion` respecté pour toutes les animations.
5. **Rien d'inventé.** Une donnée manquante s'affiche comme repère provisoire visible (`[À CONFIRMER]`), jamais comme une valeur plausible. Le backoffice signale chaque repère restant.
6. **Le bureau garde la main.** Un contenu publié ne change sur le site que lorsqu'un membre clique sur « Publier ». Toute modification est tracée (qui, quoi, quand).
7. **Sécurité par défaut.** Pas d'inscription publique au backoffice, comptes créés par invitation. Mots de passe hachés (Argon2id ou bcrypt), sessions en cookie `HttpOnly; Secure; SameSite=Lax`, protection CSRF, limitation de débit sur la connexion et le formulaire public. Les données personnelles des messages sont minimisées.
8. **Simple à exploiter.** Un seul VPS, `docker compose up -d` suffit à tout démarrer. Sauvegarde quotidienne automatique de la base et des médias.
9. **Testé avant d'être livré.** Chaque scénario d'acceptation devient un test automatisé (back : JUnit + Testcontainers ; front : tests de composants + un test E2E Playwright par parcours P1, exécuté en format mobile et en format desktop).
10. **Fidèle aux maquettes.** Palette (bleu nuit `#0A2A5E`, bleu `#1654A6`, or `#F5B400`, fond `#F4F2EC`), typographies (Bricolage Grotesque pour les titres, Readex Pro pour le texte), composants et libellés suivent l'artifact de maquettes, dans ses versions mobile et desktop.

## Règles vérifiables (spec technique §13)

**Contrôle constitution** (à ajouter à `/speckit.constitution`, vérifié par `/speckit.analyze`) :
- [ ] Aucun texte visible du site codé en dur hors `fr.json` / `ar.json`
- [ ] Aucune propriété CSS physique (`left`, `right`, `margin-left`…) dans `site` et `ui`
- [ ] Chaque route `/api/admin/**` a un test « 401 sans session » et, si réservée, « 403 pour un éditeur »
- [ ] Chaque migration Flyway est rejouée sur base vide en CI
- [ ] Aucune dépendance front ajoutée sans justification dans le `plan.md` (poids du site)
