import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, ToastAndroid, View } from 'react-native';
import { auth, backend, DEMO_EMAIL, DEMO_PASSWORD } from '../data';
import { useSession } from '../state';
import { colors, fonts } from '../theme';
import { AppText, Card, PrimaryButton, Screen } from '../ui/components';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** P1 · Acceso: ingreso, creación de cuenta y consentimiento expreso. */
export default function Login() {
  const router = useRouter();
  const { setUser } = useSession();
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [loading, setLoading] = useState(false);
  const isLocal = backend === 'LOCAL';

  async function submit() {
    const e: typeof errors = {};
    if (!EMAIL_RE.test(email.trim())) e.email = 'Ingresa un correo válido';
    if (password.length < 6) e.password = 'La contraseña debe tener al menos 6 caracteres';
    setErrors(e);
    // Consentimiento expreso antes de procesar cualquier imagen (sección 8 del preinforme).
    if (!consent) toast('Debes aceptar el procesamiento de tus comprobantes para continuar');
    if (e.email || e.password || !consent) return;

    setLoading(true);
    try {
      let user = register ? await auth.register(email, password, true) : await auth.login(email, password);
      if (!user.consent) {
        await auth.setConsent(true);
        user = { ...user, consent: true };
      }
      setUser(user);
      router.replace('/(tabs)');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'No se pudo ingresar');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.brand}>
            <Image source={require('../../assets/logo-cuadra.png')} style={styles.logo} resizeMode="contain" accessibilityLabel="Logo de CUADRA" />
            <View>
              <AppText size={30} weight="extraBold" style={{ letterSpacing: -0.5 }}>
                CUADRA.
              </AppText>
              <AppText size={14} color={colors.acento} weight="bold">
                Todo en orden, todo cuadra.
              </AppText>
            </View>
          </View>
          <AppText size={15} color={colors.textoSecundario}>
            Registra tus gastos e ingresos con una foto.
          </AppText>

          <View style={{ gap: 14 }}>
            <Field label="Correo" error={errors.email}>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="nombre@correo.cl"
                placeholderTextColor={colors.campoBorde}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                style={styles.input}
              />
            </Field>
            <Field label="Contraseña" error={errors.password}>
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="Tu contraseña"
                placeholderTextColor={colors.campoBorde}
                secureTextEntry
                autoCapitalize="none"
                style={styles.input}
              />
            </Field>
            <PrimaryButton label={register ? 'Crear cuenta' : 'Ingresar'} onPress={submit} loading={loading} />
            <Pressable accessibilityRole="button" onPress={() => setRegister((v) => !v)} style={styles.link} disabled={loading}>
              <AppText size={15} weight="bold" color={colors.acento}>
                {register ? 'Ya tengo cuenta' : 'Crear cuenta'}
              </AppText>
            </Pressable>
            {isLocal && !register ? (
              <AppText size={13} color={colors.textoSecundario} style={{ textAlign: 'center' }}>
                Cuenta de prueba: {DEMO_EMAIL} / {DEMO_PASSWORD}
              </AppText>
            ) : null}
          </View>

          <Card style={{ padding: 15, gap: 10 }}>
            <View style={styles.privTitle}>
              <Ionicons name="shield-checkmark-outline" size={22} color={colors.acento} />
              <AppText size={15} weight="extraBold">
                Tus datos, bajo tu control
              </AppText>
            </View>
            <AppText size={13} color={colors.textoSecundario} style={{ lineHeight: 19 }}>
              Procesamos las fotos de tus comprobantes con IA solo para leer montos, fechas y comercios. Puedes ver y eliminar tus registros cuando quieras.
            </AppText>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: consent }}
              onPress={() => setConsent((v) => !v)}
              style={styles.consent}
            >
              <View style={[styles.box, consent && { backgroundColor: colors.acento, borderColor: colors.acento }]}>
                {consent ? <Ionicons name="checkmark" size={16} color="#FFFFFF" /> : null}
              </View>
              <AppText size={14} style={{ flex: 1 }}>
                Acepto el procesamiento de mis comprobantes
              </AppText>
            </Pressable>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <AppText size={13} weight="bold" color={colors.textoSecundario}>
        {label}
      </AppText>
      <View style={[styles.inputBox, error ? { borderColor: colors.alertaBorde } : null]}>{children}</View>
      {error ? (
        <AppText size={12} color={colors.alertaTexto}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

function toast(message: string) {
  if (Platform.OS === 'android') ToastAndroid.show(message, ToastAndroid.LONG);
}

const styles = StyleSheet.create({
  content: { padding: 28, gap: 22, paddingBottom: 40 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 12 },
  logo: { width: 56, height: 60 },
  inputBox: { backgroundColor: colors.tarjeta, borderWidth: 1.5, borderColor: colors.borde, borderRadius: 14, paddingHorizontal: 14 },
  input: { height: 50, fontFamily: fonts.medium, fontSize: 16, color: colors.texto },
  link: { height: 44, alignItems: 'center', justifyContent: 'center' },
  privTitle: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  consent: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: colors.campoBorde, alignItems: 'center', justifyContent: 'center' },
});
