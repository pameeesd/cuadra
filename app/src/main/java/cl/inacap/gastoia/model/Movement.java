package cl.inacap.gastoia.model;

/**
 * Un ingreso o gasto registrado. Los montos son pesos chilenos enteros.
 * La fecha se guarda como texto ISO (aaaa-mm-dd) para que sea igual en SQLite y en PostgreSQL.
 */
public class Movement {
    /** uuid en Supabase; número convertido a texto en el modo local. */
    public String id;
    public String userId;
    public MovementType type = MovementType.GASTO;
    public String merchant = "";
    public String category = "";
    public long amount;
    public String date = "";
    public Source source = Source.MANUAL;
    /** Campos que entregó la IA (0 si fue manual). */
    public int aiFields;
    /** Campos que el usuario cambió respecto de lo que leyó la IA. */
    public int correctedFields;
    /** Tiempo de registro en milisegundos, desde que se abre la cámara hasta confirmar. -1 si no aplica. */
    public long durationMs = -1;
    public long createdAt;

    /** Confianza de la IA por campo (0 a 100), o -1 si el movimiento no pasó por la IA. Se guarda en "confianza". */
    public int confMerchant = -1;
    public int confDate = -1;
    public int confAmount = -1;
    public int confCategory = -1;

    /** Monto con signo: negativo para gastos. */
    public long signedAmount() {
        return type == MovementType.GASTO ? -amount : amount;
    }
}
