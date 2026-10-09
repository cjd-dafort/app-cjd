package mr.cjd.site.settings.infra;

import java.util.List;
import mr.cjd.site.settings.domain.Setting;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SettingRepository extends JpaRepository<Setting, String> {

    List<Setting> findAllByOrderByKeyAsc();
}
