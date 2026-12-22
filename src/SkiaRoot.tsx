// Android e iOS: Skia ya viene incluido en la app.
import Board from './Board';
import type { ThemeMode } from './types';

export default function SkiaRoot(props: {
  theme: ThemeMode;
  onToggleTheme: () => void;
  boardId: string;
  onReturnToSelector: () => void;
}) {
  return <Board {...props} />;
}
