# ADR-0006 — Déploiement : Docker Compose d'abord, Kubernetes ensuite

**Statut** : Accepté

**Contexte.** Un cluster kubeadm avec ArgoCD, Sealed Secrets et GitHub Actions existe déjà sur un VPS. La V1 doit sortir vite et rester compréhensible par un repreneur.

**Décision.**
- **V1** : Docker Compose sur le VPS, déploiement par GitHub Actions en SSH.
- **V2** : migration vers le cluster quand la V1 est stable, avec ArgoCD.
- Dès la V1, l'application respecte les règles qui rendent la migration mécanique (§11.3).

**Conséquences.**
- Les images Docker sont identiques en V1 et V2 ; seuls les manifestes changent.
- Point ouvert : Compose et le cluster sur **le même VPS** se disputeraient les ports 80/443. Il faut soit un VPS distinct, soit passer par l'Ingress du cluster dès la V1 (voir §15).

_Source : docs/reference/specification-technique-cjd.md §5._
