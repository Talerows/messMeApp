// Almacenamiento en el navegador (IndexedDB).
import type {
  BoardCollection,
  BoardRecord,
  SavedBoard,
  ThemePreference,
} from './types';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('tablero-ref', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('data');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest<T>) {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction('data', mode);
    const req = op(tx.objectStore('data'));
    tx.oncomplete = () => {
      db.close();
      resolve(req.result);
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function importImage(uri: string, id: string): Promise<string> {
  const blob = await (await fetch(uri)).blob();
  await run('readwrite', (s) => s.put(blob, id));
  return id;
}

export async function resolveUri(key: string): Promise<string> {
  const blob = await run<Blob | undefined>('readonly', (s) => s.get(key));
  return blob ? URL.createObjectURL(blob) : '';
}

export async function deleteImage(key: string): Promise<void> {
  await run('readwrite', (s) => s.delete(key));
}

export async function loadBoard(): Promise<SavedBoard | null> {
  return (await run<SavedBoard | undefined>('readonly', (s) => s.get('board'))) ?? null;
}

export async function saveBoard(board: SavedBoard): Promise<void> {
  await run('readwrite', (s) => s.put(board, 'board'));
}

export async function loadBoardCollection(): Promise<BoardCollection> {
  const stored = await run<BoardCollection | undefined>(
    'readonly',
    (s) => s.get('boards'),
  );
  if (stored) return stored;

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
  await run('readwrite', (s) => s.put(collection, 'boards'));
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
  const stored = await run<Partial<ThemePreference> | undefined>(
    'readonly',
    (s) => s.get('theme'),
  );
  return stored?.mode === 'light' || stored?.mode === 'dark'
    ? { mode: stored.mode }
    : { mode: 'dark' };
}

export async function saveThemePreference(preference: ThemePreference): Promise<void> {
  await run('readwrite', (s) => s.put(preference, 'theme'));
}
