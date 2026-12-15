package mr.cjd.site.demo.migration;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.media.api.MediaApi;
import mr.cjd.site.settings.api.SettingsApi;
import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;

/**
 * SPEC 025 (US3, FR-008) : photos et logos de démonstration, passés par le traitement du module médias (mêmes versions
 * et dimensions qu'un envoi du backoffice), avec leurs descriptions FR et AR ; puis le logo du club, s'il n'en a pas.
 * S'exécute avant les lots de contenu, qui retrouvent ces médias par leur nom (fonction SQL {@code demo_media}).
 *
 * <p>Pas un bean Spring : Spring Boot l'ajouterait aux migrations de structure (FR-006). {@code DemoLoader} la crée.
 */
public class V001_2__DemoMedia extends BaseJavaMigration {

    /** Auteur des données de démonstration (compte désactivé, lot V001_1). */
    static final UUID AUTHOR = UUID.fromString("01a27292-0000-7000-8000-00000000de00");

    static final String LOGO = "c54a1623fd00f8937393da0fcde66ed8.png";

    record DemoImage(String file, String slot, String altFr, String altAr) {}

    static final List<DemoImage> IMAGES = List.of(
            new DemoImage(
                    "385859c9e66cf524d1551fe1c8e9ea93.jpg",
                    "HERO",
                    "Les membres du CJD réunis avec des élèves qu'ils accompagnent",
                    "أعضاء النادي مجتمعين مع التلاميذ الذين يرافقونهم"),
            new DemoImage(
                    "aa082945df50d07a5869e4de668bd151.jpg",
                    "ACTION",
                    "Élèves de Terminale pendant un cours de soutien",
                    "تلاميذ الباكالوريا خلال درس دعم"),
            new DemoImage(
                    "d0f8fce5c458ab8d4b5c6b7a43a49cfd.jpg",
                    "ACTION",
                    "Une bénévole au tableau devant une classe de 6AF",
                    "متطوعة عند السبورة أمام قسم السادسة أساسي"),
            new DemoImage(
                    "1b9989b1e4fb9e18c3f56be18c0264ff.jpg",
                    "ACTION",
                    "Banderole de la Journée de sensibilisation « Éducation pour tous à Dafort »",
                    "لافتة اليوم التحسيسي «التعليم للجميع في دافورت»"),
            new DemoImage(
                    "098e63902d2720c87ef40d834df94c0f.jpg",
                    "ACTION",
                    "Classe pleine d’élèves préparant le brevet",
                    "قسم ممتلئ بتلاميذ يحضّرون شهادة الإعدادية"),
            new DemoImage(
                    "229eaf60a7c5eaa6b6e6f826e26139b0.jpg",
                    "ACTION",
                    "Bacheliers et doyens du village réunis pour la journée d’orientation",
                    "حملة الباكالوريا وأعيان القرية خلال اليوم التوجيهي"),
            new DemoImage(
                    "2c2a3fabcaced5bec8a1e3979c77174b.jpg",
                    "ACTION",
                    "Élèves pendant les cours de vacances à Dafort",
                    "تلاميذ خلال دروس العطلة في دافورت"),
            new DemoImage(
                    "918e854d725deba098f821a84248e4f9.jpg",
                    "ACTION",
                    "Enquêteurs du CJD avec des familles pendant le recensement",
                    "أعضاء النادي مع الأسر خلال الإحصاء المدرسي"),
            new DemoImage(
                    "274eb9f9251da99e7cd17c3f84663058.jpg",
                    "ACTION",
                    "Candidats au baccalauréat en salle de classe",
                    "مترشحو الباكالوريا في القسم"),
            new DemoImage(
                    "1b9989b1e4fb9e18c3f56be18c0264ff.jpg",
                    "NEWS",
                    "Banderole de la Journée de sensibilisation « Éducation pour tous à Dafort »",
                    "لافتة اليوم التحسيسي «التعليم للجميع في دافورت»"),
            new DemoImage(
                    "229eaf60a7c5eaa6b6e6f826e26139b0.jpg",
                    "NEWS",
                    "Bacheliers et doyens du village réunis pour la journée d’orientation",
                    "حملة الباكالوريا وأعيان القرية خلال اليوم التوجيهي"),
            new DemoImage(
                    "2c2a3fabcaced5bec8a1e3979c77174b.jpg",
                    "NEWS",
                    "Élèves pendant les cours de vacances à Dafort",
                    "تلاميذ خلال دروس العطلة في دافورت"),
            new DemoImage(
                    "f8d44f1db73558e543a455f723b853c2.jpg",
                    "PORTRAIT",
                    "Portrait de Cissé Yamodou",
                    "صورة Cissé Yamodou"),
            new DemoImage(
                    "cf6d4d9867f5a50197732f32605c3d3d.jpg",
                    "PORTRAIT",
                    "Portrait de Fatoumata N’Diaye",
                    "صورة Fatoumata N’Diaye"),
            new DemoImage(
                    "a72217f085ede9917f312415113b0061.jpg",
                    "PORTRAIT",
                    "Portrait de Salou Camara",
                    "صورة Salou Camara"),
            new DemoImage(
                    "0f92b72d409f0a274135386640d1b8aa.jpg", "PORTRAIT", "Portrait de Dado Camara", "صورة Dado Camara"),
            new DemoImage(
                    "b55622123e36965ee706424a8c9b02c1.jpg",
                    "PORTRAIT",
                    "Portrait de Dialla Camara",
                    "صورة Dialla Camara"),
            new DemoImage(
                    "1c8c647d71ae3c687dedcb041187504d.jpg",
                    "PORTRAIT",
                    "Portrait de Boubou Camara",
                    "صورة Boubou Camara"),
            new DemoImage("c9b11789dc852735b1c882bb8963ac3d.png", "PARTNER_LOGO", "Logo AJDD", "شعار AJDD"),
            new DemoImage("9a448363430fe25f788828394fb8ff07.png", "PARTNER_LOGO", "Logo UDDS", "شعار UDDS"),
            new DemoImage("4421a458514ffaa740793f8b2b78c5a6.png", "PARTNER_LOGO", "Logo UJDG", "شعار UJDG"));

    private final MediaApi media;
    private final SettingsApi settings;

    public V001_2__DemoMedia(MediaApi media, SettingsApi settings) {
        this.media = media;
        this.settings = settings;
    }

    @Override
    public void migrate(Context context) throws Exception {
        for (var image : IMAGES) {
            try (var existing = context.getConnection()
                    .prepareStatement("SELECT 1 FROM media WHERE original_name = ? AND slot = ?")) {
                existing.setString(1, image.file());
                existing.setString(2, image.slot());
                try (var rs = existing.executeQuery()) {
                    if (rs.next()) {
                        continue;
                    }
                }
            }
            media.importDemo(read(image.file()), image.file(), image.slot(), image.altFr(), image.altAr(), AUTHOR);
        }
        settings.importDemoLogo(read(LOGO), AUTHOR);
    }

    static byte[] read(String file) {
        try (var in = V001_2__DemoMedia.class.getResourceAsStream("/db/demo/images/" + file)) {
            if (in == null) {
                throw new IllegalStateException("Démonstration : image absente : db/demo/images/" + file);
            }
            return in.readAllBytes();
        } catch (IOException e) {
            throw new UncheckedIOException("Démonstration : image illisible : " + file, e);
        }
    }
}
