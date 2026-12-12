# Quickstart : valider la spec 023

1. **Fichier unique** : `git ls-files '*CLAUDE.md'` → `CLAUDE.md` seul ; `wc -l CLAUDE.md` ≤ 100.
2. **Tests des garde-fous** : `node --test .claude/hooks/tests/` → tout vert (refus, acceptations, exemptions, panne).
3. **Essai manuel** (nouvelle session Claude Code) : demander d'ajouter `ml-4` dans un composant du site → refus citant `bilingue-rtl.md` et proposant `ms-4`. Idem hex dans un `.css` d'écran, clé FR seule (avertissement) puis AR divergente (refus), écriture d'`infra/.env` (refus).
4. **Performance** : `time (echo '{…}' | node .claude/hooks/garde-fichiers.mjs)` < 0,5 s.
5. **Règles par chemin** : `/memory` après édition d'un fichier `api/` : `api.md` chargé, `front.md` absent.
6. **Traçabilité** : chaque ligne des quatre anciens fichiers a une entrée dans `traceability.md`.
7. **Non-régression** : `./mvnw verify` et `npm run build && npm test` inchangés.
