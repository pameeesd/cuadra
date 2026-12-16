import { useMemo, useState } from 'react';
import { Alert, FlatList, StyleSheet, ToastAndroid, View, Platform } from 'react-native';
import { movements as repo } from '../../data';
import { useMovementData } from '../../hooks';
import type { Movement } from '../../model/types';
import { colors } from '../../theme';
import { monthTitle } from '../../util/dates';
import { formatMoney } from '../../util/money';
import { AppText, Chip, HeroCard, MovementRow, Screen, Title } from '../../ui/components';

type Filter = 'ALL' | 'GASTO' | 'INGRESO';
type Item = { kind: 'month'; key: string; title: string } | { kind: 'movement'; key: string; m: Movement };

/** P6 · Historial: saldo, filtros y todos los movimientos. La persona puede eliminar sus registros. */
export default function History() {
  const { data, error, reload } = useMovementData();
  const [filter, setFilter] = useState<Filter>('ALL');

  const items = useMemo<Item[]>(() => {
    const out: Item[] = [];
    let last = '';
    for (const m of data?.list ?? []) {
      if (filter !== 'ALL' && m.type !== filter) continue;
      const month = monthTitle(m.date);
      if (month !== last) {
        out.push({ kind: 'month', key: `h-${month}`, title: month });
        last = month;
      }
      out.push({ kind: 'movement', key: m.id, m });
    }
    return out;
  }, [data, filter]);

  function confirmDelete(m: Movement) {
    Alert.alert('Eliminar movimiento', `¿Eliminar “${m.merchant}”? El saldo se recalcula y no se puede deshacer.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await repo.delete(m.userId, m.id);
            await reload();
          } catch (e) {
            const msg = e instanceof Error ? e.message : 'No se pudo eliminar';
            if (Platform.OS === 'android') ToastAndroid.show(msg, ToastAndroid.LONG);
          }
        },
      },
    ]);
  }

  return (
    <Screen>
      <FlatList
        data={items}
        keyExtractor={(i) => i.key}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={{ gap: 12, marginBottom: 4 }}>
            <Title>Historial</Title>
            <HeroCard label="Saldo disponible" value={formatMoney(data?.balance ?? 0)} valueSize={32} />
            <View style={styles.filters}>
              <Chip label="Todos" selected={filter === 'ALL'} onPress={() => setFilter('ALL')} />
              <Chip label="Gastos" selected={filter === 'GASTO'} onPress={() => setFilter('GASTO')} />
              <Chip label="Ingresos" selected={filter === 'INGRESO'} onPress={() => setFilter('INGRESO')} />
            </View>
            {error ? <AppText color={colors.alertaTexto}>{error}</AppText> : null}
          </View>
        }
        renderItem={({ item }) =>
          item.kind === 'month' ? (
            <AppText size={13} weight="bold" color={colors.textoSecundario} style={{ marginTop: 6 }}>
              {item.title}
            </AppText>
          ) : (
            <MovementRow m={item.m} onLongPress={() => confirmDelete(item.m)} />
          )
        }
        ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        ListEmptyComponent={
          data ? <AppText color={colors.textoSecundario}>No hay movimientos para este filtro.</AppText> : undefined
        }
        ListFooterComponent={
          items.length > 0 ? (
            <AppText size={12} color={colors.textoSecundario} style={{ marginTop: 14, textAlign: 'center' }}>
              Mantén presionado un movimiento para eliminarlo.
            </AppText>
          ) : undefined
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 24 },
  filters: { flexDirection: 'row', gap: 8 },
});
