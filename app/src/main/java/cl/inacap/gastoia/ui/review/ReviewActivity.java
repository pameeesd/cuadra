package cl.inacap.gastoia.ui.review;

import android.content.Intent;
import android.graphics.Bitmap;
import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import androidx.appcompat.app.AppCompatActivity;

import cl.inacap.gastoia.R;
import cl.inacap.gastoia.data.DataModule;
import cl.inacap.gastoia.model.AiResult;
import cl.inacap.gastoia.model.Movement;
import cl.inacap.gastoia.model.MovementType;
import cl.inacap.gastoia.model.Source;
import cl.inacap.gastoia.model.User;
import cl.inacap.gastoia.ui.common.Session;
import cl.inacap.gastoia.util.AppExecutors;
import cl.inacap.gastoia.util.Dates;
import cl.inacap.gastoia.util.ImageUtils;
import cl.inacap.gastoia.util.Money;

/** P4 · Resultado de la IA: todos los campos tienen confianza ≥ 80 %; el usuario confirma o corrige. */
public class ReviewActivity extends AppCompatActivity {
    private AiResult result;
    private User user;
    private long startedAt;
    private String imagePath;
    private View btnConfirm;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        user = Session.require(this);
        if (user == null) return;
        setContentView(R.layout.activity_review);
        result = (AiResult) getIntent().getSerializableExtra(FlowExtras.RESULT);
        if (result == null) {
            finish();
            return;
        }
        imagePath = getIntent().getStringExtra(FlowExtras.IMAGE);
        startedAt = getIntent().getLongExtra(FlowExtras.START, -1);

        ((TextView) findViewById(R.id.tvTitle)).setText(R.string.revisar_titulo);
        findViewById(R.id.btnBack).setOnClickListener(v -> finish());
        bindHeader(this, result, imagePath);

        LinearLayout fields = findViewById(R.id.fields);
        addField(fields, R.string.comercio, result.merchant, result.confMerchant);
        addField(fields, R.string.fecha, Dates.isoToDisplay(result.date), result.confDate);
        addField(fields, R.string.monto_total, Money.format(result.amount), result.confAmount);
        addField(fields, R.string.categoria_sugerida, result.category, result.confCategory);

        boolean gasto = result.type == MovementType.GASTO;
        ((TextView) findViewById(R.id.tvThisLabel)).setText(gasto ? R.string.este_gasto : R.string.este_ingreso);
        long signed = gasto ? -result.amount : result.amount;
        ((TextView) findViewById(R.id.tvThis)).setText(Money.signed(signed));
        AppExecutors.run(() -> DataModule.movements().balance(user.id), new AppExecutors.Callback<Long>() {
            @Override
            public void onSuccess(Long balance) {
                ((TextView) findViewById(R.id.tvCurrent)).setText(Money.format(balance));
                ((TextView) findViewById(R.id.tvAfter)).setText(Money.format(balance + signed));
            }

            @Override
            public void onError(Exception e) {
                Toast.makeText(ReviewActivity.this, e.getMessage(), Toast.LENGTH_LONG).show();
            }
        });

        btnConfirm = findViewById(R.id.btnConfirm);
        btnConfirm.setOnClickListener(v -> confirm());
        findViewById(R.id.btnCorrect).setOnClickListener(v -> {
            Intent i = new Intent(this, CorrectActivity.class);
            i.putExtras(getIntent());
            i.putExtra(FlowExtras.MODE, FlowExtras.MODE_CORRECT);
            startActivity(i);
            finish();
        });
    }

    private void confirm() {
        btnConfirm.setEnabled(false);
        Movement m = new Movement();
        m.userId = user.id;
        m.type = result.type;
        m.merchant = result.merchant;
        m.category = result.category;
        m.amount = result.amount;
        m.date = result.date;
        m.source = Source.FOTO_IA;
        m.aiFields = AiResult.FIELDS;
        m.correctedFields = 0;
        m.confMerchant = result.confMerchant;
        m.confDate = result.confDate;
        m.confAmount = result.confAmount;
        m.confCategory = result.confCategory;
        SaveFlow.save(this, m, startedAt, () -> btnConfirm.setEnabled(true));
    }

    private void addField(LinearLayout parent, int label, String value, int confidence) {
        View row = LayoutInflater.from(this).inflate(R.layout.item_field_confidence, parent, false);
        ((TextView) row.findViewById(R.id.tvLabel)).setText(label);
        ((TextView) row.findViewById(R.id.tvValue)).setText(value);
        ((TextView) row.findViewById(R.id.tvConfidence)).setText(confidence + " %");
        parent.addView(row);
    }

    /** Miniatura de la boleta y datos principales (compartido con Corregir datos). */
    static void bindHeader(AppCompatActivity a, AiResult r, String imagePath) {
        TextView type = a.findViewById(R.id.tvHeaderType);
        TextView merchant = a.findViewById(R.id.tvHeaderMerchant);
        TextView date = a.findViewById(R.id.tvHeaderDate);
        TextView engine = a.findViewById(R.id.tvEngine);
        ImageView thumb = a.findViewById(R.id.ivThumb);
        boolean gasto = r == null || r.type == MovementType.GASTO;
        type.setText(gasto ? R.string.gasto : R.string.ingreso);
        if (r != null) {
            merchant.setText(r.merchant.isEmpty() ? "—" : r.merchant);
            date.setText("Boleta del " + Dates.longLabel(r.date));
            engine.setText(a.getString(R.string.motor_ia, r.engine));
        } else {
            merchant.setText(R.string.ingreso_manual_titulo);
            date.setText("");
            engine.setVisibility(View.GONE);
        }
        if (imagePath != null) {
            Bitmap b = ImageUtils.thumbnail(imagePath, 300);
            if (b != null) {
                thumb.setPadding(0, 0, 0, 0);
                thumb.setImageBitmap(b);
            }
        }
    }
}
