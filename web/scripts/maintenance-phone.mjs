// Lecture du téléphone principal pour la page de maintenance (SPEC 008.2). L'adresse vient de l'environnement de
// construction : ni elle ni le message brut d'une erreur ne sont écrits dans les journaux.

const PROTOCOLS = ['https:', 'data:']; // data: sert aux tests, sans serveur.

const warn = (reason) => console.warn(`::warning::Page de maintenance : ${reason}`);

/** Les 8 chiffres du téléphone principal, ou `null`. Une panne ne fait pas échouer la construction. */
export async function mainPhone(url, request = fetch) {
  if (!url) return null;
  if (!URL.canParse(url) || !PROTOCOLS.includes(new URL(url).protocol)) {
    warn('adresse des paramètres refusée (https attendu)');
    return null;
  }
  try {
    const response = await request(url, {
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      warn(`paramètres illisibles (réponse ${Number(response.status)})`);
      return null;
    }
    const digits = String((await response.json()).settings?.main_phone?.value ?? '').replace(
      /\D/g,
      '',
    );
    if (/^\d{8}$/.test(digits)) return digits;
    warn('pas de téléphone principal dans les paramètres');
  } catch (error) {
    warn(`paramètres illisibles (${error.name})`);
  }
  return null;
}
