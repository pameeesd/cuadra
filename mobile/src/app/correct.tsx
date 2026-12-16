import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { CONFIDENCE_THRESHOLD } from '../ai/config';
import { saveMovement } from '../flow';
import { categoriesFor, normalizeCategory } from '../model/categories';
import { AI_FIELDS, newMovement, type Movement, type MovementType } from '../model/types';
import { getFlow, setFlow, useSession } from '../state';
import { colors, fonts } from '../theme';
import { displayToIso, isoToDisplay, todayIso } from '../util/dates';
import { formatMoney, parseMoney } from '../util/money';
import { AppText, PrimaryButton, Screen, SecondaryButton, TopBar } from '../ui/components';
import { ReceiptHeader } from '../ui/receipt';

/**
 * P5 · Corregir datos. Se abre cuando algún campo tiene confianza menor al 80 %,
 * cuando la persona pide corregir en P4, o para ingresar un movimiento a mano.
 * Cada campo cambiado respecto de lo que leyó la IA cuenta como error de la IA en las métricas.
 */
export default function Correct() {
  const router = useRouter();
  const { user } = useSession();
  const flow = getFlow();
  const result = flow.result;
  const [manual, setManual] = useState(flow.mode === 'manual' || !result);
  const [type, setType] = useState<MovementType>(result ? result.type : flow.type);

  const [merchant, setMerchant] = useState(manual || !result ? '' : result.merchant);
  const [date, setDate] = useState(isoToDisplay(manual || !result ? todayIso() : result.date));
  const [amount, setAmount] = useState(manual || !result ? '' : result.amount > 0 ? String(result.amount) : '');
  const [category, setCategory] = useState(manual || !result ? categoriesFor(type)[0] : result.category);
  const [errors, setErrors] = useState<{ merchant?: string; date?: string; amount?: string }>({});
  const [saving, setSaving] = useState(false);

  if (!user) return null;

  const lowFields: string[] = [];
  const conf = (value: number, name: string) => {
    const low = !manual && !!result && value < CONFIDENCE_THRESHOLD;
    if (low) lowFields.push(name);
    return low;
  };
  const lowMerchant = conf(result?.confMerchant ?? 100, 'del comercio');
  const lowDate = conf(result?.confDate ?? 100, 'de la fecha');
  const lowAmount = conf(result?.confAmount ?? 100, 'del monto');
  const lowCategory = conf(result?.confCategory ?? 100, 'de la categoría');
  const warning = lowFields.length > 0;

  const banner = manual
    ? 'Completa los datos del comprobante.'
    : warning
      ? `La IA no está segura ${joinSpanish(lowFields)}. ${lowFields.length === 1 ? 'Revisa el campo marcado.' : 'Revisa los campos marcados.'}`
      : 'Revisa y corrige los datos antes de guardar.';

  function chooseType(t: MovementType) {
    setType(t);
    if (!categoriesFor(t).includes(category)) setCategory(categoriesFor(t)[0]);
  }

  async function save() {
    const e: typeof errors = {};
    const iso = displayToIso(date);
    const money = parseMoney(amount);
    if (merchant.trim() === '') e.merchant = 'Ingresa el comercio o concepto';
    if (!iso) e.date = 'Usa el formato dd-mm-aaaa';
    if (money <= 0) e.amount = 'Ingresa un monto mayor a 0';
    setErrors(e);
    if (e.merchant || e.date || e.amount || !iso) return;

    const m: Movement = newMovement({
      userId: user!.id,
      type,
      merchant: merchant.trim(),
      category: normalizeCategory(category, type),
      amount: money,
      date: iso,
    });
    if (result) {
      let corrected = 0;
      if (m.merchant.toLowerCase() !== result.merchant.trim().toLowerCase()) corrected++;
      if (iso !== result.date) corrected++;
      if (money !== result.amount) corrected++;
      if (m.category !== result.category) corrected++;
      if (type !== result.type) corrected = AI_FIELDS;
      m.aiFields = AI_FIELDS;
      m.correctedFields = corrected;
      m.confMerchant = result.confMerchant;
      m.confDate = result.confDate;
      m.confAmount = result.confAmount;
      m.confCategory = result.confCategory;
      m.source = manual ? 'MANUAL' : corrected > 0 ? 'CORREGIDO' : 'FOTO_IA';
    } else {
      m.source = 'MANUAL';
    }
    setSaving(true);
    const ok = await saveMovement(m, flow.startedAt);
    if (!ok) setSaving(false);
  }

  /** "Tomar otra foto": vuelve a Fotografiar y abre la cámara de nuevo. */
  function retake() {
    setFlow({ retake: true, type });
    router.back();
  }

  /** "Ingresar a mano" desde una lectura de la IA: se conserva la lectura para medir la precisión. */
  function toManual() {
    setManual(true);
    setMerchant('');
    setAmount('');
    setDate(isoToDisplay(todayIso()));
    setCategory(categoriesFor(type)[0]);
    setErrors({});
  }

  return (
    <Screen>
      <TopBar title={manual ? 'Ingresar a mano' : 'Corregir datos'} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={[styles.banner, warning ? styles.bannerWarn : styles.bannerInfo]}>
            <Ionicons name={warning ? 'warning-outline' : 'create-outline'} size={20} color={warning ? colors.alertaTexto : colors.acento} />
            <AppText size={14} color={warning ? colors.alertaTexto : colors.texto} style={{ flex: 1 }}>
              {banner}
            </AppText>
          </View>

          {manual ? (
            <View style={styles.segment}>
              {(['GASTO', 'INGRESO'] as const).map((t) => (
                <Pressable
                  key={t}
                  accessibilityRole="button"
                  accessibilityState={{ selected: type === t }}
                  onPress={() => chooseType(t)}
                  style={[styles.seg, type === t && { backgroundColor: colors.acento }]}
                >
                  <AppText size={15} weight="bold" color={type === t ? '#FFFFFF' : colors.texto}>
                    {t === 'GASTO' ? 'Gasto' : 'Ingreso'}
                  </AppText>
                </Pressable>
              ))}
            </View>
          ) : (
            <ReceiptHeader type={type} result={result} imageUri={flow.imageUri} />
          )}

          <Field label="Comercio" low={lowMerchant} confidence={result?.confMerchant} manual={manual} error={errors.merchant}>
            <TextInput value={merchant} onChangeText={setMerchant} autoCapitalize="words" style={styles.input} placeholder="Nombre del comercio" placeholderTextColor={colors.campoBorde} />
          </Field>
          <Field label="Fecha" low={lowDate} confidence={result?.confDate} manual={manual} error={errors.date}>
            <TextInput value={date} onChangeText={setDate} keyboardType="numbers-and-punctuation" style={styles.input} placeholder="dd-mm-aaaa" placeholderTextColor={colors.campoBorde} />
          </Field>
          <Field
            label="Monto total"
            low={lowAmount}
            confidence={result?.confAmount}
            manual={manual}
            error={errors.amount}
            note={lowAmount && result ? `La IA leyó ${result.amountRaw || formatMoney(result.amount)}. Compara con la boleta y corrige si hace falta.` : undefined}
          >
            <TextInput value={amount} onChangeText={setAmount} keyboardType="number-pad" style={styles.input} placeholder="0" placeholderTextColor={colors.campoBorde} />
          </Field>
          <Field label="Categoría" low={lowCategory} confidence={result?.confCategory} manual={manual}>
            <View style={styles.cats}>
              {categoriesFor(type).map((c) => (
                <Pressable key={c} accessibilityRole="button" accessibilityState={{ selected: category === c }} onPress={() => setCategory(c)} style={[styles.cat, category === c && styles.catOn]}>
                  <AppText size={13} weight="bold" color={category === c ? '#FFFFFF' : colors.texto}>
                    {c}
                  </AppText>
                </Pressable>
              ))}
            </View>
          </Field>

          <PrimaryButton label={manual ? 'Guardar' : 'Guardar corrección'} onPress={save} loading={saving} />
          {!manual ? (
            <View style={styles.alternatives}>
              <SecondaryButton label="Tomar otra foto" onPress={retake} disabled={saving} style={{ flex: 1, height: 48 }} />
              <SecondaryButton label="Ingresar a mano" onPress={toManual} disabled={saving} style={{ flex: 1, height: 48 }} />
            </View>
          ) : result ? (
            <SecondaryButton label="Tomar otra foto" onPress={retake} disabled={saving} style={{ height: 48 }} />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

interface FieldProps {
  label: string;
  low: boolean;
  confidence?: number;
  manual: boolean;
  error?: string;
  note?: string;
  children: React.ReactNode;
}

function Field({ label, low, confidence, manual, error, note, children }: FieldProps) {
  const showConf = !manual && confidence !== undefined;
  return (
    <View style={[styles.field, low && styles.fieldLow, error ? { borderColor: colors.alertaBorde } : null]}>
      <View style={styles.fieldHead}>
        <AppText size={12} weight="bold" color={low ? colors.alertaTexto : colors.textoSecundario}>
          {label}
        </AppText>
        {showConf ? (
          <AppText size={12} weight="bold" color={low ? colors.alertaTexto : colors.acento}>
            {low ? `Confianza ${confidence} %` : `${confidence} %`}
          </AppText>
        ) : null}
      </View>
      {children}
      {low ? (
        <AppText size={12} color={colors.alertaTexto}>
          {note ?? 'La IA no está segura de este dato. Compáralo con la boleta.'}
        </AppText>
      ) : null}
      {error ? (
        <AppText size={12} color={colors.alertaTexto}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

function joinSpanish(parts: string[]): string {
  if (parts.length === 1) return parts[0];
  return parts.slice(0, -1).join(', ') + ' y ' + parts[parts.length - 1];
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 12, paddingBottom: 28 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 16, padding: 12 },
  bannerInfo: { backgroundColor: colors.acentoTenue },
  bannerWarn: { backgroundColor: colors.alertaFondo, borderWidth: 1.5, borderColor: colors.alertaBorde },
  segment: { flexDirection: 'row', backgroundColor: colors.tarjeta, borderRadius: 18, borderWidth: 1, borderColor: colors.borde, padding: 5, gap: 4 },
  seg: { flex: 1, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  field: { backgroundColor: colors.tarjeta, borderWidth: 1.5, borderColor: colors.borde, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 10, gap: 4 },
  fieldLow: { backgroundColor: colors.alertaFondo, borderColor: colors.alertaBorde },
  fieldHead: { flexDirection: 'row', justifyContent: 'space-between' },
  input: { minHeight: 44, fontFamily: fonts.bold, fontSize: 17, color: colors.texto, padding: 0 },
  cats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingVertical: 6 },
  cat: { paddingHorizontal: 12, height: 38, borderRadius: 19, borderWidth: 1, borderColor: colors.borde, backgroundColor: colors.tarjeta, alignItems: 'center', justifyContent: 'center' },
  catOn: { backgroundColor: colors.acento, borderColor: colors.acento },
  alternatives: { flexDirection: 'row', gap: 8 },
});
