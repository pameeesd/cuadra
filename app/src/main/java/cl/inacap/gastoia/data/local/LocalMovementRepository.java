package cl.inacap.gastoia.data.local;

import android.content.ContentValues;
import android.database.Cursor;

import java.util.ArrayList;
import java.util.List;

import cl.inacap.gastoia.data.DataException;
import cl.inacap.gastoia.data.MovementRepository;
import cl.inacap.gastoia.model.Movement;
import cl.inacap.gastoia.model.MovementType;
import cl.inacap.gastoia.model.Source;

public class LocalMovementRepository implements MovementRepository {
    private static final String COLS = "id, user_id, type, merchant, category, amount, date, source, "
            + "ai_fields, corrected_fields, duration_ms, created_at";

    private final LocalDatabase helper;

    public LocalMovementRepository(LocalDatabase helper) {
        this.helper = helper;
    }

    @Override
    public List<Movement> list(String userId) {
        List<Movement> out = new ArrayList<>();
        try (Cursor c = helper.getReadableDatabase().rawQuery(
                "SELECT " + COLS + " FROM movements WHERE user_id = ? ORDER BY date DESC, created_at DESC, id DESC",
                new String[]{userId})) {
            while (c.moveToNext()) out.add(read(c));
        }
        return out;
    }

    @Override
    public String add(Movement m) {
        ContentValues v = new ContentValues();
        v.put("user_id", Long.parseLong(m.userId));
        v.put("type", m.type.name());
        v.put("merchant", m.merchant);
        v.put("category", m.category);
        v.put("amount", m.amount);
        v.put("date", m.date);
        v.put("source", m.source.name());
        v.put("ai_fields", m.aiFields);
        v.put("corrected_fields", m.correctedFields);
        v.put("duration_ms", m.durationMs);
        v.put("created_at", m.createdAt > 0 ? m.createdAt : System.currentTimeMillis());
        long id = helper.getWritableDatabase().insert("movements", null, v);
        if (id < 0) throw new DataException("No se pudo guardar el movimiento");
        m.id = String.valueOf(id);
        return m.id;
    }

    @Override
    public void delete(String userId, String movementId) {
        helper.getWritableDatabase().delete("movements", "id = ? AND user_id = ?",
                new String[]{movementId, userId});
    }

    @Override
    public long balance(String userId) {
        try (Cursor c = helper.getReadableDatabase().rawQuery(
                "SELECT COALESCE(SUM(CASE WHEN type = 'INGRESO' THEN amount ELSE -amount END), 0) "
                        + "FROM movements WHERE user_id = ?", new String[]{userId})) {
            return c.moveToFirst() ? c.getLong(0) : 0;
        }
    }

    @Override
    public Movement findSimilar(Movement m) {
        try (Cursor c = helper.getReadableDatabase().rawQuery(
                "SELECT " + COLS + " FROM movements WHERE user_id = ? AND type = ? AND amount = ? AND date = ? LIMIT 1",
                new String[]{m.userId, m.type.name(), String.valueOf(m.amount), m.date})) {
            return c.moveToFirst() ? read(c) : null;
        }
    }

    private static Movement read(Cursor c) {
        Movement m = new Movement();
        m.id = String.valueOf(c.getLong(0));
        m.userId = String.valueOf(c.getLong(1));
        m.type = MovementType.valueOf(c.getString(2));
        m.merchant = c.getString(3);
        m.category = c.getString(4);
        m.amount = c.getLong(5);
        m.date = c.getString(6);
        m.source = Source.valueOf(c.getString(7));
        m.aiFields = c.getInt(8);
        m.correctedFields = c.getInt(9);
        m.durationMs = c.getLong(10);
        m.createdAt = c.getLong(11);
        return m;
    }
}
