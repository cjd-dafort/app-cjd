package mr.cjd.site.settings.domain;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class UrlNormalizerTests {

    private final UrlNormalizer normalizer = new UrlNormalizer();

    private ValueNormalizer.Result normalize(SettingKey key, String raw) {
        return normalizer.normalize(key, raw);
    }

    @Test
    void completesMissingScheme() {
        assertThat(normalize(SettingKey.FACEBOOK, "facebook.com/profile.php?id=1")
                        .value())
                .isEqualTo("https://facebook.com/profile.php?id=1");
        assertThat(normalize(SettingKey.LINKEDIN, "  www.linkedin.com/company/club  ")
                        .value())
                .isEqualTo("https://www.linkedin.com/company/club");
    }

    @Test
    void keepsHttpsAndPromotesHttp() {
        assertThat(normalize(SettingKey.YOUTUBE, "https://youtu.be/abc").value())
                .isEqualTo("https://youtu.be/abc");
        // http est promu en https : le site ne rend en lien que les adresses https.
        assertThat(normalize(SettingKey.YOUTUBE, "http://youtube.com/@club").value())
                .isEqualTo("https://youtube.com/@club");
    }

    @Test
    void rejectsAnyOtherAddress() {
        for (var input : new String[] {
            "javascript:alert(1)",
            "JAVASCRIPT:alert(1)",
            "data:text/html,x",
            "ftp://facebook.com/x",
            "mailto:a@b.test",
            "file:///etc/passwd",
            "https://",
            "facebook",
            "https://user:mdp@facebook.com/x",
            "face book.com",
            "https://facebook.com/" + "a".repeat(300)
        }) {
            var result = normalize(SettingKey.FACEBOOK, input);
            assertThat(result.isError()).as(input).isTrue();
            assertThat(result.error()).as(input).isEqualTo("Adresse web invalide");
        }
    }

    @Test
    void warnsWithoutBlockingWhenDomainIsNotTheNetworksOne() {
        var result = normalize(SettingKey.LINKEDIN, "facebook.com/club");

        assertThat(result.isError()).isFalse();
        assertThat(result.value()).isEqualTo("https://facebook.com/club");
        assertThat(result.warning()).isEqualTo("Ce lien ne semble pas être une page LinkedIn");
    }

    @Test
    void doesNotConfuseDomainEndingWithSameText() {
        assertThat(normalize(SettingKey.FACEBOOK, "https://notfacebook.com/x").warning())
                .isNotNull();
        assertThat(normalize(SettingKey.FACEBOOK, "https://m.facebook.com/x").warning())
                .isNull();
        assertThat(normalize(SettingKey.FACEBOOK, "https://fb.me/x").warning()).isNull();
    }
}
