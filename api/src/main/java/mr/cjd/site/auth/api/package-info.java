/**
 * Seule partie du module {@code auth} utilisable par les autres modules (ADR-0001) : l'utilisateur connecté.
 * Tout le reste ({@code domaine}, {@code infra}, {@code web}) est interne.
 */
@org.springframework.modulith.NamedInterface("api")
package mr.cjd.site.auth.api;
