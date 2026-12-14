package cl.inacap.gastoia.data;

import cl.inacap.gastoia.model.User;

/**
 * Autenticación de usuarios. Todos los métodos pueden bloquear (red o disco):
 * llamarlos siempre fuera del hilo principal, por ejemplo con AppExecutors.
 */
public interface AuthRepository {
    /** Lanza DataException si el correo o la contraseña no coinciden. */
    User login(String email, String password);

    /** Lanza DataException si el correo ya existe. */
    User register(String email, String password, boolean consent);

    /** Usuario con sesión activa, o null. */
    User currentUser();

    void logout();

    /** Guarda la aceptación expresa del procesamiento de comprobantes. */
    void setConsent(boolean consent);
}
