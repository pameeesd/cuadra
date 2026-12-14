package cl.inacap.gastoia.model;

import java.text.Normalizer;
import java.util.Locale;

/** Utilidades de texto sin dependencias de Android. */
public final class Text {
    private Text() {}

    /** Minúsculas y sin tildes, para comparar palabras. */
    public static String fold(String s) {
        if (s == null) return "";
        String n = Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}", "");
        return n.toLowerCase(Locale.ROOT).trim();
    }
}
