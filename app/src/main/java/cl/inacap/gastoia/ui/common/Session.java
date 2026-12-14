package cl.inacap.gastoia.ui.common;

import android.app.Activity;
import android.content.Intent;

import cl.inacap.gastoia.model.User;
import cl.inacap.gastoia.ui.auth.LoginActivity;

/** Usuario con sesión activa en memoria. Si el sistema cerró la app, se vuelve a la pantalla de acceso. */
public final class Session {
    private Session() {}

    private static User user;

    public static void set(User u) {
        user = u;
    }

    public static User get() {
        return user;
    }

    /** Devuelve el usuario o cierra la pantalla y abre el acceso. */
    public static User require(Activity activity) {
        if (user == null) {
            Intent i = new Intent(activity, LoginActivity.class);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
            activity.startActivity(i);
            activity.finish();
        }
        return user;
    }
}
