package cl.inacap.gastoia.data.remote;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TimeZone;

import cl.inacap.gastoia.data.DataException;
import cl.inacap.gastoia.data.MovementRepository;
import cl.inacap.gastoia.model.AiResult;
import cl.inacap.gastoia.model.Categories;
import cl.inacap.gastoia.model.Movement;
import cl.inacap.gastoia.model.MovementType;
import cl.inacap.gastoia.model.Source;

/**
 * Movimientos en Supabase (tabla public.movimientos). Las reglas RLS de la base hacen que cada
 * usuario solo vea, cree y elimine sus propios registros; user_id lo completa la base con auth.uid().
 *
 * Columnas: id uuid, user_id uuid, tipo (gasto|ingreso), comercio, concepto, fecha date, monto integer,
 * categoria_id → categorias.id, origen (foto_ia|corregido|manual), confianza jsonb, imagen_path, created_at.
 */
public class RemoteMovementRepository implements MovementRepository {
    private static final String COLS = "id,tipo,comercio,fecha,monto,categoria_id,origen,confianza,created_at";

    private final SupabaseSession session;
    /** Caché de la tabla categorias: nombre → id e id → nombre. */
    private final Map<String, Integer> categoryIds = new HashMap<>();
    private final Map<Integer, String> categoryNames = new HashMap<>();

    public RemoteMovementRepository(SupabaseSession session) {
        this.session = session;
    }

    @Override
    public List<Movement> list(String userId) {
        loadCategories();
        String res = get("/rest/v1/movimientos?select=" + COLS + "&user_id=eq." + userId
                + "&order=fecha.desc,created_at.desc");
        List<Movement> out = new ArrayList<>();
        try {
            JSONArray arr = new JSONArray(res);
            for (int i = 0; i < arr.length(); i++) out.add(fromJson(arr.getJSONObject(i), userId));
        } catch (Exception e) {
            throw new DataException("No se pudieron leer los movimientos", e);
        }
        return out;
    }

    @Override
    public String add(Movement m) {
        loadCategories();
        try {
            JSONObject body = new JSONObject()
                    .put("tipo", m.type == MovementType.GASTO ? "gasto" : "ingreso")
                    .put("comercio", m.merchant)
                    .put("fecha", m.date)
                    .put("monto", m.amount)
                    .put("origen", sourceToDb(m.source));
            Integer catId = categoryIds.get(m.category);
            body.put("categoria_id", catId != null ? catId : JSONObject.NULL);
            JSONObject conf = confidenceJson(m);
            body.put("confianza", conf != null ? conf : JSONObject.NULL);
            String res = SupabaseHttp.request("POST", "/rest/v1/movimientos", body.toString(),
                    session.accessToken(), "return=representation");
            JSONArray arr = new JSONArray(res);
            m.id = arr.getJSONObject(0).getString("id");
            return m.id;
        } catch (DataException e) {
            throw e;
        } catch (Exception e) {
            throw new DataException("No se pudo guardar el movimiento", e);
        }
    }

    @Override
    public void delete(String userId, String movementId) {
        SupabaseHttp.request("DELETE", "/rest/v1/movimientos?id=eq." + movementId + "&user_id=eq." + userId,
                null, session.accessToken(), null);
    }

    /** Saldo desde la vista saldo_usuario (la base suma ingresos y resta gastos). */
    @Override
    public long balance(String userId) {
        String res = get("/rest/v1/saldo_usuario?select=saldo&user_id=eq." + userId);
        try {
            JSONArray arr = new JSONArray(res);
            return arr.length() == 0 ? 0 : arr.getJSONObject(0).optLong("saldo", 0);
        } catch (Exception e) {
            throw new DataException("No se pudo leer el saldo", e);
        }
    }

    @Override
    public Movement findSimilar(Movement m) {
        loadCategories();
        String res = get("/rest/v1/movimientos?select=" + COLS + "&user_id=eq." + m.userId
                + "&tipo=eq." + (m.type == MovementType.GASTO ? "gasto" : "ingreso")
                + "&monto=eq." + m.amount + "&fecha=eq." + m.date + "&limit=1");
        try {
            JSONArray arr = new JSONArray(res);
            return arr.length() == 0 ? null : fromJson(arr.getJSONObject(0), m.userId);
        } catch (Exception e) {
            throw new DataException("No se pudo revisar si el movimiento está duplicado", e);
        }
    }

    // ---------- Conversión ----------

    private Movement fromJson(JSONObject j, String userId) {
        Movement m = new Movement();
        m.id = j.optString("id");
        m.userId = userId;
        m.type = "ingreso".equals(j.optString("tipo")) ? MovementType.INGRESO : MovementType.GASTO;
        m.merchant = j.optString("comercio", "");
        m.date = j.optString("fecha", "");
        m.amount = j.optLong("monto", 0);
        String name = j.isNull("categoria_id") ? null : categoryNames.get(j.optInt("categoria_id"));
        m.category = name != null ? name : Categories.normalize(null, m.type);
        m.source = sourceFromDb(j.optString("origen"));
        m.createdAt = parseTimestamp(j.optString("created_at"));
        JSONObject conf = j.optJSONObject("confianza");
        if (conf != null) {
            m.confMerchant = conf.optInt("comercio", -1);
            m.confDate = conf.optInt("fecha", -1);
            m.confAmount = conf.optInt("monto", -1);
            m.confCategory = conf.optInt("categoria", -1);
            m.aiFields = conf.optInt("campos_leidos", 0);
            m.correctedFields = conf.optInt("campos_corregidos", 0);
            m.durationMs = conf.optLong("duracion_ms", -1);
        }
        return m;
    }

    /**
     * confianza (jsonb): confianza de la IA por campo y datos de la prueba.
     * Ejemplo: {"comercio":93,"fecha":91,"monto":54,"categoria":88,"campos_leidos":4,"campos_corregidos":1,"duracion_ms":21500}
     */
    static JSONObject confidenceJson(Movement m) throws Exception {
        if (m.aiFields <= 0 && m.confMerchant < 0) return null;
        JSONObject c = new JSONObject();
        if (m.confMerchant >= 0) c.put("comercio", m.confMerchant);
        if (m.confDate >= 0) c.put("fecha", m.confDate);
        if (m.confAmount >= 0) c.put("monto", m.confAmount);
        if (m.confCategory >= 0) c.put("categoria", m.confCategory);
        c.put("campos_leidos", m.aiFields > 0 ? m.aiFields : AiResult.FIELDS);
        c.put("campos_corregidos", m.correctedFields);
        if (m.durationMs > 0) c.put("duracion_ms", m.durationMs);
        return c;
    }

    static String sourceToDb(Source s) {
        switch (s) {
            case FOTO_IA: return "foto_ia";
            case CORREGIDO: return "corregido";
            default: return "manual";
        }
    }

    static Source sourceFromDb(String s) {
        if ("foto_ia".equals(s)) return Source.FOTO_IA;
        if ("corregido".equals(s)) return Source.CORREGIDO;
        return Source.MANUAL;
    }

    private static long parseTimestamp(String ts) {
        if (ts == null || ts.length() < 19) return 0;
        try {
            SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US);
            f.setTimeZone(TimeZone.getTimeZone("UTC"));
            return f.parse(ts.substring(0, 19)).getTime(); // Supabase entrega created_at en UTC (+00:00)
        } catch (Exception e) {
            return 0;
        }
    }

    // ---------- Apoyo ----------

    private synchronized void loadCategories() {
        if (!categoryIds.isEmpty()) return;
        String res = get("/rest/v1/categorias?select=id,nombre,tipo");
        try {
            JSONArray arr = new JSONArray(res);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject c = arr.getJSONObject(i);
                categoryIds.put(c.getString("nombre"), c.getInt("id"));
                categoryNames.put(c.getInt("id"), c.getString("nombre"));
            }
        } catch (Exception e) {
            throw new DataException("No se pudieron leer las categorías", e);
        }
    }

    private String get(String path) {
        return SupabaseHttp.request("GET", path, null, session.accessToken(), null);
    }
}
