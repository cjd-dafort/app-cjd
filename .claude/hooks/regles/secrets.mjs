// Fichiers de secrets et clés : jamais écrits par l'assistant (constitution VII).
export default {
  id: 'secrets',
  ruleFile: 'infra-securite.md',
  protective: true,
  applies: (path) => (/(^|\/)\.env(\.|$)/i.test(path) && !/\.env\.example$/i.test(path)) || /\.(pem|key|p12|jks)$/i.test(path),
  check: ({ path }) => ({
    block: [
      /\.env/i.test(path)
        ? { excerpt: `${path} contient des secrets`, fix: "modifier plutôt .env.example et demander les valeurs à l'utilisateur" }
        : { excerpt: `${path} ressemble à une clé ou un certificat`, fix: "ne pas l'écrire ; demander à l'utilisateur" },
    ],
  }),
};
