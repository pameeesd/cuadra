package cl.inacap.gastoia.data;

/** Error de la capa de datos con un mensaje listo para mostrar al usuario. */
public class DataException extends RuntimeException {
    public DataException(String message) {
        super(message);
    }

    public DataException(String message, Throwable cause) {
        super(message, cause);
    }
}
