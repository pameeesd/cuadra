package cl.inacap.gastoia.model;

/** Origen del registro. Se muestra como etiqueta en el historial. */
public enum Source {
    /** La IA leyó la boleta y el usuario confirmó sin cambios. */
    FOTO_IA("Foto IA"),
    /** La IA leyó la boleta y el usuario corrigió al menos un campo. */
    CORREGIDO("Corregido"),
    /** El usuario escribió todos los datos. */
    MANUAL("Manual");

    public final String label;

    Source(String label) {
        this.label = label;
    }
}
