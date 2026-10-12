package mr.cjd.site.messages.domain;

import java.util.UUID;

/** Un message vient d'être enregistré : la copie e-mail peut partir (après validation de la transaction). */
public record MessageReceived(UUID id) {}
