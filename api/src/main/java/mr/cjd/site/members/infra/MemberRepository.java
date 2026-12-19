package mr.cjd.site.members.infra;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import mr.cjd.site.members.domain.Member;
import mr.cjd.site.members.domain.MemberStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface MemberRepository extends JpaRepository<Member, UUID> {

    List<Member> findAllByOrderBySearchKeyAsc();

    /**
     * Verrou de la fiche pendant son changement ; à prendre avant de la lire (R-05). « no key » : exclut le verrou
     * partagé de l'encaissement, mais pas les insertions qui ne font que référencer le membre (cartes).
     */
    @Query(value = "select id from member where id = :id for no key update", nativeQuery = true)
    Optional<UUID> lockForUpdate(UUID id);

    /** Verrou partagé pendant un encaissement : la fiche ne change pas, deux encaissements passent. */
    @Query(value = "select id from member where id = :id for share", nativeQuery = true)
    Optional<UUID> lockForShare(UUID id);

    List<Member> findByStatusOrderBySearchKeyAsc(MemberStatus status);

    /** Membres non anonymisés ayant ce téléphone (avertissement de doublon, US1-2). */
    List<Member> findByPhoneAndAnonymizedAtIsNull(String phone);

    /** Membres non anonymisés ayant cet e-mail (stocké en minuscules). */
    List<Member> findByEmailAndAnonymizedAtIsNull(String email);
}
