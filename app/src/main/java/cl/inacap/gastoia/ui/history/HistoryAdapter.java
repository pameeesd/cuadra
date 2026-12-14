package cl.inacap.gastoia.ui.history;

import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.recyclerview.widget.RecyclerView;

import java.util.ArrayList;
import java.util.List;

import cl.inacap.gastoia.R;
import cl.inacap.gastoia.model.Movement;
import cl.inacap.gastoia.ui.common.MovementBinder;
import cl.inacap.gastoia.util.Dates;

/** Lista del historial agrupada por mes ("Noviembre 2026"). */
class HistoryAdapter extends RecyclerView.Adapter<RecyclerView.ViewHolder> {
    interface OnLongPress {
        void onLongPress(Movement m);
    }

    private static final int HEADER = 0;
    private static final int ITEM = 1;

    private final List<Object> rows = new ArrayList<>();
    private final OnLongPress listener;

    HistoryAdapter(OnLongPress listener) {
        this.listener = listener;
    }

    void submit(List<Movement> movements) {
        rows.clear();
        String lastMonth = null;
        for (Movement m : movements) {
            String month = m.date.length() >= 7 ? m.date.substring(0, 7) : "";
            if (!month.equals(lastMonth)) {
                rows.add(Dates.monthTitle(m.date));
                lastMonth = month;
            }
            rows.add(m);
        }
        notifyDataSetChanged();
    }

    @Override
    public int getItemViewType(int position) {
        return rows.get(position) instanceof String ? HEADER : ITEM;
    }

    @Override
    public int getItemCount() {
        return rows.size();
    }

    @NonNull
    @Override
    public RecyclerView.ViewHolder onCreateViewHolder(@NonNull ViewGroup parent, int viewType) {
        LayoutInflater inf = LayoutInflater.from(parent.getContext());
        int layout = viewType == HEADER ? R.layout.item_month_header : R.layout.item_movement;
        return new RecyclerView.ViewHolder(inf.inflate(layout, parent, false)) {
        };
    }

    @Override
    public void onBindViewHolder(@NonNull RecyclerView.ViewHolder holder, int position) {
        Object row = rows.get(position);
        View v = holder.itemView;
        if (row instanceof String) {
            ((TextView) v).setText((String) row);
        } else {
            Movement m = (Movement) row;
            MovementBinder.bind(v, m);
            v.setOnLongClickListener(x -> {
                listener.onLongPress(m);
                return true;
            });
        }
    }
}
