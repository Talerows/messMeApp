// Almacenamiento en Android e iOS.
import { Directory, File, Paths } from 'expo-file-system';
import type {
  BoardCollection,
  BoardRecord,
  SavedBoard,
  ThemePreference,
} from './types';

const imagesDir = () => {
  const dir = new Directory(Paths.document, 'images');
  dir.create({ intermediates: true, idempotent: true });
  return dir;
};
const boardFile = () => new File(Paths.document, 'board.json');
const boardsFile = () => new File(Paths.document, 'boards.json');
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

export async function loadBoardCollection(): Promise<BoardCollection> {
  const file = boardsFile();
  if (file.exists) {
    return JSON.parse(await file.text()) as BoardCollection;
  }

  const legacy = await loadBoard();
  if (!legacy) return { boards: [] };

  const now = Date.now();
  const collection: BoardCollection = {
    boards: [{
      id: generateBoardId(),
      name: 'Tablero 1',
      createdAt: now,
      modifiedAt: now,
      board: legacy,
    }],
  };
  await saveBoardCollection(collection);
  return collection;
}

export async function saveBoardCollection(collection: BoardCollection): Promise<void> {
  const file = boardsFile();
  if (!file.exists) file.create();
  file.write(JSON.stringify(collection));
}

export async function loadBoardById(id: string): Promise<SavedBoard | null> {
  const collection = await loadBoardCollection();
  return collection.boards.find((board) => board.id === id)?.board ?? null;
}

export async function saveBoardById(
  id: string,
  board: SavedBoard,
  updateModifiedAt = true,
): Promise<void> {
  const collection = await loadBoardCollection();
  const record = collection.boards.find((item) => item.id === id);
  if (!record) throw new Error(`No existe el tablero ${id}`);
  record.board = board;
  if (updateModifiedAt) record.modifiedAt = Date.now();
  await saveBoardCollection(collection);
}

export async function addBoard(record: BoardRecord): Promise<void> {
  const collection = await loadBoardCollection();
  if (collection.boards.some((item) => item.id === record.id)) {
    throw new Error(`Ya existe el tablero ${record.id}`);
  }
  collection.boards.push(record);
  await saveBoardCollection(collection);
}

export async function renameBoard(id: string, name: string): Promise<void> {
  const collection = await loadBoardCollection();
  const record = collection.boards.find((item) => item.id === id);
  if (!record) throw new Error(`No existe el tablero ${id}`);
  record.name = name;
  await saveBoardCollection(collection);
}

export async function deleteBoard(id: string): Promise<void> {
  const collection = await loadBoardCollection();
  const record = collection.boards.find((item) => item.id === id);
  if (!record) return;
  collection.boards = collection.boards.filter((item) => item.id !== id);
  await saveBoardCollection(collection);
}

export function generateBoardId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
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
