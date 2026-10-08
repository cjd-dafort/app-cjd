# infra/ — règles de déploiement

Référence : spec technique §11 et §12, ADR-0004 (e-mail) et ADR-0006 (Compose puis Kubernetes).

- V1 : `compose.yml` + `Caddyfile` + `.env` (jamais commité ; modèle : `.env.example`).
- Ne lis pas et n'écris pas `infra/.env` : demande-moi les valeurs.
- Toute nouvelle configuration passe par une variable d'environnement (prépare la V2 Kubernetes : ConfigMap / SealedSecret).
- Versions d'images figées en production (pas de `latest`).
- Le site SSR n'accepte que les hôtes de `NG_ALLOWED_HOSTS` : ajoute le domaine quand il est connu.
- Commandes Docker qui modifient le serveur de production : jamais sans ma confirmation explicite.
