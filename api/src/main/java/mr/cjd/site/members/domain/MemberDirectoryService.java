package mr.cjd.site.members.domain;

import java.util.Optional;
import java.util.UUID;
import mr.cjd.site.members.api.MemberDirectory;
import mr.cjd.site.members.infra.MemberRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class MemberDirectoryService implements MemberDirectory {

    private final MemberRepository members;

    MemberDirectoryService(MemberRepository members) {
        this.members = members;
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<MemberSummary> find(UUID id) {
        return members.findById(id)
                .map(m -> new MemberSummary(m.getId(), m.getName(), m.getStatus() == MemberStatus.ACTIVE));
    }
}
