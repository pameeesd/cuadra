package cl.inacap.gastoia.ui.capture;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.View;
import android.widget.ImageView;
import android.widget.TextView;
import android.widget.Toast;

import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.appcompat.app.AlertDialog;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.FileProvider;

import com.google.android.material.button.MaterialButtonToggleGroup;

import java.io.File;

import cl.inacap.gastoia.BuildConfig;
import cl.inacap.gastoia.R;
import cl.inacap.gastoia.ai.AiConfig;
import cl.inacap.gastoia.ai.ReceiptAnalyzer;
import cl.inacap.gastoia.data.DataModule;
import cl.inacap.gastoia.model.AiResult;
import cl.inacap.gastoia.model.MovementType;
import cl.inacap.gastoia.model.User;
import cl.inacap.gastoia.ui.common.Session;
import cl.inacap.gastoia.ui.review.CorrectActivity;
import cl.inacap.gastoia.ui.review.FlowExtras;
import cl.inacap.gastoia.ui.review.ReviewActivity;
import cl.inacap.gastoia.util.AppExecutors;
import cl.inacap.gastoia.util.ImageUtils;

/**
 * P3 · Fotografiar comprobante. Después de la foto interviene la IA (OCR + Gemini) y,
 * según la confianza, se abre "Revisar datos" (≥ 80 %) o "Corregir datos" (< 80 %).
 */
public class CaptureActivity extends AppCompatActivity {
    public static final String EXTRA_TYPE = "type";

    private MovementType type = MovementType.GASTO;
    private User user;
    /** Inicio del cronómetro de la métrica: se abre la cámara. */
    private long startedAt;
    private File pendingPhoto;
    private boolean busy;

    private ImageView ivPreview, ivPlaceholder;
    private View progress;
    private MaterialButtonToggleGroup toggle;

    private final ActivityResultLauncher<Uri> takePicture =
            registerForActivityResult(new ActivityResultContracts.TakePicture(), ok -> {
                if (Boolean.TRUE.equals(ok) && pendingPhoto != null) process(pendingPhoto, false);
            });

    private final ActivityResultLauncher<String> pickImage =
            registerForActivityResult(new ActivityResultContracts.GetContent(), uri -> {
                if (uri != null) process(uri);
            });

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        user = Session.require(this);
        if (user == null) return;
        setContentView(R.layout.activity_capture);

        ((TextView) findViewById(R.id.tvTitle)).setText(R.string.fotografiar_titulo);
        findViewById(R.id.btnBack).setOnClickListener(v -> finish());
        ivPreview = findViewById(R.id.ivPreview);
        ivPlaceholder = findViewById(R.id.ivPlaceholder);
        progress = findViewById(R.id.progress);
        toggle = findViewById(R.id.toggleType);

        if (savedInstanceState != null) {
            startedAt = savedInstanceState.getLong("startedAt");
            String p = savedInstanceState.getString("photo");
            if (p != null) pendingPhoto = new File(p);
            type = MovementType.valueOf(savedInstanceState.getString("type", MovementType.GASTO.name()));
        } else {
            startedAt = SystemClock.elapsedRealtime();
            String t = getIntent().getStringExtra(EXTRA_TYPE);
            if (t != null) type = MovementType.valueOf(t);
        }
        toggle.check(type == MovementType.GASTO ? R.id.btnTypeGasto : R.id.btnTypeIngreso);
        toggle.addOnButtonCheckedListener((group, id, checked) -> {
            if (checked) type = id == R.id.btnTypeIngreso ? MovementType.INGRESO : MovementType.GASTO;
        });

        findViewById(R.id.btnShutter).setOnClickListener(v -> withConsent(this::openCamera));
        findViewById(R.id.viewer).setOnClickListener(v -> withConsent(this::openCamera));
        findViewById(R.id.btnGallery).setOnClickListener(v -> withConsent(() -> pickImage.launch("image/*")));
        findViewById(R.id.btnManual).setOnClickListener(v -> {
            Intent i = new Intent(this, CorrectActivity.class);
            i.putExtra(FlowExtras.MODE, FlowExtras.MODE_MANUAL);
            i.putExtra(FlowExtras.TYPE, type.name());
            i.putExtra(FlowExtras.START, startedAt);
            startActivity(i);
        });
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        out.putLong("startedAt", startedAt);
        out.putString("type", type.name());
        if (pendingPhoto != null) out.putString("photo", pendingPhoto.getAbsolutePath());
    }

    /** "Repetir foto" desde Corregir datos: vuelve aquí y abre la cámara de nuevo. */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        ivPreview.setVisibility(View.GONE);
        ivPlaceholder.setVisibility(View.VISIBLE);
        if (intent.getBooleanExtra(FlowExtras.RETAKE, false)) openCamera();
    }

    /** La app pide aceptación expresa antes de procesar cualquier imagen. */
    private void withConsent(Runnable action) {
        if (busy) return;
        if (user.consent) {
            action.run();
            return;
        }
        new AlertDialog.Builder(this)
                .setTitle(R.string.privacidad_titulo)
                .setMessage(R.string.privacidad_texto)
                .setPositiveButton(R.string.consentimiento, (d, w) -> AppExecutors.run(() -> {
                    DataModule.auth().setConsent(true);
                    return true;
                }, new AppExecutors.Callback<Boolean>() {
                    @Override
                    public void onSuccess(Boolean r) {
                        user.consent = true;
                        action.run();
                    }

                    @Override
                    public void onError(Exception e) {
                        Toast.makeText(CaptureActivity.this, e.getMessage(), Toast.LENGTH_LONG).show();
                    }
                }))
                .setNegativeButton(R.string.cancelar, null)
                .show();
    }

    private void openCamera() {
        try {
            pendingPhoto = ImageUtils.newImageFile(this);
            Uri uri = FileProvider.getUriForFile(this, BuildConfig.APPLICATION_ID + ".fileprovider", pendingPhoto);
            takePicture.launch(uri);
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, "No hay una app de cámara disponible. Usa \"Subir de galería\".", Toast.LENGTH_LONG).show();
        }
    }

    /** Imagen de la galería: se copia a la app y se procesa. */
    private void process(Uri galleryUri) {
        setBusy(true);
        AppExecutors.run(() -> ImageUtils.copyToCache(this, galleryUri), new AppExecutors.Callback<File>() {
            @Override
            public void onSuccess(File file) {
                process(file, true);
            }

            @Override
            public void onError(Exception e) {
                setBusy(false);
                Toast.makeText(CaptureActivity.this, getString(R.string.error_ia, e.getMessage()), Toast.LENGTH_LONG).show();
            }
        });
    }

    /** Interviene la IA: lee y clasifica. */
    private void process(File photo, boolean alreadyBusy) {
        if (!alreadyBusy) setBusy(true);
        final MovementType t = type;
        AppExecutors.run(() -> {
            ImageUtils.normalize(photo);
            return ReceiptAnalyzer.analyze(getApplicationContext(), Uri.fromFile(photo), t);
        }, new AppExecutors.Callback<AiResult>() {
            @Override
            public void onSuccess(AiResult result) {
                setBusy(false);
                showPreview(photo);
                openResult(result, photo);
            }

            @Override
            public void onError(Exception e) {
                setBusy(false);
                Toast.makeText(CaptureActivity.this, getString(R.string.error_ia, e.getMessage()), Toast.LENGTH_LONG).show();
            }
        });
    }

    /** Decisión del diagrama: ¿confianza ≥ 80 %? Sí → Revisar datos. No → Corregir datos. */
    private void openResult(AiResult result, File photo) {
        boolean confident = result.allAbove(AiConfig.CONFIDENCE_THRESHOLD);
        Intent i = new Intent(this, confident ? ReviewActivity.class : CorrectActivity.class);
        i.putExtra(FlowExtras.RESULT, result);
        i.putExtra(FlowExtras.IMAGE, photo.getAbsolutePath());
        i.putExtra(FlowExtras.TYPE, result.type.name());
        i.putExtra(FlowExtras.START, startedAt);
        i.putExtra(FlowExtras.MODE, FlowExtras.MODE_CORRECT);
        startActivity(i);
    }

    private void showPreview(File photo) {
        Bitmap b = ImageUtils.thumbnail(photo.getAbsolutePath(), 900);
        if (b != null) {
            ivPreview.setImageBitmap(b);
            ivPreview.setVisibility(View.VISIBLE);
            ivPlaceholder.setVisibility(View.GONE);
        }
    }

    private void setBusy(boolean b) {
        busy = b;
        progress.setVisibility(b ? View.VISIBLE : View.GONE);
    }
}
