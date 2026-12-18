import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import type { AiResult, MovementType } from '../model/types';
import { colors } from '../theme';
import { longLabel } from '../util/dates';
import { AppText, Card } from './components';
import { ImageViewer } from './imageViewer';

/** Miniatura de la boleta y datos principales (compartido entre Revisar y Corregir datos). */
export function ReceiptHeader({ type, result, imageUri }: { type: MovementType; result: AiResult | null; imageUri: string | null }) {
  const [viewing, setViewing] = useState(false);
  return (
    <Card style={styles.header}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Ver la foto en grande"
        disabled={!imageUri}
        onPress={() => setViewing(true)}
        style={styles.thumb}
      >
        {imageUri ? (
          <Image source={{ uri: imageUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        ) : (
          [45, 34, 39, 28].map((w, i) => <View key={i} style={[styles.line, { width: w }]} />)
        )}
      </Pressable>
      <ImageViewer uri={viewing ? imageUri : null} onClose={() => setViewing(false)} />
      <View style={{ flex: 1, gap: 2 }}>
        <AppText size={13} color={colors.textoSecundario}>
          {type === 'GASTO' ? 'Gasto' : 'Ingreso'}
        </AppText>
        <AppText size={18} weight="extraBold" numberOfLines={2}>
          {result ? result.merchant || '—' : 'Ingresar a mano'}
        </AppText>
        {result ? (
          <>
            <AppText size={13} color={colors.textoSecundario}>{`Boleta del ${longLabel(result.date)}`}</AppText>
            <AppText size={12} color={colors.textoSecundario}>{`Leído con: ${result.engine}`}</AppText>
          </>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 10 },
  thumb: { width: 72, height: 92, borderRadius: 10, backgroundColor: colors.papel, padding: 8, gap: 8, overflow: 'hidden' },
  line: { height: 5, borderRadius: 3, backgroundColor: '#CFCBBE' },
});
