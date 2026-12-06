package mr.cjd.site.members.infra;

import java.util.List;
import java.util.UUID;
import mr.cjd.site.members.domain.Member;
import mr.cjd.site.members.domain.MemberStatus;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MemberRepository extends JpaRepository<Member, UUID> {

    List<Member> findAllByOrderBySearchKeyAsc();

    List<Member> findByStatusOrderBySearchKeyAsc(MemberStatus status);

    /** Membres non anonymisés ayant ce téléphone (avertissement de doublon, US1-2). */
    List<Member> findByPhoneAndAnonymizedAtIsNull(String phone);

    /** Membres non anonymisés ayant cet e-mail (stocké en minuscules). */
    List<Member> findByEmailAndAnonymizedAtIsNull(String email);
}
