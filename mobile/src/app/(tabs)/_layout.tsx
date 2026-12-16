import { Ionicons } from '@expo/vector-icons';
import { Redirect, Tabs } from 'expo-router';
import { useSession } from '../../state';
import { colors, fonts } from '../../theme';

/** Barra de navegación: Inicio (P2), Historial (P6) y Estadísticas (P7). */
export default function TabsLayout() {
  const { user } = useSession();
  // Si el sistema cerró la app y se perdió la sesión en memoria, se vuelve al acceso.
  if (!user) return <Redirect href="/" />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.acento,
        tabBarInactiveTintColor: colors.textoSecundario,
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 13 },
        tabBarStyle: { backgroundColor: colors.tarjeta, borderTopColor: colors.borde, paddingTop: 6 },
        sceneStyle: { backgroundColor: colors.fondo },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Inicio', tabBarIcon: ({ color }) => <Ionicons name="home-outline" size={24} color={String(color)} /> }}
      />
      <Tabs.Screen
        name="history"
        options={{ title: 'Historial', tabBarIcon: ({ color }) => <Ionicons name="list" size={24} color={String(color)} /> }}
      />
      <Tabs.Screen
        name="stats"
        options={{ title: 'Estadísticas', tabBarIcon: ({ color }) => <Ionicons name="stats-chart-outline" size={24} color={String(color)} /> }}
      />
    </Tabs>
  );
}
