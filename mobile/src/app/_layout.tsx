import { Inter_500Medium, Inter_700Bold, Inter_800ExtraBold, useFonts } from '@expo-google-fonts/inter';
import { Stack, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { isRemoteConfigured, onSessionExpired } from '../data';
import { notify } from '../flow';
import { SessionProvider, useSession } from '../state';
import { colors } from '../theme';
import { AppText, Screen } from '../ui/components';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [loaded, error] = useFonts({ Inter_500Medium, Inter_700Bold, Inter_800ExtraBold });

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, error]);

  if (!loaded && !error) return null;

  if (!isRemoteConfigured()) {
    return (
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <Screen style={{ justifyContent: 'center', padding: 28, gap: 12 }}>
          <AppText size={22} weight="extraBold">
            Falta configurar Supabase
          </AppText>
          <AppText size={15} color={colors.textoSecundario}>
            Esta app se compiló sin la conexión a la base de datos. Crea el archivo mobile/.env a partir de
            mobile/.env.example, completa EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_ANON_KEY, y vuelve a compilar.
          </AppText>
        </Screen>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <SessionProvider>
        <StatusBar style="dark" />
        <SessionExpiredRedirect />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.fondo } }} />
      </SessionProvider>
    </SafeAreaProvider>
  );
}

/** Si Supabase da la sesión por terminada, cierra lo que esté abierto y vuelve al acceso. */
function SessionExpiredRedirect() {
  const router = useRouter();
  const { setUser } = useSession();
  useEffect(
    () =>
      onSessionExpired(() => {
        setUser(null);
        if (router.canDismiss()) router.dismissAll();
        router.replace('/login');
        notify('Tu sesión expiró. Vuelve a ingresar.');
      }),
    [router, setUser],
  );
  return null;
}
