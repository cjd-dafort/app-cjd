// Fichiers de secrets et clés : jamais écrits par l'assistant (constitution VII).
export default {
  id: 'secrets',
  ruleFile: 'infra-securite.md',
  applies: (path) => (/(^|\/)\.env(\.|$)/.test(path) && !path.endsWith('.env.example')) || /\.(pem|key|p12|jks)$/.test(path),
  check: ({ path }) => ({
    block: [
      /\.env/.test(path)
        ? { excerpt: `${path} contient des secrets`, fix: "modifier plutôt .env.example et demander les valeurs à l'utilisateur" }
        : { excerpt: `${path} ressemble à une clé ou un certificat`, fix: "ne pas l'écrire ; demander à l'utilisateur" },
    ],
  }),
};
