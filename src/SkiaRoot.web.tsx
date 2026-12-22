// Web: primero hay que descargar CanvasKit y solo después importar el lienzo.
import { WithSkiaWeb } from '@shopify/react-native-skia/lib/module/web';
import { Text } from 'react-native';
import type { ThemeMode } from './types';

export default function SkiaRoot(props: {
  theme: ThemeMode;
  onToggleTheme: () => void;
  boardId: string;
  onReturnToSelector: () => void;
}) {
  return (
    <WithSkiaWeb
      getComponent={() => import('./Board')}
      componentProps={props}
      fallback={
        <Text
          style={{
            color: props.theme === 'dark' ? '#ccc' : '#444',
            backgroundColor: props.theme === 'dark' ? '#1e1e1e' : '#f4f6f8',
            padding: 20,
          }}
        >
          Cargando lienzo…
        </Text>
      }
    />
  );
}
