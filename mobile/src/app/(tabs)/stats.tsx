import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useMovementData } from '../../hooks';
import { computeStats, type Period } from '../../stats/statsCalculator';
import { colors } from '../../theme';
import { formatMoney } from '../../util/money';
import { AppText, Card, CategoryRow, Chip, HeroCard, Screen, StatBar, Title } from '../../ui/components';

/** Alto de la barra más alta del gráfico (Figma: 80) y mínimo visible. */
const MAX_BAR = 80;
const MIN_BAR = 2;

/** P7 · Estadísticas: resume los gastos por periodo (semana, mes o año) y por categoría. */
export default function Stats() {
  const { data, error } = useMovementData();
  const [period, setPeriod] = useState<Period>('MONTH');

  const r = useMemo(() => computeStats(data?.list ?? [], period, new Date()), [data, period]);
  const max = Math.max(0, ...r.bars.map((b) => b.value));
  const dense = r.bars.length > 7;

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Title>Estadísticas</Title>

        <View style={styles.chips}>
          <Chip label="Semana" selected={period === 'WEEK'} onPress={() => setPeriod('WEEK')} />
          <Chip label="Mes" selected={period === 'MONTH'} onPress={() => setPeriod('MONTH')} />
          <Chip label="Año" selected={period === 'YEAR'} onPress={() => setPeriod('YEAR')} />
        </View>

        <HeroCard label={r.totalLabel} value={formatMoney(r.total)} note={error ?? r.totalDetail} />

        <Card style={styles.card}>
          <View style={styles.cardHead}>
            <AppText size={16} weight="extraBold">
              {r.chartTitle}
            </AppText>
            <AppText size={13} color={colors.textoSecundario}>
              {r.chartRange}
            </AppText>
          </View>
          <View style={[styles.bars, { gap: dense ? 6 : 10 }]}>
            {r.bars.map((b, i) => (
              <StatBar
                key={`${b.label}-${i}`}
                label={b.label}
                current={b.current}
                dense={dense}
                heightPx={max > 0 ? Math.max(MIN_BAR, Math.round((MAX_BAR * b.value) / max)) : MIN_BAR}
                a11y={`${b.label}: ${formatMoney(b.value)}`}
              />
            ))}
          </View>
        </Card>

        <Card style={styles.card}>
          <View style={styles.cardHead}>
            <AppText size={16} weight="extraBold">
              Por categoría
            </AppText>
            <AppText size={13} color={colors.textoSecundario}>
              % del total
            </AppText>
          </View>
          {r.categories.length === 0 ? (
            <AppText color={colors.textoSecundario}>Sin gastos en este periodo.</AppText>
          ) : (
            <View style={{ gap: 14 }}>
              {r.categories.map((c) => (
                <CategoryRow key={c.name} name={c.name} amountText={`${formatMoney(c.amount)} · ${c.percent} %`} percent={c.percent} />
              ))}
            </View>
          )}
        </Card>

        <View style={styles.tiles}>
          <Tile label={r.key1Label} value={r.key1Value} detail={r.key1Detail} />
          <Tile label={r.key2Label} value={r.key2Value} detail={r.key2Detail} />
        </View>
      </ScrollView>
    </Screen>
  );
}

function Tile({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <Card radius={18} style={{ flex: 1, padding: 14, gap: 2 }}>
      <AppText size={13} color={colors.textoSecundario}>
        {label}
      </AppText>
      <AppText size={20} weight="extraBold">
        {value}
      </AppText>
      <AppText size={13} color={colors.textoSecundario} numberOfLines={1}>
        {detail}
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 12, paddingBottom: 24 },
  chips: { flexDirection: 'row', gap: 8 },
  card: { padding: 14, gap: 12 },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bars: { flexDirection: 'row', alignItems: 'flex-end' },
  tiles: { flexDirection: 'row', gap: 12 },
});
