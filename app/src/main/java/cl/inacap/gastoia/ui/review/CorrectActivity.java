package cl.inacap.gastoia.ui.review;

import android.app.DatePickerDialog;
import android.content.Intent;
import android.os.Bundle;
import android.text.InputType;
import android.view.LayoutInflater;
import android.view.View;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.appcompat.app.AlertDialog;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.ContextCompat;

import com.google.android.material.button.MaterialButton;
import com.google.android.material.button.MaterialButtonToggleGroup;
import com.google.android.material.textfield.TextInputEditText;
import com.google.android.material.textfield.TextInputLayout;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

import cl.inacap.gastoia.R;
import cl.inacap.gastoia.ai.AiConfig;
import cl.inacap.gastoia.model.AiResult;
import cl.inacap.gastoia.model.Categories;
import cl.inacap.gastoia.model.Movement;
import cl.inacap.gastoia.model.MovementType;
import cl.inacap.gastoia.model.Source;
import cl.inacap.gastoia.model.User;
import cl.inacap.gastoia.ui.capture.CaptureActivity;
import cl.inacap.gastoia.ui.common.Session;
import cl.inacap.gastoia.util.Dates;
import cl.inacap.gastoia.util.Money;

/**
 * P5 · Corregir datos. Se abre cuando algún campo tiene confianza menor al 80 %,
 * cuando el usuario pide corregir en P4, o para ingresar un movimiento a mano.
 * Cada campo cambiado respecto de lo que leyó la IA cuenta como error de la IA en las métricas.
 */
public class CorrectActivity extends AppCompatActivity {
    /** Un campo editable de la pantalla. */
    private static class Field {
        View box;
        TextView label, confidence, note;
        TextInputLayout til;
        TextInputEditText et;

        String text() {
            return et.getText() == null ? "" : et.getText().toString().trim();
        }
    }

    private User user;
    private AiResult result;
    private String imagePath;
    private long startedAt;
    private boolean manual;
    private MovementType type = MovementType.GASTO;
    private String dateIso;

    private Field fMerchant, fDate, fAmount, fCategory;
    private MaterialButton btnSave;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        user = Session.require(this);
        if (user == null) return;
        setContentView(R.layout.activity_correct);

        Intent in = getIntent();
        result = (AiResult) in.getSerializableExtra(FlowExtras.RESULT);
        imagePath = in.getStringExtra(FlowExtras.IMAGE);
        startedAt = in.getLongExtra(FlowExtras.START, -1);
        manual = FlowExtras.MODE_MANUAL.equals(in.getStringExtra(FlowExtras.MODE)) || result == null;
        String t = in.getStringExtra(FlowExtras.TYPE);
        type = result != null ? result.type : (t != null ? MovementType.valueOf(t) : MovementType.GASTO);

        findViewById(R.id.btnBack).setOnClickListener(v -> finish());
        btnSave = findViewById(R.id.btnSave);
        btnSave.setOnClickListener(v -> save());
        findViewById(R.id.btnRetake).setOnClickListener(v -> retake());
        findViewById(R.id.btnManual).setOnClickListener(v -> switchToManual());

        LinearLayout fields = findViewById(R.id.fields);
        fMerchant = addField(fields, R.string.comercio);
        fDate = addField(fields, R.string.fecha);
        fAmount = addField(fields, R.string.monto_total);
        fCategory = addField(fields, R.string.categoria);

        fMerchant.et.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_WORDS);
        fAmount.et.setInputType(InputType.TYPE_CLASS_NUMBER);
        makePicker(fDate, this::pickDate);
        makePicker(fCategory, this::pickCategory);

        MaterialButtonToggleGroup toggle = findViewById(R.id.toggleType);
        toggle.check(type == MovementType.GASTO ? R.id.btnTypeGasto : R.id.btnTypeIngreso);
        toggle.addOnButtonCheckedListener((g, id, checked) -> {
            if (!checked) return;
            type = id == R.id.btnTypeIngreso ? MovementType.INGRESO : MovementType.GASTO;
            if (!Categories.forType(type).contains(fCategory.text())) {
                fCategory.et.setText(Categories.forType(type).get(0));
            }
        });

        if (manual) showManual(); else showCorrection();
        ReviewActivity.bindHeader(this, manual ? null : result, imagePath);
    }

    // ---------- Modos ----------

    private void showCorrection() {
        ((TextView) findViewById(R.id.tvTitle)).setText(R.string.corregir_datos);
        btnSave.setText(R.string.guardar_correccion);
        findViewById(R.id.toggleType).setVisibility(View.GONE);
        findViewById(R.id.alternatives).setVisibility(View.VISIBLE);

        fMerchant.et.setText(result.merchant);
        dateIso = result.date;
        fDate.et.setText(Dates.isoToDisplay(dateIso));
        fAmount.et.setText(result.amount > 0 ? Long.toString(result.amount) : "");
        fCategory.et.setText(result.category);

        List<String> low = new ArrayList<>();
        mark(fMerchant, result.confMerchant, "del comercio", low, null);
        mark(fDate, result.confDate, "de la fecha", low, null);
        String read = result.amountRaw.isEmpty() ? Money.format(result.amount) : result.amountRaw;
        mark(fAmount, result.confAmount, "del monto", low,
                "La IA leyó " + read + ". Compara con la boleta y corrige si hace falta.");
        mark(fCategory, result.confCategory, "de la categoría", low, null);

        if (low.isEmpty()) {
            setBanner(false, getString(R.string.aviso_correccion));
        } else {
            String fieldsText = joinSpanish(low);
            String msg = low.size() == 1
                    ? "La IA no está segura " + fieldsText + ". Revisa el campo marcado."
                    : "La IA no está segura " + fieldsText + ". Revisa los campos marcados.";
            setBanner(true, msg);
        }
    }

    private void showManual() {
        ((TextView) findViewById(R.id.tvTitle)).setText(R.string.ingreso_manual_titulo);
        btnSave.setText(R.string.guardar);
        findViewById(R.id.toggleType).setVisibility(View.VISIBLE);
        findViewById(R.id.alternatives).setVisibility(result == null ? View.GONE : View.VISIBLE);
        findViewById(R.id.btnManual).setVisibility(View.GONE);
        setBanner(false, getString(R.string.aviso_manual));

        for (Field f : new Field[]{fMerchant, fDate, fAmount, fCategory}) {
            f.box.setBackgroundResource(R.drawable.bg_campo);
            f.label.setTextColor(ContextCompat.getColor(this, R.color.texto_secundario));
            f.confidence.setVisibility(View.GONE);
            f.note.setVisibility(View.GONE);
        }
        fMerchant.et.setText("");
        fAmount.et.setText("");
        dateIso = Dates.todayIso();
        fDate.et.setText(Dates.isoToDisplay(dateIso));
        fCategory.et.setText(Categories.forType(type).get(0));
        fMerchant.et.requestFocus();
    }

    /** "Ingresar a mano" desde una lectura de la IA: se conserva la lectura para medir la precisión. */
    private void switchToManual() {
        manual = true;
        showManual();
    }

    private void retake() {
        Intent i = new Intent(this, CaptureActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        i.putExtra(FlowExtras.RETAKE, true);
        i.putExtra(CaptureActivity.EXTRA_TYPE, type.name());
        startActivity(i);
        finish();
    }

    // ---------- Guardar ----------

    private void save() {
        for (Field f : new Field[]{fMerchant, fDate, fAmount, fCategory}) f.til.setError(null);
        String merchant = fMerchant.text();
        long amount = Money.parse(fAmount.text());
        String category = fCategory.text();
        boolean ok = true;
        if (merchant.isEmpty()) {
            fMerchant.til.setError(getString(R.string.error_comercio));
            ok = false;
        }
        if (dateIso == null) {
            fDate.til.setError(getString(R.string.error_fecha));
            ok = false;
        }
        if (amount <= 0) {
            fAmount.til.setError(getString(R.string.error_monto));
            ok = false;
        }
        if (!ok) return;

        Movement m = new Movement();
        m.userId = user.id;
        m.type = type;
        m.merchant = merchant;
        m.category = Categories.normalize(category, type);
        m.amount = amount;
        m.date = dateIso;

        if (result != null) {
            int corrected = 0;
            if (!merchant.equalsIgnoreCase(result.merchant.trim())) corrected++;
            if (!dateIso.equals(result.date)) corrected++;
            if (amount != result.amount) corrected++;
            if (!m.category.equals(result.category)) corrected++;
            if (type != result.type) corrected = AiResult.FIELDS;
            m.aiFields = AiResult.FIELDS;
            m.correctedFields = corrected;
            m.confMerchant = result.confMerchant;
            m.confDate = result.confDate;
            m.confAmount = result.confAmount;
            m.confCategory = result.confCategory;
            m.source = manual ? Source.MANUAL : (corrected > 0 ? Source.CORREGIDO : Source.FOTO_IA);
        } else {
            m.source = Source.MANUAL;
        }
        btnSave.setEnabled(false);
        SaveFlow.save(this, m, startedAt, () -> btnSave.setEnabled(true));
    }

    // ---------- Construcción de campos ----------

    private Field addField(LinearLayout parent, int label) {
        View v = LayoutInflater.from(this).inflate(R.layout.item_field_edit, parent, false);
        Field f = new Field();
        f.box = v;
        f.label = v.findViewById(R.id.tvLabel);
        f.confidence = v.findViewById(R.id.tvConfidence);
        f.note = v.findViewById(R.id.tvNote);
        f.til = v.findViewById(R.id.til);
        f.et = v.findViewById(R.id.et);
        f.label.setText(label);
        parent.addView(v);
        return f;
    }

    private void makePicker(Field f, Runnable open) {
        f.et.setFocusable(false);
        f.et.setClickable(true);
        f.et.setCursorVisible(false);
        f.et.setOnClickListener(v -> open.run());
    }

    private void mark(Field f, int confidence, String name, List<String> low, String note) {
        boolean isLow = confidence < AiConfig.CONFIDENCE_THRESHOLD;
        f.confidence.setVisibility(View.VISIBLE);
        if (isLow) {
            low.add(name);
            f.box.setBackgroundResource(R.drawable.bg_alerta);
            int c = ContextCompat.getColor(this, R.color.alerta_texto);
            f.label.setTextColor(c);
            f.confidence.setTextColor(c);
            f.confidence.setText(String.format(Locale.US, "Confianza %d %%", confidence));
            f.note.setText(note != null ? note : "La IA no está segura de este dato. Compáralo con la boleta.");
            f.note.setVisibility(View.VISIBLE);
        } else {
            f.confidence.setTextColor(ContextCompat.getColor(this, R.color.acento));
            f.confidence.setText(String.format(Locale.US, "%d %%", confidence));
        }
    }

    private void setBanner(boolean warning, String text) {
        View banner = findViewById(R.id.banner);
        ImageView icon = findViewById(R.id.ivBanner);
        TextView tv = findViewById(R.id.tvBanner);
        banner.setBackgroundResource(warning ? R.drawable.bg_alerta : R.drawable.bg_aviso_ia);
        icon.setImageResource(warning ? R.drawable.ic_warn : R.drawable.ic_edit);
        tv.setTextColor(ContextCompat.getColor(this, warning ? R.color.alerta_texto : R.color.texto));
        tv.setText(text);
    }

    private void pickDate() {
        int[] p = Dates.ymd(dateIso);
        new DatePickerDialog(this, (view, y, m, d) -> {
            dateIso = Dates.iso(y, m + 1, d);
            fDate.et.setText(Dates.isoToDisplay(dateIso));
            fDate.til.setError(null);
        }, p[0], p[1] - 1, p[2]).show();
    }

    private void pickCategory() {
        List<String> options = Categories.forType(type);
        String[] items = options.toArray(new String[0]);
        int checked = Math.max(0, options.indexOf(fCategory.text()));
        new AlertDialog.Builder(this)
                .setTitle(R.string.categoria)
                .setSingleChoiceItems(items, checked, (d, which) -> {
                    fCategory.et.setText(items[which]);
                    d.dismiss();
                })
                .setNegativeButton(R.string.cancelar, null)
                .show();
    }

    private static String joinSpanish(List<String> parts) {
        if (parts.size() == 1) return parts.get(0);
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < parts.size(); i++) {
            if (i > 0) sb.append(i == parts.size() - 1 ? " y " : ", ");
            sb.append(parts.get(i));
        }
        return sb.toString();
    }
}
