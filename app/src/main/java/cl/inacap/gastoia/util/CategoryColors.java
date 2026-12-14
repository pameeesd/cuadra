package cl.inacap.gastoia.util;

import cl.inacap.gastoia.R;

/**
 * Color fijo por categoría, igual en Inicio y en Estadísticas (Figma: Alimentación verde,
 * Servicios básicos morado, Salud menta).
 */
public final class CategoryColors {
    private CategoryColors() {}

    public static int colorRes(String category) {
        if (category == null) return R.color.texto_secundario;
        switch (category) {
            case "Alimentación": return R.color.acento;
            case "Servicios básicos": return R.color.morado;
            case "Salud": return R.color.menta;
            case "Hogar": return R.color.alerta_borde;
            case "Transporte": return R.color.hero_3;
            case "Educación": return R.color.campo_borde;
            case "Entretenimiento": return R.color.borde_fuerte;
            default: return R.color.texto_secundario;
        }
    }
}
