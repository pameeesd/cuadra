import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { CONFIDENCE_THRESHOLD } from '../ai/config';
import { readReceiptText } from '../ai/ocr';
import { analyzeReceipt } from '../ai/receiptAnalyzer';
import { auth } from '../data';
import { notify, normalizeImage } from '../flow';
import { allAbove, type MovementType } from '../model/types';
import { getFlow, setFlow, useSession } from '../state';
import { colors } from '../theme';
import { AppText, Card, Screen, TopBar } from '../ui/components';

const TIPS = ['Buena luz y sin sombras', 'Boleta completa y estirada', 'Letras nítidas, sin mover el celular'];

/**
 * P3 · Fotografiar comprobante. Después de la foto interviene la IA (OCR + reglas) y,
 * según la confianza, se abre "Revisar datos" (≥ 80 %) o "Corregir datos" (< 80 %).
 */
export default function Capture() {
  const router = useRouter();
  const { user, setUser } = useSession();
  const [type, setType] = useState<MovementType>(getFlow().type);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  const setBusyBoth = (b: boolean) => {
    busyRef.current = b;
    setBusy(b);
  };

  /** "Tomar otra foto" desde Corregir datos: vuelve aquí y abre la cámara de nuevo. */
  useFocusEffect(
    useCallback(() => {
      setPreview(null);
      if (getFlow().retake) {
        setFlow({ retake: false });
        void withConsent(openCamera);
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  /** La app pide aceptación expresa antes de procesar cualquier imagen. */
  async function withConsent(action: () => Promise<void>) {
    if (busyRef.current || !user) return;
    if (user.consent) return action();
    Alert.alert(
      'Tus datos, bajo tu control',
      'Procesamos las fotos de tus comprobantes con IA solo para leer montos, fechas y comercios. Puedes ver y eliminar tus registros cuando quieras.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Acepto el procesamiento de mis comprobantes',
          onPress: async () => {
            try {
              await auth.setConsent(true);
              setUser({ ...user, consent: true });
              await action();
            } catch (e) {
              notify(e instanceof Error ? e.message : 'No se pudo guardar el consentimiento');
            }
          },
        },
      ],
    );
  }

  async function openCamera() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      notify('Sin permiso de cámara. Usa "Subir de galería" o actívalo en los ajustes del teléfono.');
      return;
    }
    const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
    if (!res.canceled && res.assets[0]) await process(res.assets[0]);
  }

  async function openGallery() {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (!res.canceled && res.assets[0]) await process(res.assets[0]);
  }

  /** Interviene la IA: lee y clasifica. */
  async function process(asset: ImagePicker.ImagePickerAsset) {
    setBusyBoth(true);
    try {
      const uri = await normalizeImage(asset.uri, asset.width, asset.height);
      setPreview(uri);
      const result = await analyzeReceipt(uri, type, readReceiptText);
      setFlow({ type: result.type, result, imageUri: uri, mode: 'correct' });
      // Decisión del diagrama: ¿confianza ≥ 80 %? Sí → Revisar datos. No → Corregir datos.
      router.push(allAbove(result, CONFIDENCE_THRESHOLD) ? '/review' : '/correct');
    } catch (e) {
      // Cuadro de diálogo (no "toast"): el mensaje completo puede ser largo y la persona debe poder leerlo.
      Alert.alert('No se pudo leer la imagen', e instanceof Error ? e.message : String(e), [
        { text: 'Ingresar a mano', onPress: manual },
        { text: 'Entendido', style: 'cancel' },
      ]);
    } finally {
      setBusyBoth(false);
    }
  }

  function manual() {
    setFlow({ type, mode: 'manual', result: null, imageUri: null });
    router.push('/correct');
  }

  function chooseType(t: MovementType) {
    setType(t);
    setFlow({ type: t });
  }

  return (
    <Screen>
      <TopBar title="Fotografiar comprobante" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.segment}>
          <Segment label="Gasto" selected={type === 'GASTO'} onPress={() => chooseType('GASTO')} />
          <Segment label="Ingreso" selected={type === 'INGRESO'} onPress={() => chooseType('INGRESO')} />
        </View>

        <Pressable accessibilityRole="button" accessibilityLabel="Abrir la cámara" onPress={() => withConsent(openCamera)} style={styles.viewer}>
          {preview ? (
            <Image source={{ uri: preview }} style={StyleSheet.absoluteFill} resizeMode="contain" />
          ) : (
            <View style={styles.paper}>
              {[70, 122, 98, 110, 78, 104, 90].map((w, i) => (
                <View key={i} style={[styles.line, { width: w }]} />
              ))}
            </View>
          )}
          {[styles.cTL, styles.cTR, styles.cBL, styles.cBR].map((c, i) => (
            <View key={i} style={[styles.corner, c]} />
          ))}
          <AppText size={13} color="#FFFFFFCC" style={styles.hint}>
            Encuadra toda la boleta
          </AppText>
          {busy ? (
            <View style={styles.progress}>
              <ActivityIndicator color="#FFFFFF" size="large" />
              <AppText size={15} weight="bold" color="#FFFFFF">
                Leyendo la boleta con IA…
              </AppText>
            </View>
          ) : null}
        </Pressable>

        <View style={{ gap: 6 }}>
          {TIPS.map((t) => (
            <View key={t} style={styles.tip}>
              <Ionicons name="checkmark-circle-outline" size={18} color={colors.acento} />
              <AppText size={13} color={colors.textoSecundario}>
                {t}
              </AppText>
            </View>
          ))}
        </View>

        <View style={styles.controls}>
          <Pressable accessibilityRole="button" onPress={() => withConsent(openGallery)} style={styles.gallery} disabled={busy}>
            <Ionicons name="image-outline" size={20} color={colors.acento} />
            <AppText size={14} weight="bold" color={colors.acento}>
              Subir de galería
            </AppText>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tomar foto"
            onPress={() => withConsent(openCamera)}
            disabled={busy}
            style={({ pressed }) => [styles.shutter, pressed && { opacity: 0.8 }]}
          >
            <View style={styles.shutterInner} />
          </Pressable>
          <Pressable accessibilityRole="button" onPress={manual} disabled={busy} style={styles.manual}>
            <AppText size={14} weight="bold" color={colors.textoSecundario}>
              Ingresar a mano
            </AppText>
          </Pressable>
        </View>

        <Card radius={14} style={{ padding: 12 }}>
          <AppText size={13} color={colors.textoSecundario}>
            La foto se analiza con IA solo para leer los datos de la boleta.
          </AppText>
        </Card>
      </ScrollView>
    </Screen>
  );
}

function Segment({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={[styles.seg, selected && { backgroundColor: colors.acento }]}>
      <AppText size={15} weight="bold" color={selected ? '#FFFFFF' : colors.texto}>
        {label}
      </AppText>
    </Pressable>
  );
}

const C = 30;
const styles = StyleSheet.create({
  content: { padding: 20, gap: 14, paddingBottom: 28 },
  segment: { flexDirection: 'row', backgroundColor: colors.tarjeta, borderRadius: 18, borderWidth: 1, borderColor: colors.borde, padding: 5, gap: 4 },
  seg: { flex: 1, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  viewer: { height: 330, borderRadius: 22, backgroundColor: colors.visor, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  paper: { width: 150, height: 250, backgroundColor: colors.papel, borderRadius: 6, padding: 14, gap: 9 },
  line: { height: 5, borderRadius: 3, backgroundColor: '#CFCBBE' },
  corner: { position: 'absolute', width: C, height: C, borderColor: '#FFFFFF', borderWidth: 0 },
  cTL: { left: 14, top: 14, borderLeftWidth: 3, borderTopWidth: 3, borderTopLeftRadius: 8 },
  cTR: { right: 14, top: 14, borderRightWidth: 3, borderTopWidth: 3, borderTopRightRadius: 8 },
  cBL: { left: 14, bottom: 14, borderLeftWidth: 3, borderBottomWidth: 3, borderBottomLeftRadius: 8 },
  cBR: { right: 14, bottom: 14, borderRightWidth: 3, borderBottomWidth: 3, borderBottomRightRadius: 8 },
  hint: { position: 'absolute', bottom: 18 },
  progress: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(5,10,8,0.72)', alignItems: 'center', justifyContent: 'center', gap: 12 },
  tip: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  gallery: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 48 },
  manual: { flex: 1, alignItems: 'flex-end', justifyContent: 'center', minHeight: 48 },
  shutter: { width: 72, height: 72, borderRadius: 36, borderWidth: 4, borderColor: colors.acento, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.tarjeta },
  shutterInner: { width: 50, height: 50, borderRadius: 25, backgroundColor: colors.acento },
});
