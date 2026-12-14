package cl.inacap.gastoia.model;

import java.util.Arrays;
import java.util.Collections;
import java.util.List;

/** Categorías que puede proponer la IA y elegir el usuario. Iguales a la tabla "categorias" de Supabase. */
public final class Categories {
    private Categories() {}

    public static final List<String> GASTO = Collections.unmodifiableList(Arrays.asList(
            "Alimentación", "Servicios básicos", "Salud", "Transporte", "Hogar",
            "Educación", "Entretenimiento", "Otros gastos"));

    public static final List<String> INGRESO = Collections.unmodifiableList(Arrays.asList(
            "Sueldo", "Abono por transferencia", "Otros ingresos"));

    public static List<String> forType(MovementType type) {
        return type == MovementType.GASTO ? GASTO : INGRESO;
    }

    /** Devuelve la categoría válida más parecida, o la de "otros" del tipo. */
    public static String normalize(String value, MovementType type) {
        List<String> list = forType(type);
        if (value != null) {
            String v = Text.fold(value);
            for (String c : list) {
                if (Text.fold(c).equals(v)) return c;
            }
            for (String c : list) {
                if (Text.fold(c).startsWith(v) || v.startsWith(Text.fold(c))) return c;
            }
            // Nombres anteriores de la app
            if (v.equals("transferencia")) return "Abono por transferencia";
            if (v.equals("otros") || v.equals("vestuario")) return list.get(list.size() - 1);
        }
        return list.get(list.size() - 1);
    }
}
