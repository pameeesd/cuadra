import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { movements as repo } from './data';
import type { Movement } from './model/types';
import { useSession } from './state';

export interface LoadedData {
  list: Movement[];
  balance: number;
}

/** Carga el saldo y los movimientos cada vez que la pantalla vuelve a mostrarse. */
export function useMovementData() {
  const { user } = useSession();
  const [data, setData] = useState<LoadedData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const reload = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [balance, list] = await Promise.all([repo.balance(user.id), repo.list(user.id)]);
      setData({ list, balance });
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron leer los datos');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  return { data, error, loading, reload };
}
