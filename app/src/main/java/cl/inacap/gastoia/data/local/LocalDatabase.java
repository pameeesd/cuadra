package cl.inacap.gastoia.data.local;

import android.content.ContentValues;
import android.content.Context;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;

import java.util.Calendar;
import java.util.Locale;

/**
 * Base de datos local (SQLite) usada mientras la base remota está en construcción.
 * Las tablas tienen las mismas columnas que docs/schema.sql para facilitar la migración.
 */
public class LocalDatabase extends SQLiteOpenHelper {
    private static final String NAME = "gastoia.db";
    private static final int VERSION = 1;

    public static final String DEMO_EMAIL = "demo@cuadra.cl";
    public static final String DEMO_PASSWORD = "demo1234";

    public LocalDatabase(Context context) {
        super(context, NAME, null, VERSION);
    }

    @Override
    public void onConfigure(SQLiteDatabase db) {
        db.setForeignKeyConstraintsEnabled(true);
    }

    @Override
    public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE users ("
                + "id INTEGER PRIMARY KEY AUTOINCREMENT,"
                + "email TEXT NOT NULL UNIQUE,"
                + "password_hash TEXT NOT NULL,"
                + "salt TEXT NOT NULL,"
                + "consent INTEGER NOT NULL DEFAULT 0,"
                + "created_at INTEGER NOT NULL)");
        db.execSQL("CREATE TABLE movements ("
                + "id INTEGER PRIMARY KEY AUTOINCREMENT,"
                + "user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,"
                + "type TEXT NOT NULL,"
                + "merchant TEXT NOT NULL,"
                + "category TEXT NOT NULL,"
                + "amount INTEGER NOT NULL,"
                + "date TEXT NOT NULL,"
                + "source TEXT NOT NULL,"
                + "ai_fields INTEGER NOT NULL DEFAULT 0,"
                + "corrected_fields INTEGER NOT NULL DEFAULT 0,"
                + "duration_ms INTEGER NOT NULL DEFAULT -1,"
                + "created_at INTEGER NOT NULL)");
        db.execSQL("CREATE INDEX idx_movements_user ON movements(user_id, date)");
        seedDemo(db);
    }

    @Override
    public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {
        // Primera versión: no hay migraciones todavía.
    }

    /**
     * Cuenta de prueba con movimientos de ejemplo (los del Figma) para la presentación.
     * Se registran como "Manual": no aportan datos a las métricas de la IA.
     */
    private void seedDemo(SQLiteDatabase db) {
        String salt = Passwords.newSalt();
        ContentValues u = new ContentValues();
        u.put("email", DEMO_EMAIL);
        u.put("password_hash", Passwords.hash(DEMO_PASSWORD, salt));
        u.put("salt", salt);
        u.put("consent", 1);
        u.put("created_at", System.currentTimeMillis());
        long userId = db.insert("users", null, u);

        Calendar now = Calendar.getInstance();
        Calendar prev = Calendar.getInstance();
        prev.add(Calendar.MONTH, -1);
        int today = now.get(Calendar.DAY_OF_MONTH);

        insert(db, userId, "INGRESO", "Sueldo", "Sueldo", 850000, day(prev, 30));
        insert(db, userId, "GASTO", "Arriendo", "Hogar", 220000, day(prev, 5));
        insert(db, userId, "GASTO", "Bencina Copec", "Transporte", 20110, day(prev, 12));
        insert(db, userId, "GASTO", "Panadería La Espiga", "Alimentación", 4350, day(now, Math.min(today, 14)));
        insert(db, userId, "INGRESO", "Abono por transferencia", "Abono por transferencia", 60000, day(now, Math.min(today, 15)));
        insert(db, userId, "GASTO", "Cuenta de luz", "Servicios básicos", 38200, day(now, Math.min(today, 18)));
        insert(db, userId, "GASTO", "Farmacia Central", "Salud", 14990, day(now, Math.min(today, 20)));
    }

    private static String day(Calendar month, int day) {
        int max = month.getActualMaximum(Calendar.DAY_OF_MONTH);
        return String.format(Locale.US, "%04d-%02d-%02d",
                month.get(Calendar.YEAR), month.get(Calendar.MONTH) + 1, Math.min(day, max));
    }

    private static void insert(SQLiteDatabase db, long userId, String type, String merchant,
                               String category, long amount, String date) {
        ContentValues v = new ContentValues();
        v.put("user_id", userId);
        v.put("type", type);
        v.put("merchant", merchant);
        v.put("category", category);
        v.put("amount", amount);
        v.put("date", date);
        v.put("source", "MANUAL");
        v.put("created_at", System.currentTimeMillis());
        db.insert("movements", null, v);
    }
}
