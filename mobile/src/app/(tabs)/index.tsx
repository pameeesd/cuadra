import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, ToastAndroid, View } from 'react-native';
import { auth } from '../../data';
import { useMovementData } from '../../hooks';
import type { MovementType } from '../../model/types';
import { resetFlow, takeSavedNotice, useSession } from '../../state';
import { categoryColor, colors } from '../../theme';
import { currentMonthPrefix } from '../../util/dates';
import { formatMoney } from '../../util/money';
import { AppText, Card, ConfirmDialog, DonutChart, HeroCard, MovementRow, Screen } from '../../ui/components';

const MAX_SLICES = 4;

/** P2 · Inicio y saldo. */
export default function Home() {
  const router = useRouter();
  const { setUser } = useSession();
  const { data, error } = useMovementData();

  useFocusEffect(
    useCallback(() => {
      if (takeSavedNotice() && Platform.OS === 'android') {
        ToastAndroid.show('Movimiento guardado. Saldo actualizado.', ToastAndroid.SHORT);
      }
    }, []),
  );

  const { entries, total } = useMemo(() => {
    const month = currentMonthPrefix();
    const byCat = new Map<string, number>();
    let sum = 0;
    for (const m of data?.list ?? []) {
      if (m.type !== 'GASTO' || !m.date.startsWith(month)) continue;
      byCat.set(m.category, (byCat.get(m.category) ?? 0) + m.amount);
      sum += m.amount;
    }
    let list = [...byCat.entries()].sort((a, b) => b[1] - a[1]);
    // Si hay muchas categorías, las menores se agrupan en "Otras".
    if (list.length > MAX_SLICES) {
      const rest = list.slice(MAX_SLICES - 1).reduce((s, [, v]) => s + v, 0);
      list = [...list.slice(0, MAX_SLICES - 1), ['Otras', rest]];
    }
    return { entries: list, total: sum };
  }, [data]);

  function capture(type: MovementType) {
    resetFlow(type);
    router.push('/capture');
  }

  const [askLogout, setAskLogout] = useState(false);

  async function logout() {
    setAskLogout(false);
    await auth.logout();
    setUser(null);
    router.replace('/login');
  }

  const recent = (data?.list ?? []).slice(0, 3);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <AppText size={26} weight="extraBold" style={{ letterSpacing: -0.5 }}>
            CUADRA
          </AppText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar sesión"
            hitSlop={10}
            onPress={() => setAskLogout(true)}
            style={styles.logout}
          >
            <Ionicons name="log-out-outline" size={24} color={colors.textoSecundario} />
          </Pressable>
        </View>

        <HeroCard label="Saldo disponible" value={formatMoney(data?.balance ?? 0)} note="Se actualiza al confirmar cada movimiento" />

        <View style={styles.actions}>
          <ActionTile icon="camera-outline" small="Registrar" big="Gasto" bg={colors.acentoTenue} fg={colors.acento} onPress={() => capture('GASTO')} />
          <ActionTile icon="arrow-down" small="Registrar" big="Abono" bg={colors.lavanda} fg={colors.morado} onPress={() => capture('INGRESO')} />
        </View>

        <View style={styles.sectionTitle}>
          <AppText size={18} weight="extraBold">
            Últimos movimientos
          </AppText>
          <Pressable accessibilityRole="button" onPress={() => router.navigate('/history')} hitSlop={8}>
            <AppText size={14} weight="bold" color={colors.acento}>
              Ver todo
            </AppText>
          </Pressable>
        </View>
        <View style={{ gap: 8 }}>
          {recent.map((m) => (
            <MovementRow key={m.id} m={m} />
          ))}
          {error ? (
            <AppText color={colors.alertaTexto}>{error}</AppText>
          ) : data && data.list.length === 0 ? (
            <AppText color={colors.textoSecundario}>Aún no tienes movimientos. Registra tu primer gasto o abono.</AppText>
          ) : null}
        </View>

        <Card radius={22} style={styles.donutCard}>
          <DonutChart slices={entries.map(([name, value]) => ({ value, color: categoryColor(name) }))}>
            <AppText size={15} weight="extraBold">
              {formatMoney(total)}
            </AppText>
            <AppText size={13} color={colors.textoSecundario}>
              gastado
            </AppText>
          </DonutChart>
          <View style={{ flex: 1, gap: 8 }}>
            <AppText size={15} weight="extraBold">
              Gastos por categoría
            </AppText>
            {entries.length === 0 ? (
              <AppText color={colors.textoSecundario}>Sin gastos este mes</AppText>
            ) : (
              entries.map(([name, value]) => (
                <View key={name} style={styles.legend}>
                  <View style={[styles.dot, { backgroundColor: categoryColor(name) }]} />
                  <View>
                    <AppText size={13}>{name}</AppText>
                    <AppText size={13} weight="bold" color={colors.textoSecundario}>
                      {formatMoney(value)} · {total > 0 ? Math.round((value * 100) / total) : 0} %
                    </AppText>
                  </View>
                </View>
              ))
            )}
          </View>
        </Card>
      </ScrollView>
      <ConfirmDialog
        visible={askLogout}
        icon="log-out-outline"
        title="Cerrar sesión"
        message="¿Quieres salir de tu cuenta? Tus registros quedan guardados."
        confirmLabel="Salir"
        onConfirm={logout}
        onCancel={() => setAskLogout(false)}
      />
    </Screen>
  );
}

function ActionTile({ icon, small, big, bg, fg, onPress }: { icon: 'camera-outline' | 'arrow-down'; small: string; big: string; bg: string; fg: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${small} ${big}`} onPress={onPress} style={({ pressed }) => [styles.tile, { backgroundColor: bg }, pressed && { opacity: 0.85 }]}>
      <Ionicons name={icon} size={24} color={fg} />
      <View>
        <AppText size={13}>{small}</AppText>
        <AppText size={17} weight="extraBold">
          {big}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 14, paddingBottom: 24 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  logout: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: 12 },
  tile: { flex: 1, minHeight: 96, borderRadius: 20, padding: 14, gap: 6, justifyContent: 'space-between' },
  sectionTitle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 },
  donutCard: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 14 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
