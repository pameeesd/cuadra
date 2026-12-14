package cl.inacap.gastoia.ui.history;

import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.TextView;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AlertDialog;
import androidx.fragment.app.Fragment;
import androidx.recyclerview.widget.LinearLayoutManager;
import androidx.recyclerview.widget.RecyclerView;

import com.google.android.material.chip.ChipGroup;

import java.util.ArrayList;
import java.util.List;

import cl.inacap.gastoia.R;
import cl.inacap.gastoia.data.DataModule;
import cl.inacap.gastoia.model.Movement;
import cl.inacap.gastoia.model.MovementType;
import cl.inacap.gastoia.model.User;
import cl.inacap.gastoia.ui.common.Session;
import cl.inacap.gastoia.util.AppExecutors;
import cl.inacap.gastoia.util.Money;

/** P6 · Historial: saldo, filtros y todos los movimientos. El usuario puede eliminar sus registros. */
public class HistoryFragment extends Fragment {
    private TextView tvBalance, tvEmpty;
    private ChipGroup filters;
    private HistoryAdapter adapter;
    private List<Movement> all = new ArrayList<>();

    @Nullable
    @Override
    public View onCreateView(@NonNull LayoutInflater inflater, @Nullable ViewGroup container,
                             @Nullable Bundle savedInstanceState) {
        View v = inflater.inflate(R.layout.fragment_history, container, false);
        tvBalance = v.findViewById(R.id.tvBalance);
        tvEmpty = v.findViewById(R.id.tvEmpty);
        TextView note = v.findViewById(R.id.tvBalanceNote);
        note.setVisibility(View.GONE);
        tvBalance.setTextSize(28);

        filters = v.findViewById(R.id.filters);
        filters.setOnCheckedStateChangeListener((group, ids) -> applyFilter());

        RecyclerView rv = v.findViewById(R.id.recycler);
        rv.setLayoutManager(new LinearLayoutManager(requireContext()));
        adapter = new HistoryAdapter(this::confirmDelete);
        rv.setAdapter(adapter);
        return v;
    }

    @Override
    public void onResume() {
        super.onResume();
        load();
    }

    private void load() {
        User user = Session.get();
        if (user == null) return;
        AppExecutors.run(() -> {
            Object[] r = new Object[2];
            r[0] = DataModule.movements().balance(user.id);
            r[1] = DataModule.movements().list(user.id);
            return r;
        }, new AppExecutors.Callback<Object[]>() {
            @SuppressWarnings("unchecked")
            @Override
            public void onSuccess(Object[] r) {
                if (!isAdded()) return;
                tvBalance.setText(Money.format((Long) r[0]));
                all = (List<Movement>) r[1];
                applyFilter();
            }

            @Override
            public void onError(Exception e) {
                if (isAdded()) Toast.makeText(requireContext(), e.getMessage(), Toast.LENGTH_LONG).show();
            }
        });
    }

    private void applyFilter() {
        int checked = filters.getCheckedChipId();
        List<Movement> shown = new ArrayList<>();
        for (Movement m : all) {
            if (checked == R.id.chipGastos && m.type != MovementType.GASTO) continue;
            if (checked == R.id.chipIngresos && m.type != MovementType.INGRESO) continue;
            shown.add(m);
        }
        adapter.submit(shown);
        tvEmpty.setVisibility(shown.isEmpty() ? View.VISIBLE : View.GONE);
    }

    private void confirmDelete(Movement m) {
        new AlertDialog.Builder(requireContext())
                .setTitle(R.string.eliminar_titulo)
                .setMessage(getString(R.string.eliminar_texto, m.merchant))
                .setPositiveButton(R.string.eliminar, (d, w) -> AppExecutors.run(() -> {
                    DataModule.movements().delete(m.userId, m.id);
                    return true;
                }, new AppExecutors.Callback<Boolean>() {
                    @Override
                    public void onSuccess(Boolean ok) {
                        if (isAdded()) load();
                    }

                    @Override
                    public void onError(Exception e) {
                        if (isAdded()) Toast.makeText(requireContext(), e.getMessage(), Toast.LENGTH_LONG).show();
                    }
                }))
                .setNegativeButton(R.string.cancelar, null)
                .show();
    }
}
