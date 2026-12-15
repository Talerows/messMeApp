// Almacenamiento en Android e iOS.
import { Directory, File, Paths } from 'expo-file-system';
import type { SavedBoard, ThemePreference } from './types';

const imagesDir = () => {
  const dir = new Directory(Paths.document, 'images');
  dir.create({ intermediates: true, idempotent: true });
  return dir;
};
const boardFile = () => new File(Paths.document, 'board.json');
const themeFile = () => new File(Paths.document, 'theme.json');

/** Copia la imagen elegida, porque la original está en una caché temporal. */
export async function importImage(uri: string, id: string): Promise<string> {
  const ext = /\.(jpe?g|png|webp|gif|bmp)$/i.exec(uri)?.[0] ?? '.jpg';
  const key = `${id}${ext}`;
  await new File(uri).copy(new File(imagesDir(), key));
  return key;
}

export async function resolveUri(key: string): Promise<string> {
  return new File(imagesDir(), key).uri;
}

export async function deleteImage(key: string): Promise<void> {
  const file = new File(imagesDir(), key);
  if (file.exists) file.delete();
}

export async function loadBoard(): Promise<SavedBoard | null> {
  const file = boardFile();
  return file.exists ? (JSON.parse(await file.text()) as SavedBoard) : null;
}

export async function saveBoard(board: SavedBoard): Promise<void> {
  const file = boardFile();
  if (!file.exists) file.create();
  file.write(JSON.stringify(board));
}

export async function loadThemePreference(): Promise<ThemePreference> {
  const file = themeFile();
  if (!file.exists) return { mode: 'dark' };

  let stored: Partial<ThemePreference>;
  try {
    stored = JSON.parse(await file.text()) as Partial<ThemePreference>;
  } catch (error) {
    if (error instanceof SyntaxError) return { mode: 'dark' };
    throw error;
  }
  return stored.mode === 'light' || stored.mode === 'dark'
    ? { mode: stored.mode }
    : { mode: 'dark' };
}

export async function saveThemePreference(preference: ThemePreference): Promise<void> {
  const file = themeFile();
  if (!file.exists) file.create();
  file.write(JSON.stringify(preference));
}
