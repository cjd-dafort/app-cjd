/**
 * Module demo : SPEC 025 — données de démonstration chargées au démarrage par une seconde instance Flyway
 * ({@code classpath:db/demo}, historique {@code flyway_demo_history}), seulement si {@code cjd.demo.mode=true} et jamais
 * sous le profil {@code prod}.
 */
@org.springframework.modulith.ApplicationModule(allowedDependencies = {"media :: api", "settings :: api", "common"})
package mr.cjd.site.demo;
