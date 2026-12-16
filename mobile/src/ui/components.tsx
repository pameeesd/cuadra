import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { signedAmount, SOURCE_LABEL, type Movement } from '../model/types';
import { categoryColor, colors, fonts } from '../theme';
import { shortLabel } from '../util/dates';
import { signedMoney } from '../util/money';

// ---------- Texto ----------

type Weight = 'medium' | 'bold' | 'extraBold';

interface AppTextProps extends TextProps {
  size?: number;
  weight?: Weight;
  color?: string;
}

export function AppText({ size = 14, weight = 'medium', color = colors.texto, style, ...rest }: AppTextProps) {
  return <Text {...rest} style={[{ fontFamily: fonts[weight], fontSize: size, color }, style]} />;
}

export function Title({ children }: { children: ReactNode }) {
  return (
    <AppText size={26} weight="extraBold" style={{ letterSpacing: -0.5 }}>
      {children}
    </AppText>
  );
}

// ---------- Contenedores ----------

export function Screen({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <SafeAreaView style={[styles.screen, style]} edges={['top', 'left', 'right']}>
      {children}
    </SafeAreaView>
  );
}

export function Card({ children, style, radius = 20 }: { children: ReactNode; style?: StyleProp<ViewStyle>; radius?: number }) {
  return <View style={[styles.card, { borderRadius: radius }, style]}>{children}</View>;
}

/** Barra superior de las pantallas del flujo: volver y título. */
export function TopBar({ title, onBack }: { title: string; onBack?: () => void }) {
  const router = useRouter();
  return (
    <View style={styles.topBar}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Volver"
        hitSlop={8}
        onPress={onBack ?? (() => router.back())}
        style={styles.backBtn}
      >
        <Ionicons name="chevron-back" size={24} color={colors.texto} />
      </Pressable>
      <AppText size={18} weight="extraBold">
        {title}
      </AppText>
    </View>
  );
}

// ---------- Botones ----------

interface ButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function PrimaryButton({ label, onPress, disabled, loading, style }: ButtonProps) {
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={off}
      style={({ pressed }) => [styles.btn, styles.btnPrimary, off && { opacity: 0.55 }, pressed && { opacity: 0.85 }, style]}
    >
      <AppText size={16} weight="bold" color={colors.acentoTexto}>
        {loading ? 'Un momento…' : label}
      </AppText>
    </Pressable>
  );
}

export function SecondaryButton({ label, onPress, disabled, style }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.btn, styles.btnSecondary, disabled && { opacity: 0.55 }, pressed && { opacity: 0.85 }, style]}
    >
      <AppText size={15} weight="bold" color={colors.acento}>
        {label}
      </AppText>
    </Pressable>
  );
}

// ---------- Saldo / total (tarjeta verde) ----------

export function HeroCard({ label, value, note, valueSize = 40 }: { label: string; value: string; note?: string; valueSize?: number }) {
  return (
    <View style={styles.heroShadow}>
      <LinearGradient
        colors={[colors.hero2, colors.hero1, colors.hero3]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <View style={[styles.heroCircle, { width: 140, height: 140, right: -10, top: -40 }]} />
        <View style={[styles.heroCircle, { width: 110, height: 110, right: 40, bottom: -60 }]} />
        <AppText size={14} color={colors.heroTextoSuave}>
          {label}
        </AppText>
        <AppText size={valueSize} weight="extraBold" color="#FFFFFF" style={{ letterSpacing: -1 }}>
          {value}
        </AppText>
        {note ? (
          <AppText size={13} color={colors.heroTextoSuave}>
            {note}
          </AppText>
        ) : null}
      </LinearGradient>
    </View>
  );
}

// ---------- Filtros (chips) ----------

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected ? styles.chipOn : styles.chipOff]}
    >
      <AppText size={14} weight="bold" color={selected ? '#FFFFFF' : colors.texto}>
        {label}
      </AppText>
    </Pressable>
  );
}

// ---------- Movimiento ----------

const NEW_MS = 10 * 60 * 1000;

export function MovementRow({ m, onLongPress }: { m: Movement; onLongPress?: () => void }) {
  const isIncome = m.type === 'INGRESO';
  const isNew = m.createdAt > 0 && Date.now() - m.createdAt < NEW_MS && m.source !== 'MANUAL';
  const tag = SOURCE_LABEL[m.source] + (isNew ? ' · nuevo' : '');
  return (
    <Pressable onLongPress={onLongPress} delayLongPress={350} style={[styles.row, isNew && { backgroundColor: colors.acentoTenue }]}>
      <View style={styles.rowIcon}>
        <Ionicons name={isIncome ? 'arrow-down' : 'receipt-outline'} size={20} color={colors.acento} />
      </View>
      <View style={{ flex: 1 }}>
        <AppText size={15} weight="bold" numberOfLines={1}>
          {m.merchant}
        </AppText>
        <AppText size={13} color={colors.textoSecundario} numberOfLines={1}>
          {(isIncome ? 'Ingreso' : m.category) + ' · ' + shortLabel(m.date)}
        </AppText>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <AppText size={15} weight="bold" color={isIncome ? colors.ingreso : colors.texto}>
          {signedMoney(signedAmount(m))}
        </AppText>
        <AppText size={12} color={colors.textoSecundario}>
          {tag}
        </AppText>
      </View>
    </Pressable>
  );
}

// ---------- Gráficos ----------

export interface Slice {
  value: number;
  color: string;
}

/** Anillo de gastos por categoría, dibujado con SVG. */
export function DonutChart({ slices, size = 124, stroke = 16, children }: { slices: Slice[]; size?: number; stroke?: number; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = size / 2;
  const circ = 2 * Math.PI * r;
  const total = slices.reduce((s, x) => s + x.value, 0);
  const gap = slices.length > 1 ? 2 : 0;
  let offset = 0;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={c} cy={c} r={r} stroke={colors.borde} strokeWidth={stroke} fill="none" />
        {total > 0 &&
          slices.map((s, i) => {
            const len = (s.value / total) * circ;
            const dash = Math.max(0.5, len - gap);
            const el = (
              <Circle
                key={i}
                cx={c}
                cy={c}
                r={r}
                stroke={s.color}
                strokeWidth={stroke}
                fill="none"
                strokeDasharray={`${dash} ${circ - dash}`}
                strokeDashoffset={-offset - gap / 2}
                rotation={-90}
                origin={`${c}, ${c}`}
              />
            );
            offset += len;
            return el;
          })}
      </Svg>
      {children}
    </View>
  );
}

/** Fila "Por categoría": punto, nombre, monto y barra con el % del total. */
export function CategoryRow({ name, amountText, percent }: { name: string; amountText: string; percent: number }) {
  const color = categoryColor(name);
  return (
    <View style={{ gap: 6 }}>
      <View style={styles.catTop}>
        <View style={styles.catName}>
          <View style={[styles.dot, { backgroundColor: color }]} />
          <AppText size={14} numberOfLines={1} style={{ flexShrink: 1 }}>
            {name}
          </AppText>
        </View>
        <AppText size={13} weight="bold" color={colors.textoSecundario}>
          {amountText}
        </AppText>
      </View>
      <View style={styles.track}>
        <View style={{ width: `${Math.min(100, Math.max(percent > 0 ? 1 : 0, percent))}%`, height: 8, backgroundColor: color }} />
      </View>
    </View>
  );
}

/** Barra del gráfico de barras; la del periodo actual va en verde. */
export function StatBar({ label, heightPx, current, dense, a11y }: { label: string; heightPx: number; current: boolean; dense: boolean; a11y: string }) {
  return (
    <View style={styles.barCol} accessible accessibilityLabel={a11y}>
      <View
        style={{
          width: '100%',
          height: heightPx,
          backgroundColor: current ? colors.acento : colors.bordeFuerte,
          borderTopLeftRadius: dense ? 4 : 6,
          borderTopRightRadius: dense ? 4 : 6,
          borderBottomLeftRadius: 2,
          borderBottomRightRadius: 2,
        }}
      />
      <AppText size={dense ? 11 : 12} weight={current ? 'bold' : 'medium'} color={current ? colors.acento : colors.textoSecundario}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.fondo },
  card: { backgroundColor: colors.tarjeta, borderWidth: 1, borderColor: colors.borde },
  topBar: { flexDirection: 'row', alignItems: 'center', height: 56, paddingHorizontal: 8, gap: 4 },
  backBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  btn: { height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  btnPrimary: { backgroundColor: colors.acento },
  btnSecondary: { backgroundColor: colors.tarjeta, borderWidth: 1.5, borderColor: colors.acento },
  heroShadow: {
    borderRadius: 24,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
  hero: { borderRadius: 24, paddingHorizontal: 20, paddingVertical: 18, gap: 4, overflow: 'hidden' },
  heroCircle: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.10)' },
  chip: { height: 44, paddingHorizontal: 16, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: colors.acento },
  chipOff: { backgroundColor: colors.tarjeta, borderWidth: 1, borderColor: colors.borde },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 18,
    backgroundColor: colors.tarjeta,
    borderWidth: 1,
    borderColor: colors.borde,
  },
  rowIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.acentoTenue, alignItems: 'center', justifyContent: 'center' },
  catTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  catName: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.pista, overflow: 'hidden', flexDirection: 'row' },
  barCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 6 },
});
