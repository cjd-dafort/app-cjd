package mr.cjd.site.content.domain;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/** Le bloc « Qui sommes-nous » : une seule ligne (id 1), créée vide par la migration V008 (SPEC 008, FR-006). */
@Entity
@Table(name = "about")
public class About {

    public static final short ID = 1;

    @Id
    private short id;

    @Column(name = "title_fr")
    private String titleFr;

    @Column(name = "title_ar")
    private String titleAr;

    @Column(name = "presentation_fr")
    private String presentationFr;

    @Column(name = "presentation_ar")
    private String presentationAr;

    @Column(name = "vision_fr")
    private String visionFr;

    @Column(name = "vision_ar")
    private String visionAr;

    @Column(name = "action_area_fr")
    private String actionAreaFr;

    @Column(name = "action_area_ar")
    private String actionAreaAr;

    @OneToMany(mappedBy = "about", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("position ASC")
    private List<AboutMission> missions = new ArrayList<>();

    @Version
    @Column(nullable = false)
    private int version;

    @Column(name = "updated_by")
    private UUID updatedBy;

    @Column(name = "updated_at")
    private Instant updatedAt;

    protected About() {}

    /** Texte déjà nettoyé et validé par {@link AboutValidation} ; les missions sont remplacées en bloc, dans l'ordre. */
    public void edit(AboutContent content, UUID actor, Instant when) {
        this.titleFr = content.titleFr();
        this.titleAr = content.titleAr();
        this.presentationFr = content.presentationFr();
        this.presentationAr = content.presentationAr();
        this.visionFr = content.visionFr();
        this.visionAr = content.visionAr();
        this.actionAreaFr = content.actionAreaFr();
        this.actionAreaAr = content.actionAreaAr();
        this.missions.clear();
        int position = 0;
        for (var mission : content.missions()) {
            this.missions.add(new AboutMission(this, mission.labelFr(), mission.labelAr(), position++));
        }
        this.updatedBy = actor;
        this.updatedAt = when;
    }

    /** Champs arabes vides alors que l'équivalent français est rempli (information, jamais un blocage). */
    public int missingArabicFields() {
        int missing = 0;
        missing += gap(titleFr, titleAr);
        missing += gap(presentationFr, presentationAr);
        missing += gap(visionFr, visionAr);
        missing += gap(actionAreaFr, actionAreaAr);
        for (var mission : missions) {
            missing += gap(mission.getLabelFr(), mission.getLabelAr());
        }
        return missing;
    }

    private static int gap(String french, String arabic) {
        return french != null && arabic == null ? 1 : 0;
    }

    public String getTitleFr() {
        return titleFr;
    }

    public String getTitleAr() {
        return titleAr;
    }

    public String getPresentationFr() {
        return presentationFr;
    }

    public String getPresentationAr() {
        return presentationAr;
    }

    public String getVisionFr() {
        return visionFr;
    }

    public String getVisionAr() {
        return visionAr;
    }

    public String getActionAreaFr() {
        return actionAreaFr;
    }

    public String getActionAreaAr() {
        return actionAreaAr;
    }

    public List<AboutMission> getMissions() {
        return List.copyOf(missions);
    }

    public int getVersion() {
        return version;
    }

    public UUID getUpdatedBy() {
        return updatedBy;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
