import { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import * as storage from './storage';
import type { BoardCollection, BoardRecord, ThemeMode } from './types';

type BoardSelectorProps = {
  theme: ThemeMode;
  onOpenBoard: (id: string) => void;
};

export default function BoardSelector({ theme, onOpenBoard }: BoardSelectorProps) {
  const [collection, setCollection] = useState<BoardCollection>({ boards: [] });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [deleting, setDeleting] = useState<BoardRecord | null>(null);
  const [error, setError] = useState('');

  const palette =
    theme === 'dark'
      ? { root: '#1e1e1e', card: '#2a2a2a', field: '#353535', text: '#fff', muted: '#aaa', border: '#484848', danger: '#ff8a80' }
      : { root: '#f4f6f8', card: '#fff', field: '#fff', text: '#202124', muted: '#667085', border: '#d0d5dd', danger: '#b3261e' };

  const refresh = async () => {
    try {
      setCollection(await storage.loadBoardCollection());
      setError('');
    } catch (e) {
      setError(`No se pudo cargar los tableros: ${String(e)}`);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  const createBoard = async () => {
    const now = Date.now();
    let nameNumber = collection.boards.length + 1;
    const names = new Set(collection.boards.map((board) => board.name));
    while (names.has(`Tablero ${nameNumber}`)) nameNumber += 1;

    const record: BoardRecord = {
      id: storage.generateBoardId(),
      name: `Tablero ${nameNumber}`,
      createdAt: now,
      modifiedAt: now,
      board: { images: [], camera: { x: 0, y: 0, scale: 1 } },
    };

    try {
      await storage.addBoard(record);
      await refresh();
      onOpenBoard(record.id);
    } catch (e) {
      setError(`No se pudo crear el tablero: ${String(e)}`);
    }
  };

  const startRename = (board: BoardRecord) => {
    setEditingId(board.id);
    setEditingName(board.name);
  };

  const saveRename = async (id: string) => {
    const name = editingName.trim();
    if (!name) {
      setError('El nombre del tablero no puede estar vacío.');
      return;
    }
    try {
      await storage.renameBoard(id, name);
      setEditingId(null);
      await refresh();
    } catch (e) {
      setError(`No se pudo renombrar el tablero: ${String(e)}`);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    const boardToDelete = deleting;
    try {
      const remaining = (await storage.loadBoardCollection()).boards.filter(
        (board) => board.id !== boardToDelete.id,
      );
      const remainingKeys = new Set(
        remaining.flatMap((board) => board.board.images.map((image) => image.key)),
      );

      await storage.deleteBoard(boardToDelete.id);
      await Promise.all(
        boardToDelete.board.images
          .map((image) => image.key)
          .filter((key, index, keys) => keys.indexOf(key) === index)
          .filter((key) => !remainingKeys.has(key))
          .map((key) => storage.deleteImage(key)),
      );

      setDeleting(null);
      await refresh();
    } catch (e) {
      setDeleting(null);
      setError(`No se pudo eliminar el tablero: ${String(e)}`);
    }
  };

  const sorted = [...collection.boards].sort((a, b) => b.modifiedAt - a.modifiedAt);

  return (
    <View style={[styles.root, { backgroundColor: palette.root }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: palette.text }]}>Tableros</Text>
        <Pressable style={[styles.createButton, { backgroundColor: '#2563a8' }]} onPress={createBoard}>
          <Plus size={20} color="#fff" />
          <Text style={styles.createLabel}>Crear tablero</Text>
        </Pressable>
      </View>

      {!!error && <Text style={[styles.error, { color: palette.danger }]}>{error}</Text>}

      {sorted.length === 0 ? (
        <View style={[styles.empty, { borderColor: palette.border }]}>
          <Text style={[styles.emptyTitle, { color: palette.text }]}>No hay tableros</Text>
          <Text style={[styles.emptyText, { color: palette.muted }]}>
            Crea uno para comenzar.
          </Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {sorted.map((board) => (
            <View
              key={board.id}
              style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}
            >
              {editingId === board.id ? (
                <View style={styles.editRow}>
                  <TextInput
                    value={editingName}
                    onChangeText={setEditingName}
                    autoFocus
                    style={[
                      styles.input,
                      { color: palette.text, backgroundColor: palette.field, borderColor: palette.border },
                    ]}
                  />
                  <Pressable style={styles.saveButton} onPress={() => saveRename(board.id)}>
                    <Text style={styles.saveLabel}>Guardar</Text>
                  </Pressable>
                  <Pressable onPress={() => setEditingId(null)}>
                    <Text style={[styles.cancelLabel, { color: palette.muted }]}>Cancelar</Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable style={styles.boardInfo} onPress={() => onOpenBoard(board.id)}>
                  <Text style={[styles.boardName, { color: palette.text }]}>{board.name}</Text>
                  <Text style={[styles.boardDate, { color: palette.muted }]}>
                    Modificado {new Date(board.modifiedAt).toLocaleString()}
                  </Text>
                </Pressable>
              )}
              {editingId !== board.id && (
                <View style={styles.actions}>
                  <Pressable
                    accessibilityLabel={`Renombrar ${board.name}`}
                    style={styles.iconButton}
                    onPress={() => startRename(board)}
                  >
                    <Pencil size={20} color={palette.text} />
                  </Pressable>
                  <Pressable
                    accessibilityLabel={`Eliminar ${board.name}`}
                    style={styles.iconButton}
                    onPress={() => setDeleting(board)}
                  >
                    <Trash2 size={20} color={palette.danger} />
                  </Pressable>
                </View>
              )}
            </View>
          ))}
        </ScrollView>
      )}

      <Modal visible={deleting !== null} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.dialog,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <Text style={[styles.dialogTitle, { color: palette.text }]}>Eliminar tablero</Text>
            <Text style={[styles.dialogText, { color: palette.muted }]}>
              ¿Eliminar “{deleting?.name}”? Esta acción no se puede deshacer.
            </Text>
            <View style={styles.dialogActions}>
              <Pressable style={styles.dialogCancel} onPress={() => setDeleting(null)}>
                <Text style={{ color: palette.text }}>Cancelar</Text>
              </Pressable>
              <Pressable style={styles.dialogDelete} onPress={confirmDelete}>
                <Text style={{ color: '#fff' }}>Eliminar</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, padding: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16 },
  title: { fontSize: 24, fontWeight: '700' },
  createButton: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8 },
  createLabel: { color: '#fff', fontWeight: '600' },
  error: { marginBottom: 12 },
  list: { gap: 10, paddingBottom: 16 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 12, borderStyle: 'dashed' },
  emptyTitle: { fontSize: 18, fontWeight: '700', marginBottom: 4 },
  emptyText: { fontSize: 14 },
  card: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 10, padding: 12 },
  boardInfo: { flex: 1, paddingVertical: 4 },
  boardName: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
  boardDate: { fontSize: 12 },
  actions: { flexDirection: 'row', gap: 4 },
  iconButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  editRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { flex: 1, height: 40, borderWidth: 1, borderRadius: 8, paddingHorizontal: 10 },
  saveButton: { paddingHorizontal: 12, paddingVertical: 9, backgroundColor: '#2563a8', borderRadius: 8 },
  saveLabel: { color: '#fff', fontWeight: '600' },
  cancelLabel: { paddingHorizontal: 4 },
  modalBackdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.45)', padding: 24 },
  dialog: { width: '100%', maxWidth: 420, borderWidth: 1, borderRadius: 12, padding: 20 },
  dialogTitle: { fontSize: 18, fontWeight: '700', marginBottom: 8 },
  dialogText: { lineHeight: 20 },
  dialogActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 20 },
  dialogCancel: { paddingHorizontal: 14, paddingVertical: 10 },
  dialogDelete: { backgroundColor: '#b3261e', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8 },
});
