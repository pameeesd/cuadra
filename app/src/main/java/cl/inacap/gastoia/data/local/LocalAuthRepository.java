package cl.inacap.gastoia.data.local;

import android.content.ContentValues;
import android.content.Context;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;

import java.util.Locale;

import cl.inacap.gastoia.data.AuthRepository;
import cl.inacap.gastoia.data.DataException;
import cl.inacap.gastoia.model.User;

/** Cuentas guardadas en SQLite; la sesión activa se recuerda en SharedPreferences. */
public class LocalAuthRepository implements AuthRepository {
    private static final String PREFS = "sesion";
    private static final String KEY_USER = "user_id";

    private final LocalDatabase helper;
    private final SharedPreferences prefs;

    public LocalAuthRepository(Context context, LocalDatabase helper) {
        this.helper = helper;
        this.prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    @Override
    public User login(String email, String password) {
        String e = clean(email);
        try (Cursor c = helper.getReadableDatabase().rawQuery(
                "SELECT id, password_hash, salt, consent FROM users WHERE email = ?", new String[]{e})) {
            if (c.moveToFirst() && Passwords.matches(password, c.getString(2), c.getString(1))) {
                long id = c.getLong(0);
                prefs.edit().putLong(KEY_USER, id).apply();
                return new User(String.valueOf(id), e, c.getInt(3) == 1);
            }
        }
        throw new DataException("Correo o contraseña incorrectos");
    }

    @Override
    public User register(String email, String password, boolean consent) {
        String e = clean(email);
        SQLiteDatabase db = helper.getWritableDatabase();
        try (Cursor c = db.rawQuery("SELECT id FROM users WHERE email = ?", new String[]{e})) {
            if (c.moveToFirst()) throw new DataException("Ya existe una cuenta con ese correo");
        }
        String salt = Passwords.newSalt();
        ContentValues v = new ContentValues();
        v.put("email", e);
        v.put("password_hash", Passwords.hash(password, salt));
        v.put("salt", salt);
        v.put("consent", consent ? 1 : 0);
        v.put("created_at", System.currentTimeMillis());
        long id = db.insert("users", null, v);
        if (id < 0) throw new DataException("No se pudo crear la cuenta");
        prefs.edit().putLong(KEY_USER, id).apply();
        return new User(String.valueOf(id), e, consent);
    }

    @Override
    public User currentUser() {
        long id = prefs.getLong(KEY_USER, -1);
        if (id < 0) return null;
        try (Cursor c = helper.getReadableDatabase().rawQuery(
                "SELECT email, consent FROM users WHERE id = ?", new String[]{String.valueOf(id)})) {
            if (c.moveToFirst()) return new User(String.valueOf(id), c.getString(0), c.getInt(1) == 1);
        }
        prefs.edit().remove(KEY_USER).apply();
        return null;
    }

    @Override
    public void logout() {
        prefs.edit().remove(KEY_USER).apply();
    }

    @Override
    public void setConsent(boolean consent) {
        long id = prefs.getLong(KEY_USER, -1);
        if (id < 0) return;
        ContentValues v = new ContentValues();
        v.put("consent", consent ? 1 : 0);
        helper.getWritableDatabase().update("users", v, "id = ?", new String[]{String.valueOf(id)});
    }

    private static String clean(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }
}
