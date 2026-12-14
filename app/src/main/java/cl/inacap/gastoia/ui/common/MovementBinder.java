package cl.inacap.gastoia.ui.common;

import android.view.View;
import android.widget.ImageView;
import android.widget.TextView;

import androidx.core.content.ContextCompat;

import cl.inacap.gastoia.R;
import cl.inacap.gastoia.model.Movement;
import cl.inacap.gastoia.model.MovementType;
import cl.inacap.gastoia.model.Source;
import cl.inacap.gastoia.util.Dates;
import cl.inacap.gastoia.util.Money;

/** Llena la fila "Movimiento" del Figma: ícono, nombre, categoría · fecha, monto y etiqueta de origen. */
public final class MovementBinder {
    private MovementBinder() {}

    /** Movimientos creados en los últimos 10 minutos se marcan como "nuevo" y con fondo verde suave. */
    private static final long NEW_MS = 10 * 60 * 1000;

    public static void bind(View row, Movement m) {
        TextView name = row.findViewById(R.id.tvName);
        TextView detail = row.findViewById(R.id.tvDetail);
        TextView amount = row.findViewById(R.id.tvAmount);
        TextView tag = row.findViewById(R.id.tvTag);
        ImageView icon = row.findViewById(R.id.ivIcon);
        icon.setImageResource(m.type == MovementType.INGRESO ? R.drawable.ic_mov_ingreso : R.drawable.ic_mov_gasto);

        name.setText(m.merchant);
        String cat = m.type == MovementType.INGRESO ? "Ingreso" : m.category;
        detail.setText(cat + " · " + Dates.shortLabel(m.date));
        amount.setText(Money.signed(m.signedAmount()));
        amount.setTextColor(ContextCompat.getColor(row.getContext(),
                m.type == MovementType.INGRESO ? R.color.ingreso : R.color.texto));

        boolean isNew = m.createdAt > 0 && System.currentTimeMillis() - m.createdAt < NEW_MS
                && m.source != Source.MANUAL;
        String label = m.source.label;
        if (isNew) label = label + " · nuevo";
        tag.setText(label);
        tag.setVisibility(label.isEmpty() ? View.GONE : View.VISIBLE);
        row.setBackgroundResource(isNew ? R.drawable.bg_movimiento_nuevo : R.drawable.bg_movimiento);
    }
}
