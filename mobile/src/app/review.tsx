import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { movements as repo } from '../data';
import { notify, saveMovement } from '../flow';
import { AI_FIELDS, newMovement, signedAmount, type Movement } from '../model/types';
import { getFlow, setFlow, useSession } from '../state';
import { colors } from '../theme';
import { isoToDisplay } from '../util/dates';
import { formatMoney, signedMoney } from '../util/money';
import { AppText, Card, PrimaryButton, Screen, SecondaryButton, TopBar } from '../ui/components';
import { ReceiptHeader } from '../ui/receipt';

/** P4 · Resultado de la IA: todos los campos tienen confianza ≥ 80 %; la persona confirma o corrige. */
export default function Review() {
  const router = useRouter();
  const { user } = useSession();
  const flow = getFlow();
  const result = flow.result;
  const [balance, setBalance] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    repo.balance(user.id).then(setBalance).catch((e) => notify(e instanceof Error ? e.message : 'No se pudo leer el saldo'));
  }, [user]);

  if (!result || !user) return null;

  const gasto = result.type === 'GASTO';
  const signed = signedAmount({ type: result.type, amount: result.amount });

  async function confirm() {
    if (!result || !user) return;
    setSaving(true);
    const m: Movement = newMovement({
      userId: user.id,
      type: result.type,
      merchant: result.merchant,
      category: result.category,
      amount: result.amount,
      date: result.date,
      source: 'FOTO_IA',
      aiFields: AI_FIELDS,
      correctedFields: 0,
      confMerchant: result.confMerchant,
      confDate: result.confDate,
      confAmount: result.confAmount,
      confCategory: result.confCategory,
    });
    const ok = await saveMovement(m, flow.startedAt);
    if (!ok) setSaving(false);
  }

  function correct() {
    setFlow({ mode: 'correct' });
    router.replace('/correct');
  }

  return (
    <Screen>
      <TopBar title="Revisar datos" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.notice}>
          <View style={styles.badge}>
            <AppText size={12} weight="extraBold" color="#FFFFFF">
              IA
            </AppText>
          </View>
          <AppText size={14} style={{ flex: 1 }}>
            La IA leyó tu boleta. Revisa los datos antes de guardar.
          </AppText>
        </View>

        <ReceiptHeader type={result.type} result={result} imageUri={flow.imageUri} />

        <View style={{ gap: 8 }}>
          <Field label="Comercio" value={result.merchant} confidence={result.confMerchant} />
          <Field label="Fecha" value={isoToDisplay(result.date)} confidence={result.confDate} />
          <Field label="Monto total" value={formatMoney(result.amount)} confidence={result.confAmount} />
          <Field label="Categoría sugerida" value={result.category} confidence={result.confCategory} />
        </View>

        <Card radius={18} style={styles.balance}>
          <Line label="Saldo actual" value={balance === null ? '…' : formatMoney(balance)} />
          <Line label={gasto ? 'Este gasto' : 'Este ingreso'} value={signedMoney(signed)} />
          <View style={styles.sep} />
          <Line label="Saldo después" value={balance === null ? '…' : formatMoney(balance + signed)} strong />
        </Card>

        <PrimaryButton label="Confirmar y guardar" onPress={confirm} loading={saving} />
        <SecondaryButton label="Corregir datos" onPress={correct} disabled={saving} />
      </ScrollView>
    </Screen>
  );
}

function Field({ label, value, confidence }: { label: string; value: string; confidence: number }) {
  return (
    <Card radius={16} style={styles.field}>
      <View style={{ flex: 1 }}>
        <AppText size={12} color={colors.textoSecundario}>
          {label}
        </AppText>
        <AppText size={16} weight="bold">
          {value || '—'}
        </AppText>
      </View>
      <AppText size={13} weight="bold" color={colors.acento}>
        {confidence} %
      </AppText>
    </Card>
  );
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.line}>
      <AppText size={strong ? 16 : 14} weight={strong ? 'extraBold' : 'medium'} color={strong ? colors.texto : colors.textoSecundario}>
        {label}
      </AppText>
      <AppText size={strong ? 16 : 14} weight={strong ? 'extraBold' : 'bold'}>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 12, paddingBottom: 28 },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.acentoTenue, borderRadius: 16, padding: 12 },
  badge: { backgroundColor: colors.acento, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  field: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10 },
  balance: { padding: 15, gap: 8 },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sep: { height: 1, backgroundColor: colors.borde },
});
