package mr.cjd.site.content.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.util.UUID;

/** Une mission de l'association (SPEC 008) : libellé français obligatoire, arabe facultatif ; masquée sur le site arabe sans libellé arabe. */
@Entity
@Table(name = "about_mission")
public class AboutMission {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "about_id")
    private About about;

    @Column(name = "label_fr", nullable = false)
    private String labelFr;

    @Column(name = "label_ar")
    private String labelAr;

    @Column(nullable = false)
    private int position;

    protected AboutMission() {}

    AboutMission(About about, String labelFr, String labelAr, int position) {
        this.id = UUID.randomUUID();
        this.about = about;
        this.labelFr = labelFr;
        this.labelAr = labelAr;
        this.position = position;
    }

    public UUID getId() {
        return id;
    }

    public String getLabelFr() {
        return labelFr;
    }

    public String getLabelAr() {
        return labelAr;
    }

    public int getPosition() {
        return position;
    }
}
