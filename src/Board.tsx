import { Canvas, Circle, Group, Rect } from '@shopify/react-native-skia';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import type { ViewInstance } from 'react-native';
import { Gesture, GestureDetector, MouseButton } from 'react-native-gesture-handler';
import {
  contains,
  corners,
  fitAll,
  hitTest,
  resizeFromCorner,
  scaleImage,
  snapImageToEdges,
  toWorld,
  zoomAt,
} from './geometry';
import BoardToolbar from './BoardToolbar';
import { CropImageLayer, CropSelectionOverlay, useCropEditor } from './CropEditor';
import ImageNode from './ImageNode';
import * as storage from './storage';
import type { CropDrag } from './CropEditor';
import type { BoardImage, Camera, ThemeMode } from './types';

const ACCENT = '#4da3ff';

type Drag =
  | { kind: 'camera'; start: Camera }
  | { kind: 'move'; start: BoardImage }
  | { kind: 'resize'; start: BoardImage; sx: number; sy: number }
  | CropDrag;

type Point = { x: number; y: number };

type GestureState = {
  down: Point;
  drag: Drag | null;
  pinching: boolean;
  lastScale: number;
  lastFocus: Point;
  pinchTarget: string | null;
};

export default function Board(props: {
  theme: ThemeMode;
  onToggleTheme: () => void;
  boardId: string;
  onReturnToSelector: () => void;
}) {
  const { theme, onToggleTheme, boardId } = props;
  const palette =
    theme === 'dark'
      ? {
          root: '#1e1e1e',
          canvas: '#1e1e1e',
          empty: '#888',
          error: '#ff8a80',
          toolbar: 'rgba(42, 42, 42, 0.60)',
          button: '#3a3a3a',
          label: '#fff',
        }
      : {
          root: '#f4f6f8',
          canvas: '#ffffff',
          empty: '#777',
          error: '#b3261e',
          toolbar: 'rgba(231, 234, 238, 0.60)',
          button: '#dfe3e8',
          label: '#202124',
        };
  const [images, setImages] = useState<BoardImage[]>([]);
  const [camera, setCamera] = useState<Camera>({ x: 0, y: 0, scale: 1 });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const crop = useCropEditor();
  const cropMode = crop.active;
  const [boardOnly, setBoardOnly] = useState(false);
  const [allGray, setAllGray] = useState(false);
  const [ready, setReady] = useState(false);
  const [contentDirty, setContentDirty] = useState(false);
  const [error, setError] = useState('');
  const size = useRef({ width: 0, height: 0 });
  const canvasRef = useRef<ViewInstance | null>(null);
  const suppressContentSave = useRef(false);
  const gestureState = useRef<GestureState>({
    down: { x: 0, y: 0 },
    drag: null,
    pinching: false,
    lastScale: 1,
    lastFocus: { x: 0, y: 0 },
    pinchTarget: null,
  });

  // Los gestos leen siempre el estado más reciente desde esta referencia.
  const latest = useRef({ images, camera, selectedId, boardOnly, cropMode });
  latest.current = { images, camera, selectedId, boardOnly, cropMode };

  // Abrir el tablero guardado.
  useEffect(() => {
    (async () => {
      suppressContentSave.current = true;
      setReady(false);
      setImages([]);
      setCamera({ x: 0, y: 0, scale: 1 });
      setSelectedId(null);
      crop.reset();
      try {
        const saved = await storage.loadBoardById(boardId);
        if (saved) {
          const loaded = await Promise.all(
            saved.images.map(async (i) => ({
              ...i,
              alwaysOnTop: i.alwaysOnTop ?? false,
              uri: await storage.resolveUri(i.key),
            })),
          );
          setImages([
            ...loaded.filter((i) => !i.alwaysOnTop),
            ...loaded.filter((i) => i.alwaysOnTop),
          ]);
          setCamera(saved.camera);
        }
        setReady(true);
      } catch (e) {
        // Sin "ready" no se guarda, para no sobrescribir el tablero.
        setError(`No se pudo abrir el tablero: ${String(e)}`);
      }
    })();
  }, [boardId, crop.reset]);

  // Guardado automático del contenido.
  useEffect(() => {
    if (!ready) return;
    if (suppressContentSave.current) {
      suppressContentSave.current = false;
      return;
    }
    setContentDirty(true);
    const timer = setTimeout(() => {
      storage
        .saveBoardById(
          boardId,
          { images: images.map(({ uri, ...rest }) => rest), camera },
          true,
        )
        .then(() => setContentDirty(false))
        .catch((e) => setError(`No se pudo guardar: ${String(e)}`));
    }, 400);
    return () => clearTimeout(timer);
  }, [images, ready, boardId]);

  // Guardar cámara no cuenta como modificación del contenido.
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      storage
        .saveBoardById(
          boardId,
          { images: images.map(({ uri, ...rest }) => rest), camera },
          false,
        )
        .catch((e) => setError(`No se pudo guardar: ${String(e)}`));
    }, 400);
    return () => clearTimeout(timer);
  }, [camera, ready, boardId]);

  // Web: zoom con la rueda del mouse.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = canvasRef.current as unknown as HTMLElement | null;
    if (!node) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const box = node.getBoundingClientRect();
      const focus = { x: e.clientX - box.left, y: e.clientY - box.top };
      setCamera((c) => zoomAt(c, focus, Math.exp(-e.deltaY * 0.0015)));
    };
    const onContextMenu = (e: MouseEvent) => e.preventDefault();
    node.addEventListener('wheel', onWheel, { passive: false });
    node.addEventListener('contextmenu', onContextMenu);
    return () => {
      node.removeEventListener('wheel', onWheel);
      node.removeEventListener('contextmenu', onContextMenu);
    };
  }, []);

  const replace = (next: BoardImage) =>
    setImages((list) => list.map((i) => (i.id === next.id ? next : i)));

  const select = (id: string) => {
    setSelectedId(id);
    setImages((list) => {
      const item = list.find((i) => i.id === id);
      if (!item) return list;

      const normals = list.filter((i) => i.id !== id && !i.alwaysOnTop);
      const pinned = list.filter((i) => i.id !== id && i.alwaysOnTop);
      return item.alwaysOnTop
        ? [...normals, ...pinned, item]
        : [...normals, item, ...pinned];
    });
  };

  const toggleAlwaysOnTop = () => {
    if (!selected) return;
    setImages((list) => {
      const toggled = list.map((i) =>
        i.id === selected.id ? { ...i, alwaysOnTop: !i.alwaysOnTop } : i,
      );
      const item = toggled.find((i) => i.id === selected.id);
      if (!item) return list;

      const normals = toggled.filter((i) => i.id !== selected.id && !i.alwaysOnTop);
      const pinned = toggled.filter((i) => i.id !== selected.id && i.alwaysOnTop);
      return item.alwaysOnTop
        ? [...normals, ...pinned, item]
        : [...normals, item, ...pinned];
    });
  };

  const gesture = useMemo(() => {
    const tap = Gesture.Tap()
      .runOnJS(true)
      .mouseButton(MouseButton.LEFT)
      .onEnd((e, success) => {
        if (!success) return;
        const { images, camera, boardOnly, cropMode } = latest.current;
        if (boardOnly || cropMode) return;
        const hit = hitTest(images, toWorld(e, camera));
        if (hit) select(hit.id);
        else setSelectedId(null);
      });

    const pan = Gesture.Pan()
      .runOnJS(true)
      .mouseButton(MouseButton.LEFT)
      .maxPointers(1)
      .minDistance(4)
      .onBegin((e) => {
        gestureState.current.down = { x: e.x, y: e.y };
        gestureState.current.drag = null;
      })
      .onStart(() => {
        const state = gestureState.current;
        if (state.pinching) return;
        const { images, camera, selectedId, boardOnly, cropMode } = latest.current;
        if (boardOnly) {
          state.drag = { kind: 'camera', start: camera };
          return;
        }
        const p = toWorld(state.down, camera);
        const selected = images.find((i) => i.id === selectedId);
        if (cropMode && selected) {
          const cropDrag = crop.startDrag(selected, p, camera.scale);
          if (cropDrag) {
            state.drag = cropDrag;
            return;
          }
          state.drag = { kind: 'camera', start: camera };
          return;
        }
        const corner =
          selected &&
          corners(selected).find((c) => Math.hypot(c.x - p.x, c.y - p.y) <= 24 / camera.scale);
        if (selected && corner) {
          state.drag = { kind: 'resize', start: selected, sx: corner.sx, sy: corner.sy };
          return;
        }
        const hit = hitTest(images, p);
        if (hit) {
          select(hit.id);
          state.drag = { kind: 'move', start: hit };
        } else {
          state.drag = { kind: 'camera', start: camera };
        }
      })
      .onUpdate((e) => {
        const state = gestureState.current;
        const { drag } = state;
        if (!drag || state.pinching) return;
        const { camera } = latest.current;
        const dx = e.translationX;
        const dy = e.translationY;
        if (drag.kind === 'camera') {
          setCamera({ ...drag.start, x: drag.start.x + dx, y: drag.start.y + dy });
        } else if (drag.kind === 'crop-move' || drag.kind === 'crop-resize') {
          const selected = latest.current.images.find(
            (image) => image.id === latest.current.selectedId,
          );
          if (!selected) return;
          crop.updateDrag(
            selected,
            drag,
            toWorld({ x: state.down.x + dx, y: state.down.y + dy }, camera),
          );
        } else if (drag.kind === 'move') {
          const moved = {
            ...drag.start,
            x: drag.start.x + dx / camera.scale,
            y: drag.start.y + dy / camera.scale,
          };
          replace(snapImageToEdges(moved, latest.current.images, 8 / camera.scale));
        } else {
          replace(
            resizeFromCorner(
              drag.start,
              drag.sx,
              drag.sy,
              toWorld({ x: state.down.x + dx, y: state.down.y + dy }, camera),
            ),
          );
        }
      });

    const rightPan = Gesture.Pan()
      .runOnJS(true)
      .mouseButton(MouseButton.RIGHT)
      .enabled(Platform.OS === 'web')
      .maxPointers(1)
      .minDistance(4)
      .onStart(() => {
        gestureState.current.drag = { kind: 'camera', start: latest.current.camera };
      })
      .onUpdate((e) => {
        const drag = gestureState.current.drag;
        if (!drag || drag.kind !== 'camera') return;
        setCamera({
          ...drag.start,
          x: drag.start.x + e.translationX,
          y: drag.start.y + e.translationY,
        });
      })
      .onFinalize(() => {
        gestureState.current.drag = null;
      });

    // En modo Crop o tablero, los dos dedos controlan la cámara.
    const pinch = Gesture.Pinch()
      .runOnJS(true)
      .onStart((e) => {
        const state = gestureState.current;
        state.pinching = true;
        state.drag = null;
        state.lastScale = 1;
        state.lastFocus = { x: e.focalX, y: e.focalY };
        const { images, camera, selectedId, boardOnly, cropMode } = latest.current;
        const selected = images.find((i) => i.id === selectedId);
        state.pinchTarget =
          !boardOnly &&
          !cropMode &&
          selected &&
          contains(selected, toWorld(state.lastFocus, camera))
            ? selected.id
            : null;
      })
      .onUpdate((e) => {
        if (e.numberOfPointers < 2) return;
        const state = gestureState.current;
        const factor = e.scale / state.lastScale;
        const focus = { x: e.focalX, y: e.focalY };
        const dx = focus.x - state.lastFocus.x;
        const dy = focus.y - state.lastFocus.y;
        state.lastScale = e.scale;
        state.lastFocus = focus;
        if (state.pinchTarget) {
          const id = state.pinchTarget;
          setImages((list) => list.map((i) => (i.id === id ? scaleImage(i, factor) : i)));
        } else {
          setCamera((c) => {
            const z = zoomAt(c, focus, factor);
            return { ...z, x: z.x + dx, y: z.y + dy };
          });
        }
      })
      .onFinalize(() => {
        gestureState.current.pinching = false;
      });

    return Gesture.Race(tap, Gesture.Simultaneous(pan, rightPan, pinch));
  }, []);

  const addImages = async () => {
    setError('');
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        quality: 1,
      });
      if (result.canceled) return;
      const { camera } = latest.current;
      const center = toWorld({ x: size.current.width / 2, y: size.current.height / 2 }, camera);
      const added: BoardImage[] = [];
      for (const [index, asset] of result.assets.entries()) {
        const id = `${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`;
        const key = await storage.importImage(asset.uri, id);
        // Tamaño inicial: lado mayor de 220 puntos en pantalla.
        const ratio = 220 / Math.max(asset.width, asset.height) / camera.scale;
        added.push({
          id,
          key,
          uri: await storage.resolveUri(key),
          x: center.x + (index * 24) / camera.scale,
          y: center.y + (index * 24) / camera.scale,
          width: asset.width * ratio,
          height: asset.height * ratio,
          flipX: false,
          flipY: false,
          gray: false,
          alwaysOnTop: false,
        });
      }
      setImages((list) => [
        ...list.filter((i) => !i.alwaysOnTop),
        ...added,
        ...list.filter((i) => i.alwaysOnTop),
      ]);
    } catch (e) {
      setError(`No se pudo agregar la imagen: ${String(e)}`);
    }
  };

  const selected = images.find((i) => i.id === selectedId);

  const remove = () => {
    if (!selected) return;
    if (cropMode) return;
    setImages((list) => list.filter((i) => i.id !== selected.id));
    setSelectedId(null);
    storage.deleteImage(selected.key).catch((e) => setError(`No se pudo borrar: ${String(e)}`));
  };

  const toggleCrop = () => {
    if (!selected) return;
    if (cropMode) {
      replace(crop.apply(selected));
    } else {
      crop.enter(selected);
    }
  };

  const toggleBoardOnly = () => {
    if (cropMode) return;
    if (boardOnly) {
      setBoardOnly(false);
    } else {
      setSelectedId(null);
      setBoardOnly(true);
    }
  };

  const returnToSelector = async () => {
    setError('');
    try {
      await storage.saveBoardById(
        boardId,
        { images: images.map(({ uri, ...rest }) => rest), camera },
        contentDirty,
      );
      setContentDirty(false);
      props.onReturnToSelector();
    } catch (e) {
      setError(`No se pudo guardar antes de salir: ${String(e)}`);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: palette.root }]}>
      <View style={styles.boardArea}>
        <GestureDetector gesture={gesture}>
          <View
            ref={canvasRef}
            style={[styles.canvas, { backgroundColor: palette.canvas }]}
            collapsable={false}
            onLayout={(e) => {
              size.current = e.nativeEvent.layout;
            }}
          >
            <Canvas style={StyleSheet.absoluteFill}>
              <Group
                transform={[
                  { translateX: camera.x },
                  { translateY: camera.y },
                  { scale: camera.scale },
                ]}
              >
                {images.map((item) =>
                  item.id === selectedId ? (
                    <CropImageLayer
                      key={item.id}
                      image={item}
                      active={cropMode}
                      forceGray={allGray}
                    />
                  ) : (
                    <ImageNode key={item.id} item={item} forceGray={allGray} />
                  ),
                )}
                {cropMode && selected ? (
                  <CropSelectionOverlay
                    image={crop.previewImage(selected)}
                    selection={crop.selection}
                    cameraScale={camera.scale}
                  />
                ) : selected ? (
                  <>
                    <Rect
                      x={selected.x - selected.width / 2}
                      y={selected.y - selected.height / 2}
                      width={selected.width}
                      height={selected.height}
                      color={ACCENT}
                      style="stroke"
                      strokeWidth={2 / camera.scale}
                    />
                    {corners(selected).map((c) => (
                      <Circle
                        key={`${c.sx},${c.sy}`}
                        cx={c.x}
                        cy={c.y}
                        r={9 / camera.scale}
                        color={ACCENT}
                      />
                    ))}
                  </>
                ) : null}
              </Group>
            </Canvas>
            {ready && images.length === 0 && (
              <Text style={[styles.empty, { color: palette.empty }]}>
                Toca “Agregar” para poner tus referencias.
              </Text>
            )}
          </View>
        </GestureDetector>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={boardOnly ? 'Mostrar controles' : 'Usar solo el tablero'}
          accessibilityState={{ selected: boardOnly }}
          onPress={toggleBoardOnly}
          disabled={cropMode}
          style={[styles.boardModeButton, { backgroundColor: palette.button }]}
        >
          <Text style={{ color: palette.label }}>
            {boardOnly ? 'Mostrar controles' : 'Solo tablero'}
          </Text>
        </Pressable>
        {!boardOnly && (
            <BoardToolbar
              palette={palette}
              canAddImages={ready}
              onAddImages={addImages}
              onCenter={() =>
                setCamera(
                  fitAll(
                    selected ? [selected] : images,
                    size.current.width,
                    size.current.height,
                  ),
                )
              }
              allGray={allGray}
              onToggleAllGray={() => setAllGray((v) => !v)}
              selected={selected}
              onToggleFlipX={() => {
                if (selected) replace({ ...selected, flipX: !selected.flipX });
              }}
              onToggleFlipY={() => {
                if (selected) replace({ ...selected, flipY: !selected.flipY });
              }}
              onToggleSelectedGray={() => {
                if (selected) replace({ ...selected, gray: !selected.gray });
              }}
              onToggleAlwaysOnTop={toggleAlwaysOnTop}
              onRemoveSelected={remove}
              cropMode={cropMode}
              onToggleCrop={toggleCrop}
              theme={theme}
              onToggleTheme={onToggleTheme}
              onReturnToSelector={returnToSelector}
            />
        )}
      </View>

      {error !== '' && <Text style={[styles.error, { color: palette.error }]}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#1e1e1e' },
  boardArea: { flex: 1, position: 'relative' },
  canvas: { flex: 1, overflow: 'hidden' },
  empty: { color: '#888', textAlign: 'center', marginTop: 80 },
  error: { color: '#ff8a80', padding: 8 },
  boardModeButton: {
    position: 'absolute',
    top: 12,
    left: 12,
    zIndex: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
  },
  toolbarOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1,
  },
});
