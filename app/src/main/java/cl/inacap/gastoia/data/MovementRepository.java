package cl.inacap.gastoia.data;

import java.util.List;

import cl.inacap.gastoia.model.Movement;

/**
 * Ingresos y gastos del usuario. El saldo se calcula con aritmética convencional
 * (suma de ingresos menos suma de gastos), nunca con la IA.
 * Llamar siempre fuera del hilo principal.
 */
public interface MovementRepository {
    /** Movimientos del usuario, del más reciente al más antiguo. */
    List<Movement> list(String userId);

    /** Guarda el movimiento y devuelve su id. */
    String add(Movement movement);

    /** El usuario puede eliminar sus registros (minimización de datos). */
    void delete(String userId, String movementId);

    long balance(String userId);

    /** Busca un movimiento igual (mismo tipo, monto y fecha) para avisar de un posible duplicado. */
    Movement findSimilar(Movement candidate);
}
