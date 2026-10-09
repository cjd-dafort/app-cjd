### SPEC 018 — Backoffice installable (PWA)

**Branche** `018-pwa-backoffice` · **Priorité** P2 · **Dépend de** 016 · **Origine** : spec fonctionnelle v1.2, §3.1 (« installable sur le téléphone »).

**Maquette** : aucune nouvelle planche ; icône et écran de lancement aux couleurs du club (bleu nuit `#0A2A5E`, or `#F5B400`).

#### User Scenarios & Testing

**US1 — Installer le backoffice sur l'écran d'accueil (P1)**
*Test indépendant* : sur Chrome Android, le navigateur propose « Installer » ; l'icône ouvre le backoffice en plein écran, sur la page d'accueil du backoffice.
1. **Étant donné** que j'ouvre `/admin/`, **quand** le navigateur évalue l'installabilité, **alors** le manifeste, les icônes (192, 512, maskable) et le service worker sont valides.
2. **Quand** je lance l'application installée sans réseau, **alors** je vois la coque et un message « Hors connexion » ; aucune donnée métier n'est servie depuis le cache.

#### Edge Cases
Mise à jour de version : l'utilisateur est invité à recharger ; session expirée dans l'application installée ; iOS (Ajouter à l'écran d'accueil) ; aucun cache des réponses `/api/admin/**` ni des justificatifs.

#### Requirements
- **FR-001** : le backoffice DOIT fournir un manifeste web (nom, couleurs, icônes, `start_url` `/admin/`, `scope`) et un `theme-color`.
- **FR-002** : le service worker DOIT mettre en cache uniquement la coque statique (jamais `/api/**`, `/media/**`).
- **SC-001** : Lighthouse « installable » réussi ; aucune régression de NFR-01 à NFR-03.
