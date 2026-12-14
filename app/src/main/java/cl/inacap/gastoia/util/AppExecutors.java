package cl.inacap.gastoia.util;

import android.os.Handler;
import android.os.Looper;

import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Ejecuta el trabajo pesado (base de datos, OCR, llamadas de red) fuera del hilo principal
 * y entrega el resultado en el hilo de la interfaz.
 */
public final class AppExecutors {
    private AppExecutors() {}

    private static final ExecutorService IO = Executors.newFixedThreadPool(3);
    private static final Handler MAIN = new Handler(Looper.getMainLooper());

    public interface Callback<T> {
        void onSuccess(T result);

        void onError(Exception e);
    }

    public static <T> void run(Callable<T> work, Callback<T> callback) {
        IO.execute(() -> {
            try {
                T result = work.call();
                MAIN.post(() -> callback.onSuccess(result));
            } catch (Exception e) {
                MAIN.post(() -> callback.onError(e));
            }
        });
    }
}
