package mr.cjd.site.common;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.regex.Pattern;
import java.util.zip.ZipFile;

/** Contenu XML d'un classeur .xlsx, pour y chercher des valeurs (lu par son répertoire central, comme Excel). */
public final class WorkbookText {

    /** Lettre hors ASCII, écrite en code par la bibliothèque : « é » → « &#xe9; ». */
    private static final Pattern CODE = Pattern.compile("&#x([0-9a-fA-F]+);");

    private WorkbookText() {}

    public static String of(byte[] workbook) {
        try {
            var file = Files.createTempFile("classeur", ".xlsx");
            try {
                Files.write(file, workbook);
                var all = new StringBuilder();
                try (var zip = new ZipFile(file.toFile())) {
                    for (var entry : zip.stream().toList()) {
                        all.append(new String(zip.getInputStream(entry).readAllBytes(), StandardCharsets.UTF_8));
                    }
                }
                return CODE.matcher(all).replaceAll(m -> Character.toString(Integer.parseInt(m.group(1), 16)));
            } finally {
                Files.delete(file);
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
