package cl.inacap.gastoia.data.remote;

import android.content.Context;
import android.content.SharedPreferences;

import cl.inacap.gastoia.data.MetricsRepository;

/**
 * La base de Supabase no tiene tabla para la línea base de la prueba (la pantalla Métricas se retiró),
 * así que este valor se guarda solo en el celular.
 */
public class RemoteMetricsRepository implements MetricsRepository {
    private final SharedPreferences prefs;

    public RemoteMetricsRepository(Context context) {
        prefs = context.getApplicationContext().getSharedPreferences("metricas", Context.MODE_PRIVATE);
    }

    @Override
    public long manualBaselineMs(String userId) {
        return prefs.getLong("manual_" + userId, -1);
    }

    @Override
    public void setManualBaselineMs(String userId, long millis) {
        prefs.edit().putLong("manual_" + userId, millis).apply();
    }
}
