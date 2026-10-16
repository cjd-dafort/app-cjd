# Data model — Parité desktop des écrans livrés

Aucune donnée persistée, aucun changement d'API ni de base. Entités de présentation uniquement.

| Entité | Champs | Règles |
|---|---|---|
| Point de rupture | `lg` = 1024 px | Mobile en dessous, desktop à partir de 1024 px (cohérent avec la coque, spec 016) |
| Zone de dépôt (`ui-media-picker`) | état : `idle`, `dragging`, `refused` ; fichier retenu | Même validation que le choix par bouton ; un seul fichier retenu ; l'état `refused` affiche le message d'erreur existant |
| Commande de recadrage | `move(dx, dy)`, `zoom(±)`, `confirm`, `cancel` | Accessibles au pointeur, au clavier et au toucher ; position annoncée (`aria-live`) |
| Ligne d'utilisateur | nom, e-mail, rôle, mode de connexion, dernière activité | Données venues de l'API existante ; aucune donnée de démonstration de la planche |
