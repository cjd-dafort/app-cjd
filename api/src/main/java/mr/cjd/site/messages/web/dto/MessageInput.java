package mr.cjd.site.messages.web.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

/** Corps de {@code POST /api/public/messages} ; {@code website} est le champ piège (doit rester vide). */
@JsonIgnoreProperties(ignoreUnknown = true)
public record MessageInput(String name, String contact, String profile, String text, String language, String website) {}
