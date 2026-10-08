package mr.cjd.site.auth.infra;

import java.util.HashMap;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.DelegatingPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

/** Mots de passe : Argon2id par défaut, bcrypt toujours vérifiable (R-04, constitution VII). */
@Configuration
class MotDePasseConfig {

    @Bean
    PasswordEncoder encodeurMotDePasse() {
        var encodeurs = new HashMap<String, PasswordEncoder>();
        encodeurs.put("argon2", Argon2PasswordEncoder.defaultsForSpringSecurity_v5_8());
        encodeurs.put("bcrypt", new BCryptPasswordEncoder());
        return new DelegatingPasswordEncoder("argon2", encodeurs);
    }
}
