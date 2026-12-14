package cl.inacap.gastoia.model;

import java.io.Serializable;

/**
 * Lo que sale de la IA: los cuatro campos y la confianza de cada uno (0 a 100).
 * Si algún campo queda bajo el umbral, el flujo pasa a "Corregir datos".
 */
public class AiResult implements Serializable {
    private static final long serialVersionUID = 1L;

    public MovementType type = MovementType.GASTO;
    public String merchant = "";
    /** Fecha ISO aaaa-mm-dd. */
    public String date = "";
    public long amount;
    public String category = "";

    public int confMerchant;
    public int confDate;
    public int confAmount;
    public int confCategory;

    /** Texto que leyó el OCR para el monto (por ejemplo "$18.9?0"), para mostrarlo al usuario. */
    public String amountRaw = "";
    /** Texto completo leído por el OCR. */
    public String ocrText = "";
    /** Motor que interpretó los campos: "Gemini" o "Reglas locales". */
    public String engine = "";

    public static final int FIELDS = 4;

    public int minConfidence() {
        return Math.min(Math.min(confMerchant, confDate), Math.min(confAmount, confCategory));
    }

    public boolean allAbove(int threshold) {
        return minConfidence() >= threshold;
    }
}
