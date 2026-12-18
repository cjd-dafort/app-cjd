# Quickstart : valider la SPEC 001.3

1. `docker compose -f infra/compose.dev.yml up -d` ; `cd api && CJD_DEMO_MODE=true ./mvnw spring-boot:run` ;
   `cd web && npm run start:admin` (4300).
2. Connecté en administrateur, ouvrir Réglages → « Utilisateurs et rôles » (desktop) et Plus → même entrée (mobile).
3. Vérifier : colonnes, filtres Tous/Administrateurs/Éditeurs/Trésoriers/Invitations ; inviter un éditeur
   (e-mail visible dans Mailpit, lien 7 jours) ; « Gérer » : changer le rôle, fermer les sessions, désactiver,
   réactiver ; sur le seul administrateur, radios et désactivation bloquées avec le message.
4. Onglet « Rôles et permissions » : matrice 3 colonnes, lecture seule.
5. Connecté en éditeur : l'entrée est absente et `/settings/users` refuse l'accès.
6. Tests : `cd api && ./mvnw verify` ; `cd web && npm run build && npm test` ; Playwright mobile et desktop ; FR et AR.
