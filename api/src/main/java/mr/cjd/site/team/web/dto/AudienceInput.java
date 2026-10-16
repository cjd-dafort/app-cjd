package mr.cjd.site.team.web.dto;

import jakarta.validation.constraints.NotNull;

public record AudienceInput(
        @NotNull(message = "La version est obligatoire") Integer version, Text title, Text text) {

    public record Text(String fr, String ar) {}

    public String titleFr() {
        return title == null ? null : title.fr();
    }

    public String titleAr() {
        return title == null ? null : title.ar();
    }

    public String textFr() {
        return text == null ? null : text.fr();
    }

    public String textAr() {
        return text == null ? null : text.ar();
    }
}
