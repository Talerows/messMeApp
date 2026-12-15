// Almacenamiento en el navegador (IndexedDB).
import type { SavedBoard, ThemePreference } from './types';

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
