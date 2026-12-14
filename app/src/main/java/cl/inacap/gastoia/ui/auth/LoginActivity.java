package cl.inacap.gastoia.ui.auth;

import android.content.Intent;
import android.os.Bundle;
import android.util.Patterns;
import android.view.View;
import android.widget.Toast;

import androidx.appcompat.app.AppCompatActivity;

import com.google.android.material.button.MaterialButton;
import com.google.android.material.checkbox.MaterialCheckBox;
import com.google.android.material.textfield.TextInputEditText;
import com.google.android.material.textfield.TextInputLayout;

import cl.inacap.gastoia.R;
import cl.inacap.gastoia.data.DataModule;
import cl.inacap.gastoia.model.User;
import cl.inacap.gastoia.ui.MainActivity;
import cl.inacap.gastoia.ui.common.Session;
import cl.inacap.gastoia.util.AppExecutors;

/** P1 · Acceso: ingreso, creación de cuenta y consentimiento expreso. */
public class LoginActivity extends AppCompatActivity {
    private TextInputLayout tilEmail, tilPassword;
    private TextInputEditText etEmail, etPassword;
    private MaterialCheckBox cbConsent;
    private MaterialButton btnPrimary, btnToggle;
    private boolean registerMode = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_login);
        tilEmail = findViewById(R.id.tilEmail);
        tilPassword = findViewById(R.id.tilPassword);
        etEmail = findViewById(R.id.etEmail);
        etPassword = findViewById(R.id.etPassword);
        cbConsent = findViewById(R.id.cbConsent);
        btnPrimary = findViewById(R.id.btnPrimary);
        btnToggle = findViewById(R.id.btnToggleMode);

        btnPrimary.setOnClickListener(v -> submit());
        btnToggle.setOnClickListener(v -> {
            registerMode = !registerMode;
            btnPrimary.setText(registerMode ? R.string.crear_cuenta : R.string.ingresar);
            btnToggle.setText(registerMode ? R.string.ya_tengo_cuenta : R.string.crear_cuenta);
            findViewById(R.id.tvDemo).setVisibility(registerMode || !isLocal() ? View.GONE : View.VISIBLE);
        });

        findViewById(R.id.tvDemo).setVisibility(isLocal() ? View.VISIBLE : View.GONE);

        // Si ya hay una sesión guardada se entra directo al inicio.
        setLoading(true);
        AppExecutors.run(() -> DataModule.auth().currentUser(), new AppExecutors.Callback<User>() {
            @Override
            public void onSuccess(User user) {
                setLoading(false);
                if (user != null) openMain(user);
            }

            @Override
            public void onError(Exception e) {
                setLoading(false);
            }
        });
    }

    private void submit() {
        tilEmail.setError(null);
        tilPassword.setError(null);
        String email = text(etEmail);
        String pass = text(etPassword);
        boolean ok = true;
        if (!Patterns.EMAIL_ADDRESS.matcher(email).matches()) {
            tilEmail.setError(getString(R.string.error_correo));
            ok = false;
        }
        if (pass.length() < 6) {
            tilPassword.setError(getString(R.string.error_contrasena));
            ok = false;
        }
        // Consentimiento expreso antes de procesar cualquier imagen (sección 8 del preinforme).
        if (!cbConsent.isChecked()) {
            Toast.makeText(this, R.string.error_consentimiento, Toast.LENGTH_LONG).show();
            ok = false;
        }
        if (!ok) return;

        setLoading(true);
        final boolean register = registerMode;
        AppExecutors.run(() -> {
            if (register) return DataModule.auth().register(email, pass, true);
            User u = DataModule.auth().login(email, pass);
            if (!u.consent) {
                DataModule.auth().setConsent(true);
                u.consent = true;
            }
            return u;
        }, new AppExecutors.Callback<User>() {
            @Override
            public void onSuccess(User user) {
                setLoading(false);
                openMain(user);
            }

            @Override
            public void onError(Exception e) {
                setLoading(false);
                Toast.makeText(LoginActivity.this, e.getMessage(), Toast.LENGTH_LONG).show();
            }
        });
    }

    private void openMain(User user) {
        Session.set(user);
        startActivity(new Intent(this, MainActivity.class));
        finish();
    }

    private void setLoading(boolean loading) {
        btnPrimary.setEnabled(!loading);
        btnToggle.setEnabled(!loading);
    }

    /** La cuenta de prueba solo existe en la base local. */
    private static boolean isLocal() {
        return DataModule.backend() == DataModule.Backend.LOCAL;
    }

    private static String text(TextInputEditText et) {
        return et.getText() == null ? "" : et.getText().toString().trim();
    }
}
