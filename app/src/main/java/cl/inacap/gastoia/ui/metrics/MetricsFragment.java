package cl.inacap.gastoia.ui.metrics;

import android.os.Bundle;
import android.text.InputType;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ProgressBar;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AlertDialog;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.Fragment;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;

import cl.inacap.gastoia.R;
import cl.inacap.gastoia.data.DataModule;
import cl.inacap.gastoia.model.Movement;
import cl.inacap.gastoia.model.Source;
import cl.inacap.gastoia.model.User;
import cl.inacap.gastoia.ui.common.Session;
import cl.inacap.gastoia.util.AppExecutors;

/**
 * P7 · Métricas de la prueba (sección 7 del preinforme).
 * - Tiempo: mediana con GastoIA (desde que se abre la cámara hasta confirmar) frente a la línea base manual.
 *   Reducción (%) = (T manual − T GastoIA) / T manual × 100. Meta: ≥ 30 %.
 * - Precisión: campos leídos correctamente / campos entregados por la IA. Meta: ≥ 90 %.
 */
public class MetricsFragment extends Fragment {
    private static final double GOAL_REDUCTION = 30.0;
    private static final double GOAL_PRECISION = 90.0;

    private TextView tvManual, tvApp, tvReduction, tvTimeSample, tvPrecision, tvPrecisionGoal, tvPrecisionSample;
    private ProgressBar barManual, barApp, barPrecision;

    private static class Stats {
        long manualMs = -1;
        long appMedianMs = -1;
        int timeSamples;
        int aiFields;
        int corrected;
        int aiRecords;
    }

    @Nullable
    @Override
    public View onCreateView(@NonNull LayoutInflater inflater, @Nullable ViewGroup container,
                             @Nullable Bundle savedInstanceState) {
        View v = inflater.inflate(R.layout.fragment_metrics, container, false);
        tvManual = v.findViewById(R.id.tvManual);
        tvApp = v.findViewById(R.id.tvApp);
        tvReduction = v.findViewById(R.id.tvReduction);
        tvTimeSample = v.findViewById(R.id.tvTimeSample);
        tvPrecision = v.findViewById(R.id.tvPrecision);
        tvPrecisionGoal = v.findViewById(R.id.tvPrecisionGoal);
        tvPrecisionSample = v.findViewById(R.id.tvPrecisionSample);
        barManual = v.findViewById(R.id.barManual);
        barApp = v.findViewById(R.id.barApp);
        barPrecision = v.findViewById(R.id.barPrecision);
        v.findViewById(R.id.rowManual).setOnClickListener(x -> editBaseline());
        return v;
    }

    @Override
    public void onResume() {
        super.onResume();
        load();
    }

    private void load() {
        User user = Session.get();
        if (user == null) return;
        AppExecutors.run(() -> compute(user.id), new AppExecutors.Callback<Stats>() {
            @Override
            public void onSuccess(Stats s) {
                if (isAdded()) render(s);
            }

            @Override
            public void onError(Exception e) {
            }
        });
    }

    private static Stats compute(String userId) {
        Stats s = new Stats();
        s.manualMs = DataModule.metrics().manualBaselineMs(userId);
        List<Long> times = new ArrayList<>();
        for (Movement m : DataModule.movements().list(userId)) {
            boolean viaPhoto = m.source == Source.FOTO_IA || m.source == Source.CORREGIDO;
            if (viaPhoto && m.durationMs > 0) times.add(m.durationMs);
            if (m.aiFields > 0) {
                s.aiFields += m.aiFields;
                s.corrected += m.correctedFields;
                s.aiRecords++;
            }
        }
        s.timeSamples = times.size();
        if (!times.isEmpty()) {
            Collections.sort(times);
            int n = times.size();
            s.appMedianMs = n % 2 == 1 ? times.get(n / 2) : (times.get(n / 2 - 1) + times.get(n / 2)) / 2;
        }
        return s;
    }

    private void render(Stats s) {
        String pending = getString(R.string.por_medir);
        tvManual.setText(s.manualMs > 0 ? seconds(s.manualMs) : pending + " s");
        tvApp.setText(s.appMedianMs > 0 ? seconds(s.appMedianMs) : pending + " s");
        long max = Math.max(1, Math.max(s.manualMs, s.appMedianMs));
        barManual.setProgress(s.manualMs > 0 ? (int) (1000 * s.manualMs / max) : 0);
        barApp.setProgress(s.appMedianMs > 0 ? (int) (1000 * s.appMedianMs / max) : 0);
        tvTimeSample.setText(s.timeSamples == 0
                ? getString(R.string.linea_base_ayuda)
                : String.format(Locale.US, "Mediana de %d registro%s con foto. %s", s.timeSamples,
                s.timeSamples == 1 ? "" : "s", getString(R.string.linea_base_ayuda)));

        if (s.manualMs > 0 && s.appMedianMs > 0) {
            double reduction = (s.manualMs - s.appMedianMs) * 100.0 / s.manualMs;
            boolean met = reduction >= GOAL_REDUCTION;
            tvReduction.setText(String.format(Locale.US, "%.0f %% %s (meta ≥ 30 %%)", reduction, met ? "✓" : "✗"));
            tvReduction.setTextColor(color(met ? R.color.acento : R.color.alerta_texto));
        } else {
            tvReduction.setText(R.string.meta_30);
            tvReduction.setTextColor(color(R.color.acento));
        }

        if (s.aiFields > 0) {
            double precision = (s.aiFields - s.corrected) * 100.0 / s.aiFields;
            boolean met = precision >= GOAL_PRECISION;
            tvPrecision.setText(String.format(Locale.US, "%.0f %%", precision));
            barPrecision.setProgress((int) Math.round(precision * 10));
            tvPrecisionGoal.setText(String.format(Locale.US, "%s (meta ≥ 90 %%)", met ? "Cumple ✓" : "No cumple ✗"));
            tvPrecisionGoal.setTextColor(color(met ? R.color.acento : R.color.alerta_texto));
            tvPrecisionSample.setText(String.format(Locale.US, "%d de %d campos en %d comprobante%s leídos por la IA.",
                    s.aiFields - s.corrected, s.aiFields, s.aiRecords, s.aiRecords == 1 ? "" : "s"));
        } else {
            tvPrecision.setText(pending + " %");
            barPrecision.setProgress(0);
            tvPrecisionGoal.setText(R.string.meta_90);
            tvPrecisionGoal.setTextColor(color(R.color.acento));
            tvPrecisionSample.setText("");
        }
    }

    /** Línea base: mediana del tiempo manual medida con los participantes (3 personas × 5 gastos). */
    private void editBaseline() {
        User user = Session.get();
        if (user == null) return;
        EditText input = new EditText(requireContext());
        input.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL);
        input.setHint("Ej: 45");
        FrameLayout box = new FrameLayout(requireContext());
        int pad = (int) (20 * getResources().getDisplayMetrics().density);
        box.setPadding(pad, pad / 2, pad, 0);
        box.addView(input);
        new AlertDialog.Builder(requireContext())
                .setTitle(R.string.linea_base_titulo)
                .setMessage(R.string.linea_base_texto)
                .setView(box)
                .setPositiveButton(R.string.guardar, (d, w) -> {
                    double secs;
                    try {
                        secs = Double.parseDouble(input.getText().toString().replace(',', '.'));
                    } catch (NumberFormatException e) {
                        return;
                    }
                    if (secs <= 0) return;
                    long ms = Math.round(secs * 1000);
                    AppExecutors.run(() -> {
                        DataModule.metrics().setManualBaselineMs(user.id, ms);
                        return true;
                    }, new AppExecutors.Callback<Boolean>() {
                        @Override
                        public void onSuccess(Boolean ok) {
                            if (isAdded()) load();
                        }

                        @Override
                        public void onError(Exception e) {
                        }
                    });
                })
                .setNegativeButton(R.string.cancelar, null)
                .show();
    }

    private static String seconds(long ms) {
        return String.format(Locale.US, "%.1f s", ms / 1000.0);
    }

    private int color(int res) {
        return ContextCompat.getColor(requireContext(), res);
    }
}
