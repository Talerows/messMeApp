import { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import SkiaRoot from './src/SkiaRoot';
import BoardSelector from './src/BoardSelector';
import * as storage from './src/storage';
import type { ThemeMode } from './src/types';

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [activeBoardId, setActiveBoardId] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    storage
      .loadThemePreference()
      .then((preference) => setTheme(preference.mode))
      .catch((error) => console.error('No se pudo cargar el tema:', error));

    storage
      .loadBoardCollection()
      .then((collection) => {
        const latest = [...collection.boards].sort(
          (a, b) => b.modifiedAt - a.modifiedAt,
        )[0];
        setActiveBoardId(latest?.id ?? null);
      })
      .catch((error) => {
        console.error('No se pudo cargar los tableros:', error);
        setActiveBoardId(null);
      });
  }, []);

  const toggleTheme = () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    storage
      .saveThemePreference({ mode: next })
      .catch((error) => console.error('No se pudo guardar el tema:', error));
  };

  const backgroundColor = theme === 'dark' ? '#1e1e1e' : '#f4f6f8';

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor }}>
      <SafeAreaProvider>
        <SafeAreaView style={{ flex: 1, backgroundColor }}>
          {activeBoardId === undefined ? null : activeBoardId === null ? (
            <BoardSelector theme={theme} onOpenBoard={setActiveBoardId} />
          ) : (
            <SkiaRoot
              theme={theme}
              onToggleTheme={toggleTheme}
              boardId={activeBoardId}
              onReturnToSelector={() => setActiveBoardId(null)}
            />
          )}
        </SafeAreaView>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
