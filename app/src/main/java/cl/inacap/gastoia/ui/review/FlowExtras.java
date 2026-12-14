package cl.inacap.gastoia.ui.review;

/** Nombres de los datos que viajan entre las pantallas del flujo de registro. */
public final class FlowExtras {
    private FlowExtras() {}

    public static final String RESULT = "ai_result";
    public static final String IMAGE = "image_path";
    public static final String TYPE = "type";
    /** Momento (SystemClock.elapsedRealtime) en que se abrió la cámara. */
    public static final String START = "started_at";
    public static final String MODE = "mode";
    public static final String RETAKE = "retake";

    public static final String MODE_CORRECT = "correct";
    public static final String MODE_MANUAL = "manual";
}
