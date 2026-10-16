# ADR-0004 — E-mail auto-hébergé

**Statut** : Proposé — à valider après un test de délivrabilité

**Contexte.** L'application envoie peu d'e-mails, mais ils sont **critiques** : liens de connexion (sans eux, personne n'entre dans le backoffice), invitations, copies des messages du formulaire (dont vers `clubjd2025@gmail.com`). Souhait : auto-héberger l'e-mail. Le club pourrait aussi avoir des boîtes à son nom (`contact@<domaine>`).

**Ce qui rend l'auto-hébergement difficile** (à connaître avant de choisir) :
- Beaucoup d'hébergeurs de VPS **bloquent le port 25 sortant** par défaut ; il faut parfois en faire la demande.
- Il faut un **enregistrement DNS inverse (PTR)** sur l'IP du VPS, réglé chez l'hébergeur.
- Une IP neuve n'a **aucune réputation** : Gmail et Outlook classent souvent ses premiers e-mails en spam, même avec SPF, DKIM et DMARC corrects.
- L'IP du VPS peut déjà figurer sur une liste noire si un ancien client l'a utilisée pour du spam.
- C'est un service de plus à maintenir, superviser et sauvegarder.

**Options.**

| Critère | A. Serveur complet auto-hébergé (Stalwart) | B. Relais SMTP externe (Brevo, Mailjet…) | C. Hybride : Stalwart + relais sortant de secours |
|---|---|---|---|
| Boîtes `@domaine` pour le club | Oui | Non (envoi seulement) | Oui |
| Délivrabilité vers Gmail dès le jour 1 | Incertaine | Bonne | Bonne (bascule possible) |
| Dépendance à un tiers | Aucune | Oui | Optionnelle |
| Coût | Nul | Gratuit jusqu'à ~300 e-mails/jour | Nul |
| Charge d'exploitation | Moyenne | Très faible | Moyenne |

Serveurs auto-hébergés comparés : **Stalwart** (un seul conteneur, écrit en Rust, SMTP + IMAP + JMAP, DKIM automatique, interface web, peu de mémoire), **docker-mailserver** (Postfix + Dovecot, configuration par fichiers, éprouvé), **Mailcow** (le plus complet mais lourd : plus de 10 conteneurs, plusieurs Go de RAM). Stalwart convient le mieux à un VPS partagé.

**Décision.** Option **C** :
1. Stalwart auto-hébergé, en conteneur, pour le domaine du club : envoi des e-mails de l'application et, si le bureau le souhaite, boîtes `contact@`, `bureau@`.
2. L'application ne connaît que **SMTP** (`spring.mail.*`) : elle envoie à Stalwart sur le réseau interne (port 587, authentifié).
3. Stalwart envoie directement (port 25). Un **relais sortant de secours** (smarthost Brevo, gratuit) est préconfiguré mais désactivé ; on l'active si le test de délivrabilité échoue ou si le port 25 est bloqué.
4. Repli côté application : la connexion par mot de passe (SPEC 001) reste disponible si un lien magique n'arrive pas.

**Prérequis avant la mise en ligne** (liste à cocher) :
- [ ] Port 25 sortant ouvert chez l'hébergeur du VPS
- [ ] PTR de l'IP = `mail.<domaine>`
- [ ] DNS : `MX`, SPF (`v=spf1 mx -all`), DKIM (clé générée par Stalwart), DMARC (`p=quarantine` après 2 semaines en `p=none`)
- [ ] IP absente des listes noires (vérification MXToolbox)
- [ ] Score ≥ 9/10 sur mail-tester.com
- [ ] E-mail de test reçu dans la boîte de réception (pas les spams) chez Gmail et Outlook

**Conséquences.**
- Un conteneur et un volume de plus à sauvegarder (boîtes aux lettres).
- Supervision : alerte si une file d'attente sortante grossit, vérification mensuelle des listes noires.
- Sur Kubernetes, Stalwart reste de préférence hors du cluster ou sur un nœud avec IP publique fixe, car le port 25 et le PTR sont liés à l'IP.

_Source : docs/reference/specification-technique-cjd.md §5._
