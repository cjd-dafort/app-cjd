package mr.cjd.site.auth.infra;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class DeviceLabelTests {

    @Test
    void recognisesCommonBrowsersAndSystems() {
        assertThat(DeviceLabel.of(
                        "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36"))
                .isEqualTo("Chrome · Android");
        assertThat(DeviceLabel.of("Mozilla/5.0 (Windows NT 10.0; Win64) Chrome/126 Safari/537 Edg/126"))
                .isEqualTo("Edge · Windows");
        assertThat(DeviceLabel.of("Mozilla/5.0 (X11; Linux x86_64; rv:127.0) Gecko/20100101 Firefox/127.0"))
                .isEqualTo("Firefox · Linux");
        assertThat(DeviceLabel.of("Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) Version/17 Safari/604"))
                .isEqualTo("Safari · iOS");
        assertThat(DeviceLabel.of("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) Version/17 Safari/605"))
                .isEqualTo("Safari · macOS");
    }

    @Test
    void unknownOrMissingGivesEmptyLabel() {
        assertThat(DeviceLabel.of(null)).isEmpty();
        assertThat(DeviceLabel.of("unknown")).isEmpty();
        assertThat(DeviceLabel.of("curl/8.0")).isEmpty();
    }
}
