package cl.inacap.gastoia.ui.common;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.util.AttributeSet;
import android.view.View;

import androidx.annotation.Nullable;
import androidx.core.content.ContextCompat;

import java.util.ArrayList;
import java.util.List;

import cl.inacap.gastoia.R;

/** Gráfico circular (anillo) de gastos por categoría, dibujado sin librerías externas. */
public class DonutChartView extends View {
    public static class Slice {
        public final float value;
        public final int color;

        public Slice(float value, int color) {
            this.value = value;
            this.color = color;
        }
    }

    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF oval = new RectF();
    private final List<Slice> slices = new ArrayList<>();
    private final float stroke;
    private final int emptyColor;

    public DonutChartView(Context context, @Nullable AttributeSet attrs) {
        super(context, attrs);
        stroke = 16 * getResources().getDisplayMetrics().density;
        emptyColor = ContextCompat.getColor(context, R.color.borde);
        paint.setStyle(Paint.Style.STROKE);
        paint.setStrokeWidth(stroke);
        paint.setStrokeCap(Paint.Cap.BUTT);
    }

    public void setSlices(List<Slice> data) {
        slices.clear();
        slices.addAll(data);
        invalidate();
    }

    @Override
    protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        float size = Math.min(getWidth(), getHeight());
        float half = stroke / 2f;
        float left = (getWidth() - size) / 2f + half;
        float top = (getHeight() - size) / 2f + half;
        oval.set(left, top, left + size - stroke, top + size - stroke);

        float total = 0;
        for (Slice s : slices) total += s.value;
        if (total <= 0) {
            paint.setColor(emptyColor);
            canvas.drawArc(oval, 0, 360, false, paint);
            return;
        }
        float start = -90f;
        float gap = slices.size() > 1 ? 2f : 0f;
        for (Slice s : slices) {
            float sweep = 360f * s.value / total;
            paint.setColor(s.color);
            canvas.drawArc(oval, start + gap / 2f, Math.max(0.5f, sweep - gap), false, paint);
            start += sweep;
        }
    }
}
