import { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import SkiaRoot from './src/SkiaRoot';
import * as storage from './src/storage';
import type { ThemeMode } from './src/types';

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>('dark');

  useEffect(() => {
    storage
      .loadThemePreference()
      .then((preference) => setTheme(preference.mode))
      .catch((error) => console.error('No se pudo cargar el tema:', error));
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
          <SkiaRoot theme={theme} onToggleTheme={toggleTheme} />
        </SafeAreaView>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
