package cl.inacap.gastoia.ui.review;

import android.content.Intent;
import android.os.SystemClock;
import android.widget.Toast;

import androidx.appcompat.app.AlertDialog;
import androidx.appcompat.app.AppCompatActivity;

import cl.inacap.gastoia.R;
import cl.inacap.gastoia.data.DataModule;
import cl.inacap.gastoia.model.Movement;
import cl.inacap.gastoia.ui.MainActivity;
import cl.inacap.gastoia.util.AppExecutors;
import cl.inacap.gastoia.util.Dates;
import cl.inacap.gastoia.util.Money;

/**
 * Paso "Confirmar y guardar · El saldo se descuenta" del diagrama.
 * Antes de guardar revisa si ya existe un movimiento igual (riesgo de registro duplicado).
 */
final class SaveFlow {
    private SaveFlow() {}

    static void save(AppCompatActivity activity, Movement m, long startedAt, Runnable onDone) {
        if (startedAt > 0) m.durationMs = SystemClock.elapsedRealtime() - startedAt;
        m.createdAt = System.currentTimeMillis();
        AppExecutors.run(() -> {
            Movement similar = DataModule.movements().findSimilar(m);
            return similar == null ? (Object) DataModule.movements().add(m) : similar;
        }, new AppExecutors.Callback<Object>() {
            @Override
            public void onSuccess(Object r) {
                if (r instanceof Movement) askDuplicate(activity, m, (Movement) r, onDone);
                else finish(activity);
            }

            @Override
            public void onError(Exception e) {
                onDone.run();
                Toast.makeText(activity, e.getMessage(), Toast.LENGTH_LONG).show();
            }
        });
    }

    private static void askDuplicate(AppCompatActivity activity, Movement m, Movement similar, Runnable onDone) {
        new AlertDialog.Builder(activity)
                .setTitle(R.string.duplicado_titulo)
                .setMessage(activity.getString(R.string.duplicado_texto, similar.merchant,
                        Money.format(similar.amount), Dates.longLabel(similar.date)))
                .setPositiveButton(R.string.guardar_igual, (d, w) -> AppExecutors.run(
                        () -> DataModule.movements().add(m),
                        new AppExecutors.Callback<String>() {
                            @Override
                            public void onSuccess(String id) {
                                finish(activity);
                            }

                            @Override
                            public void onError(Exception e) {
                                onDone.run();
                                Toast.makeText(activity, e.getMessage(), Toast.LENGTH_LONG).show();
                            }
                        }))
                .setNegativeButton(R.string.cancelar, (d, w) -> onDone.run())
                .setOnCancelListener(d -> onDone.run())
                .show();
    }

    /** Vuelve al inicio, que muestra el saldo actualizado. */
    private static void finish(AppCompatActivity activity) {
        Intent i = new Intent(activity, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        i.putExtra(MainActivity.EXTRA_SAVED, true);
        activity.startActivity(i);
        activity.finish();
    }
}
