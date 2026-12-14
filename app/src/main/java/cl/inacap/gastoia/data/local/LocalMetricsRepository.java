package cl.inacap.gastoia.data.local;

import android.content.Context;
import android.content.SharedPreferences;

import cl.inacap.gastoia.data.MetricsRepository;

public class LocalMetricsRepository implements MetricsRepository {
    private final SharedPreferences prefs;

    public LocalMetricsRepository(Context context) {
        prefs = context.getSharedPreferences("metricas", Context.MODE_PRIVATE);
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
