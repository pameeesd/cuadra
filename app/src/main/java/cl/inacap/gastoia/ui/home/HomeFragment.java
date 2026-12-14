package cl.inacap.gastoia.ui.home;

import android.content.Intent;
import android.content.res.ColorStateList;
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

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import cl.inacap.gastoia.R;
import cl.inacap.gastoia.data.DataModule;
import cl.inacap.gastoia.model.Movement;
import cl.inacap.gastoia.model.MovementType;
import cl.inacap.gastoia.model.User;
import cl.inacap.gastoia.ui.MainActivity;
import cl.inacap.gastoia.ui.auth.LoginActivity;
import cl.inacap.gastoia.ui.capture.CaptureActivity;
import cl.inacap.gastoia.ui.common.DonutChartView;
import cl.inacap.gastoia.ui.common.MovementBinder;
import cl.inacap.gastoia.ui.common.Session;
import cl.inacap.gastoia.util.AppExecutors;
import cl.inacap.gastoia.util.CategoryColors;
import cl.inacap.gastoia.util.Dates;
import cl.inacap.gastoia.util.Money;

/** P2 · Inicio y saldo. */
public class HomeFragment extends Fragment {
    private static final int MAX_SLICES = 4;

    private TextView tvBalance, tvSpent, tvEmpty;
    private LinearLayout listRecent, legend;
    private DonutChartView donut;

    /** Resultado de la carga en segundo plano. */
    private static class HomeData {
        long balance;
        List<Movement> movements;
    }

    @Nullable
    @Override
    public View onCreateView(@NonNull LayoutInflater inflater, @Nullable ViewGroup container,
                             @Nullable Bundle savedInstanceState) {
        View v = inflater.inflate(R.layout.fragment_home, container, false);
        tvBalance = v.findViewById(R.id.tvBalance);
        tvSpent = v.findViewById(R.id.tvSpent);
        tvEmpty = v.findViewById(R.id.tvEmpty);
        listRecent = v.findViewById(R.id.listRecent);
        legend = v.findViewById(R.id.legend);
        donut = v.findViewById(R.id.donut);

        v.findViewById(R.id.btnGasto).setOnClickListener(x -> openCapture(MovementType.GASTO));
        v.findViewById(R.id.btnAbono).setOnClickListener(x -> openCapture(MovementType.INGRESO));
        v.findViewById(R.id.tvVerTodo).setOnClickListener(x -> {
            if (getActivity() instanceof MainActivity) ((MainActivity) getActivity()).goToHistory();
        });
        v.findViewById(R.id.btnLogout).setOnClickListener(x -> logout());
        return v;
    }

    @Override
    public void onResume() {
        super.onResume();
        load();
    }

    private void openCapture(MovementType type) {
        Intent i = new Intent(requireContext(), CaptureActivity.class);
        i.putExtra(CaptureActivity.EXTRA_TYPE, type.name());
        startActivity(i);
    }

    private void logout() {
        AppExecutors.run(() -> {
            DataModule.auth().logout();
            return true;
        }, new AppExecutors.Callback<Boolean>() {
            @Override
            public void onSuccess(Boolean r) {
                Session.set(null);
                if (!isAdded()) return;
                Intent i = new Intent(requireContext(), LoginActivity.class);
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
                startActivity(i);
            }

            @Override
            public void onError(Exception e) {
            }
        });
    }

    private void load() {
        User user = Session.get();
        if (user == null) return;
        AppExecutors.run(() -> {
            HomeData d = new HomeData();
            d.balance = DataModule.movements().balance(user.id);
            d.movements = DataModule.movements().list(user.id);
            return d;
        }, new AppExecutors.Callback<HomeData>() {
            @Override
            public void onSuccess(HomeData d) {
                if (isAdded()) render(d);
            }

            @Override
            public void onError(Exception e) {
                if (isAdded()) tvEmpty.setText(e.getMessage());
            }
        });
    }

    private void render(HomeData d) {
        tvBalance.setText(Money.format(d.balance));

        // Últimos 3 movimientos
        listRecent.removeAllViews();
        LayoutInflater inf = LayoutInflater.from(requireContext());
        for (int i = 0; i < Math.min(3, d.movements.size()); i++) {
            View row = inf.inflate(R.layout.item_movement, listRecent, false);
            MovementBinder.bind(row, d.movements.get(i));
            listRecent.addView(row);
        }
        tvEmpty.setVisibility(d.movements.isEmpty() ? View.VISIBLE : View.GONE);

        // Gastos del mes por categoría
        String month = Dates.currentMonthPrefix();
        Map<String, Long> byCat = new LinkedHashMap<>();
        long total = 0;
        for (Movement m : d.movements) {
            if (m.type != MovementType.GASTO || !m.date.startsWith(month)) continue;
            Long prev = byCat.get(m.category);
            byCat.put(m.category, (prev == null ? 0 : prev) + m.amount);
            total += m.amount;
        }
        List<Map.Entry<String, Long>> entries = new ArrayList<>(byCat.entrySet());
        Collections.sort(entries, (a, b) -> Long.compare(b.getValue(), a.getValue()));
        // Si hay muchas categorías, las menores se agrupan en "Otras".
        if (entries.size() > MAX_SLICES) {
            long rest = 0;
            for (int i = MAX_SLICES - 1; i < entries.size(); i++) rest += entries.get(i).getValue();
            entries = new ArrayList<>(entries.subList(0, MAX_SLICES - 1));
            entries.add(new java.util.AbstractMap.SimpleEntry<>("Otras", rest));
        }

        tvSpent.setText(Money.format(total));
        legend.removeAllViews();
        List<DonutChartView.Slice> slices = new ArrayList<>();
        for (int i = 0; i < entries.size(); i++) {
            int color = ContextCompat.getColor(requireContext(), CategoryColors.colorRes(entries.get(i).getKey()));
            long value = entries.get(i).getValue();
            slices.add(new DonutChartView.Slice(value, color));
            View item = inf.inflate(R.layout.item_legend, legend, false);
            item.findViewById(R.id.dot).setBackgroundTintList(ColorStateList.valueOf(color));
            ((TextView) item.findViewById(R.id.tvCat)).setText(entries.get(i).getKey());
            long pct = total > 0 ? Math.round(value * 100.0 / total) : 0;
            ((TextView) item.findViewById(R.id.tvCatValue)).setText(Money.format(value) + " · " + pct + " %");
            legend.addView(item);
        }
        if (entries.isEmpty()) {
            TextView t = new TextView(requireContext());
            t.setText(R.string.sin_gastos_mes);
            t.setTextColor(ContextCompat.getColor(requireContext(), R.color.texto_secundario));
            legend.addView(t);
        }
        donut.setSlices(slices);
    }
}
