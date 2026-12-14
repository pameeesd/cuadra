package cl.inacap.gastoia.ui.stats;

import android.content.res.ColorStateList;
import android.graphics.Typeface;
import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.Fragment;

import java.util.Calendar;
import java.util.List;

import cl.inacap.gastoia.R;
import cl.inacap.gastoia.data.DataModule;
import cl.inacap.gastoia.model.Movement;
import cl.inacap.gastoia.model.User;
import cl.inacap.gastoia.ui.common.Session;
import cl.inacap.gastoia.util.AppExecutors;
import cl.inacap.gastoia.util.CategoryColors;
import cl.inacap.gastoia.util.Money;

/** P7 · Estadísticas: resume los gastos por periodo (semana, mes o año) y por categoría. */
public class StatsFragment extends Fragment {
    private static final String KEY_PERIOD = "periodo";
    /** Alto de la barra más alta del gráfico, en dp (Figma: 80). */
    private static final int MAX_BAR_DP = 80;
    private static final int MIN_BAR_DP = 2;

    private StatsCalculator.Period period = StatsCalculator.Period.MONTH;
    private List<Movement> movements;

    private TextView filtroSemana, filtroMes, filtroAno;
    private TextView tvTotalLabel, tvTotal, tvTotalDetail, tvChartTitle, tvChartRange, tvNoData;
    private TextView tvKey1Label, tvKey1Value, tvKey1Detail, tvKey2Label, tvKey2Value, tvKey2Detail;
    private LinearLayout bars, categories;

    @Nullable
    @Override
    public View onCreateView(@NonNull LayoutInflater inflater, @Nullable ViewGroup container,
                             @Nullable Bundle savedInstanceState) {
        View v = inflater.inflate(R.layout.fragment_stats, container, false);
        filtroSemana = v.findViewById(R.id.filtroSemana);
        filtroMes = v.findViewById(R.id.filtroMes);
        filtroAno = v.findViewById(R.id.filtroAno);
        tvTotalLabel = v.findViewById(R.id.tvTotalLabel);
        tvTotal = v.findViewById(R.id.tvTotal);
        tvTotalDetail = v.findViewById(R.id.tvTotalDetail);
        tvChartTitle = v.findViewById(R.id.tvChartTitle);
        tvChartRange = v.findViewById(R.id.tvChartRange);
        tvNoData = v.findViewById(R.id.tvNoData);
        tvKey1Label = v.findViewById(R.id.tvKey1Label);
        tvKey1Value = v.findViewById(R.id.tvKey1Value);
        tvKey1Detail = v.findViewById(R.id.tvKey1Detail);
        tvKey2Label = v.findViewById(R.id.tvKey2Label);
        tvKey2Value = v.findViewById(R.id.tvKey2Value);
        tvKey2Detail = v.findViewById(R.id.tvKey2Detail);
        bars = v.findViewById(R.id.bars);
        categories = v.findViewById(R.id.categories);

        if (savedInstanceState != null) {
            period = StatsCalculator.Period.valueOf(
                    savedInstanceState.getString(KEY_PERIOD, StatsCalculator.Period.MONTH.name()));
        }
        filtroSemana.setOnClickListener(x -> selectPeriod(StatsCalculator.Period.WEEK));
        filtroMes.setOnClickListener(x -> selectPeriod(StatsCalculator.Period.MONTH));
        filtroAno.setOnClickListener(x -> selectPeriod(StatsCalculator.Period.YEAR));
        updateFilters();
        return v;
    }

    @Override
    public void onSaveInstanceState(@NonNull Bundle outState) {
        super.onSaveInstanceState(outState);
        outState.putString(KEY_PERIOD, period.name());
    }

    @Override
    public void onResume() {
        super.onResume();
        load();
    }

    private void selectPeriod(StatsCalculator.Period p) {
        period = p;
        updateFilters();
        if (movements != null) render(StatsCalculator.compute(movements, period, Calendar.getInstance()));
    }

    private void updateFilters() {
        filtroSemana.setSelected(period == StatsCalculator.Period.WEEK);
        filtroMes.setSelected(period == StatsCalculator.Period.MONTH);
        filtroAno.setSelected(period == StatsCalculator.Period.YEAR);
    }

    private void load() {
        User user = Session.get();
        if (user == null) return;
        AppExecutors.run(() -> DataModule.movements().list(user.id), new AppExecutors.Callback<List<Movement>>() {
            @Override
            public void onSuccess(List<Movement> list) {
                if (!isAdded()) return;
                movements = list;
                render(StatsCalculator.compute(list, period, Calendar.getInstance()));
            }

            @Override
            public void onError(Exception e) {
                if (isAdded()) tvTotalDetail.setText(e.getMessage());
            }
        });
    }

    private void render(StatsCalculator.Result r) {
        tvTotalLabel.setText(r.totalLabel);
        tvTotal.setText(Money.format(r.total));
        tvTotalDetail.setText(r.totalDetail);
        tvChartTitle.setText(r.chartTitle);
        tvChartRange.setText(r.chartRange);
        renderBars(r.bars);
        renderCategories(r.categories);
        tvKey1Label.setText(r.key1Label);
        tvKey1Value.setText(r.key1Value);
        tvKey1Detail.setText(r.key1Detail);
        tvKey2Label.setText(r.key2Label);
        tvKey2Value.setText(r.key2Value);
        tvKey2Detail.setText(r.key2Detail);
    }

    /** Barras lavanda; la del periodo actual en verde y con su etiqueta en negrita. */
    private void renderBars(List<StatsCalculator.Bar> data) {
        bars.removeAllViews();
        float density = getResources().getDisplayMetrics().density;
        long max = 0;
        for (StatsCalculator.Bar b : data) max = Math.max(max, b.value);
        boolean dense = data.size() > 7;
        int gapPx = Math.round((dense ? 3 : 5) * density);
        LayoutInflater inf = LayoutInflater.from(requireContext());
        int green = ContextCompat.getColor(requireContext(), R.color.acento);
        int lavender = ContextCompat.getColor(requireContext(), R.color.borde_fuerte);
        for (int i = 0; i < data.size(); i++) {
            StatsCalculator.Bar b = data.get(i);
            View col = inf.inflate(R.layout.item_stat_bar, bars, false);
            LinearLayout.LayoutParams lp = (LinearLayout.LayoutParams) col.getLayoutParams();
            // Separación entre barras (Figma: 10dp semana/mes, 6dp año), sin margen en los extremos.
            lp.leftMargin = i == 0 ? 0 : gapPx;
            lp.rightMargin = i == data.size() - 1 ? 0 : gapPx;
            col.setLayoutParams(lp);

            View bar = col.findViewById(R.id.bar);
            int heightDp = max > 0 ? Math.max(MIN_BAR_DP, Math.round(MAX_BAR_DP * b.value / (float) max)) : MIN_BAR_DP;
            ViewGroup.LayoutParams bp = bar.getLayoutParams();
            bp.height = Math.round(heightDp * density);
            bar.setLayoutParams(bp);
            bar.setBackgroundTintList(ColorStateList.valueOf(b.current ? green : lavender));
            bar.setContentDescription(b.label + ": " + Money.format(b.value));

            TextView label = col.findViewById(R.id.tvBarLabel);
            label.setText(b.label);
            label.setTextSize(dense ? 11 : 12);
            if (b.current) {
                label.setTextColor(green);
                label.setTypeface(Typeface.DEFAULT_BOLD);
            }
            bars.addView(col);
        }
    }

    private void renderCategories(List<StatsCalculator.CategoryShare> data) {
        categories.removeAllViews();
        tvNoData.setVisibility(data.isEmpty() ? View.VISIBLE : View.GONE);
        LayoutInflater inf = LayoutInflater.from(requireContext());
        for (StatsCalculator.CategoryShare c : data) {
            View row = inf.inflate(R.layout.item_category_row, categories, false);
            int color = ContextCompat.getColor(requireContext(), CategoryColors.colorRes(c.name));
            row.findViewById(R.id.dot).setBackgroundTintList(ColorStateList.valueOf(color));
            ((TextView) row.findViewById(R.id.tvCatName)).setText(c.name);
            ((TextView) row.findViewById(R.id.tvCatValue)).setText(Money.format(c.amount) + " · " + c.percent + " %");
            View fill = row.findViewById(R.id.fill);
            fill.setBackgroundTintList(ColorStateList.valueOf(color));
            LinearLayout.LayoutParams lp = (LinearLayout.LayoutParams) fill.getLayoutParams();
            lp.weight = c.amount > 0 ? Math.max(1, c.percent) : 0;
            fill.setLayoutParams(lp);
            categories.addView(row);
        }
    }
}
