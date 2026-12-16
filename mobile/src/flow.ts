import * as ImageManipulator from 'expo-image-manipulator';
import { router } from 'expo-router';
import { Alert, Platform, ToastAndroid } from 'react-native';
import { movements as repo } from './data';
import type { Movement } from './model/types';
import { markSaved } from './state';
import { longLabel } from './util/dates';
import { formatMoney } from './util/money';

const MAX_SIDE = 2000;

/** Muestra un aviso breve (en Android como "toast"; en otras plataformas, como alerta). */
export function notify(message: string): void {
  if (Platform.OS === 'android') ToastAndroid.show(message, ToastAndroid.LONG);
  else Alert.alert(message);
}

/**
 * Deja la foto derecha (según EXIF) y con máximo 2000 px por lado: suficiente para el OCR y
 * liviana en memoria. Devuelve la uri del archivo nuevo.
 */
export async function normalizeImage(uri: string, width?: number, height?: number): Promise<string> {
  const actions: ImageManipulator.Action[] = [];
  if (width && height && Math.max(width, height) > MAX_SIDE) {
    actions.push(width >= height ? { resize: { width: MAX_SIDE } } : { resize: { height: MAX_SIDE } });
  }
  const out = await ImageManipulator.manipulateAsync(uri, actions, {
    compress: 0.9,
    format: ImageManipulator.SaveFormat.JPEG,
  });
  return out.uri;
}

/**
 * Paso "Confirmar y guardar · El saldo se descuenta" del diagrama.
 * Antes de guardar revisa si ya existe un movimiento igual (riesgo de registro duplicado).
 * Devuelve true si se guardó.
 */
export async function saveMovement(m: Movement, startedAt: number): Promise<boolean> {
  if (startedAt > 0) m.durationMs = Date.now() - startedAt;
  m.createdAt = Date.now();
  try {
    const similar = await repo.findSimilar(m);
    if (similar && !(await askDuplicate(similar))) return false;
    await repo.add(m);
  } catch (e) {
    notify(e instanceof Error ? e.message : 'No se pudo guardar el movimiento');
    return false;
  }
  markSaved();
  // Vuelve al inicio, que muestra el saldo actualizado.
  router.dismissTo('/(tabs)');
  return true;
}

function askDuplicate(similar: Movement): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      'Posible duplicado',
      `Ya registraste “${similar.merchant}” por ${formatMoney(similar.amount)} el ${longLabel(similar.date)}. ¿Guardar de todos modos?`,
      [
        { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Guardar igual', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}
