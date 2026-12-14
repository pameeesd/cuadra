package cl.inacap.gastoia.ui;

import android.content.Intent;
import android.os.Bundle;
import android.widget.Toast;

import androidx.appcompat.app.AppCompatActivity;
import androidx.fragment.app.Fragment;

import com.google.android.material.bottomnavigation.BottomNavigationView;

import cl.inacap.gastoia.R;
import cl.inacap.gastoia.ui.common.Session;
import cl.inacap.gastoia.ui.history.HistoryFragment;
import cl.inacap.gastoia.ui.home.HomeFragment;
import cl.inacap.gastoia.ui.stats.StatsFragment;

/** Contenedor con la barra de navegación: Inicio (P2), Historial (P6) y Estadísticas (P7). */
public class MainActivity extends AppCompatActivity {
    public static final String EXTRA_SAVED = "saved";

    private BottomNavigationView nav;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (Session.require(this) == null) return;
        setContentView(R.layout.activity_main);
        nav = findViewById(R.id.bottomNav);
        nav.setOnItemSelectedListener(item -> {
            int id = item.getItemId();
            Fragment f;
            if (id == R.id.nav_historial) f = new HistoryFragment();
            else if (id == R.id.nav_estadisticas) f = new StatsFragment();
            else f = new HomeFragment();
            getSupportFragmentManager().beginTransaction().replace(R.id.container, f).commit();
            return true;
        });
        if (savedInstanceState == null) nav.setSelectedItemId(R.id.nav_inicio);
    }

    /** Se llama al volver después de guardar un movimiento. */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (intent.getBooleanExtra(EXTRA_SAVED, false)) {
            Toast.makeText(this, R.string.guardado, Toast.LENGTH_SHORT).show();
            nav.setSelectedItemId(R.id.nav_inicio);
        }
    }

    public void goToHistory() {
        nav.setSelectedItemId(R.id.nav_historial);
    }
}
