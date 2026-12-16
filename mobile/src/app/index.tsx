import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { auth } from '../data';
import { useSession } from '../state';
import { colors } from '../theme';

/** Arranque: si ya hay una sesión guardada se entra directo al inicio; si no, al acceso. */
export default function Boot() {
  const { setUser } = useSession();
  const [target, setTarget] = useState<'/(tabs)' | '/login' | null>(null);

  useEffect(() => {
    let alive = true;
    auth
      .currentUser()
      .then((u) => {
        if (!alive) return;
        setUser(u);
        setTarget(u ? '/(tabs)' : '/login');
      })
      .catch(() => alive && setTarget('/login'));
    return () => {
      alive = false;
    };
  }, [setUser]);

  if (target) return <Redirect href={target} />;
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.fondo }}>
      <ActivityIndicator color={colors.acento} />
    </View>
  );
}
