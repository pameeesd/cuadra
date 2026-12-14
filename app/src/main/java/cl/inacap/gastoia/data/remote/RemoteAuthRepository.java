package cl.inacap.gastoia.data.remote;

import org.json.JSONObject;

import cl.inacap.gastoia.data.AuthRepository;
import cl.inacap.gastoia.data.DataException;
import cl.inacap.gastoia.model.User;

/**
 * Cuentas con Supabase Auth (correo y contraseña).
 * El consentimiento se guarda en user_metadata.consent del usuario.
 */
public class RemoteAuthRepository implements AuthRepository {
    private final SupabaseSession session;

    public RemoteAuthRepository(SupabaseSession session) {
        this.session = session;
    }

    @Override
    public User login(String email, String password) {
        try {
            JSONObject body = new JSONObject().put("email", email.trim().toLowerCase()).put("password", password);
            String res = SupabaseHttp.request("POST", "/auth/v1/token?grant_type=password", body.toString(), null, null);
            return session.save(new JSONObject(res));
        } catch (DataException e) {
            throw e;
        } catch (Exception e) {
            throw new DataException("No se pudo ingresar", e);
        }
    }

    @Override
    public User register(String email, String password, boolean consent) {
        try {
            JSONObject body = new JSONObject()
                    .put("email", email.trim().toLowerCase())
                    .put("password", password)
                    .put("data", new JSONObject().put("consent", consent));
            JSONObject res = new JSONObject(SupabaseHttp.request("POST", "/auth/v1/signup", body.toString(), null, null));
            if (!res.has("access_token")) {
                // El proyecto pide confirmar el correo antes de entregar una sesión.
                throw new DataException("Te enviamos un correo para confirmar la cuenta. Confírmalo y luego ingresa.");
            }
            return session.save(res);
        } catch (DataException e) {
            throw e;
        } catch (Exception e) {
            throw new DataException("No se pudo crear la cuenta", e);
        }
    }

    @Override
    public User currentUser() {
        User u = session.user();
        if (u == null) return null;
        try {
            session.accessToken(); // comprueba que la sesión siga vigente
            return u;
        } catch (DataException e) {
            return null;
        }
    }

    @Override
    public void logout() {
        try {
            SupabaseHttp.request("POST", "/auth/v1/logout", "{}", session.accessToken(), null);
        } catch (Exception ignored) {
            // Aunque falle la red, la sesión se borra del celular.
        }
        session.clear();
    }

    @Override
    public void setConsent(boolean consent) {
        try {
            JSONObject body = new JSONObject().put("data", new JSONObject().put("consent", consent));
            String res = SupabaseHttp.request("PUT", "/auth/v1/user", body.toString(), session.accessToken(), null);
            session.saveUser(new JSONObject(res));
        } catch (DataException e) {
            throw e;
        } catch (Exception e) {
            throw new DataException("No se pudo guardar el consentimiento", e);
        }
    }
}
