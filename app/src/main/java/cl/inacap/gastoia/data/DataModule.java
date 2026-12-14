package cl.inacap.gastoia.data;

import android.content.Context;

import cl.inacap.gastoia.data.local.LocalAuthRepository;
import cl.inacap.gastoia.data.local.LocalDatabase;
import cl.inacap.gastoia.data.local.LocalMetricsRepository;
import cl.inacap.gastoia.data.local.LocalMovementRepository;
import cl.inacap.gastoia.data.remote.RemoteAuthRepository;
import cl.inacap.gastoia.data.remote.RemoteConfig;
import cl.inacap.gastoia.data.remote.RemoteMetricsRepository;
import cl.inacap.gastoia.data.remote.RemoteMovementRepository;
import cl.inacap.gastoia.data.remote.SupabaseSession;

/**
 * Punto único donde se elige la base de datos.
 *
 * - REMOTE: Supabase (PostgreSQL + Auth), cuando local.properties tiene SUPABASE_URL y SUPABASE_ANON_KEY.
 * - LOCAL: SQLite en el celular, si falta la clave (útil para probar sin internet).
 *
 * El resto de la app solo conoce las interfaces, así que las pantallas no cambian.
 */
public final class DataModule {
    private DataModule() {}

    public enum Backend { LOCAL, REMOTE }

    private static Backend backend;
    private static AuthRepository auth;
    private static MovementRepository movements;
    private static MetricsRepository metrics;

    public static synchronized void init(Context context) {
        if (auth != null) return;
        Context app = context.getApplicationContext();
        if (RemoteConfig.isConfigured()) {
            backend = Backend.REMOTE;
            SupabaseSession session = new SupabaseSession(app);
            auth = new RemoteAuthRepository(session);
            movements = new RemoteMovementRepository(session);
            metrics = new RemoteMetricsRepository(app);
        } else {
            backend = Backend.LOCAL;
            LocalDatabase db = new LocalDatabase(app);
            auth = new LocalAuthRepository(app, db);
            movements = new LocalMovementRepository(db);
            metrics = new LocalMetricsRepository(app);
        }
    }

    public static Backend backend() {
        return backend;
    }

    public static AuthRepository auth() {
        return auth;
    }

    public static MovementRepository movements() {
        return movements;
    }

    public static MetricsRepository metrics() {
        return metrics;
    }
}
