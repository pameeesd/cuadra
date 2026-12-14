package cl.inacap.gastoia.data;

/** Valores de la prueba que no salen de los movimientos, como la línea base manual. */
public interface MetricsRepository {
    /** Mediana del tiempo manual en milisegundos, o -1 si aún no se mide. */
    long manualBaselineMs(String userId);

    void setManualBaselineMs(String userId, long millis);
}
