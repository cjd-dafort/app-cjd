package mr.cjd.site.members.api;

import java.util.Optional;
import java.util.UUID;

/** Lecture d'un membre par les autres modules (SPEC 021 : cartes) ; aucune donnée de contact (FR-007). */
public interface MemberDirectory {

    record MemberSummary(UUID id, String name, boolean active) {}

    Optional<MemberSummary> find(UUID id);
}
