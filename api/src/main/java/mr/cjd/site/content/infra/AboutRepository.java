package mr.cjd.site.content.infra;

import mr.cjd.site.content.domain.About;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AboutRepository extends JpaRepository<About, Short> {}
