import { Canvas, Circle, Group, Rect } from '@shopify/react-native-skia';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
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
import ImageNode from './ImageNode';
import * as storage from './storage';
import type { BoardImage, Camera, ThemeMode } from './types';

const ACCENT = '#4da3ff';

type Drag =
  | { kind: 'camera'; start: Camera }
  | { kind: 'move'; start: BoardImage }
  | { kind: 'resize'; start: BoardImage; sx: number; sy: number };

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
}) {
  const { theme, onToggleTheme } = props;
  const palette =
    theme === 'dark'
      ? {
          root: '#1e1e1e',
          canvas: '#1e1e1e',
          empty: '#888',
          error: '#ff8a80',
          toolbar: '#2a2a2a',
          button: '#3a3a3a',
          label: '#fff',
        }
      : {
          root: '#f4f6f8',
          canvas: '#ffffff',
          empty: '#777',
          error: '#b3261e',
          toolbar: '#e7eaee',
          button: '#dfe3e8',
          label: '#202124',
        };
  const [images, setImages] = useState<BoardImage[]>([]);
  const [camera, setCamera] = useState<Camera>({ x: 0, y: 0, scale: 1 });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [allGray, setAllGray] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const size = useRef({ width: 0, height: 0 });
  const canvasRef = useRef<ViewInstance | null>(null);
  const gestureState = useRef<GestureState>({
    down: { x: 0, y: 0 },
    drag: null,
    pinching: false,
    lastScale: 1,
    lastFocus: { x: 0, y: 0 },
    pinchTarget: null,
  });

  // Los gestos leen siempre el estado más reciente desde esta referencia.
  const latest = useRef({ images, camera, selectedId });
  latest.current = { images, camera, selectedId };

  // Abrir el tablero guardado.
  useEffect(() => {
    (async () => {
      try {
        const saved = await storage.loadBoard();
        if (saved) {
          const loaded = await Promise.all(
            saved.images.map(async (i) => ({ ...i, uri: await storage.resolveUri(i.key) })),
          );
          setImages(loaded);
          setCamera(saved.camera);
        }
        setReady(true);
      } catch (e) {
        // Sin "ready" no se guarda, para no sobrescribir el tablero.
        setError(`No se pudo abrir el tablero: ${String(e)}`);
      }
    })();
  }, []);

  // Guardado automático.
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      storage
        .saveBoard({ images: images.map(({ uri, ...rest }) => rest), camera })
        .catch((e) => setError(`No se pudo guardar: ${String(e)}`));
    }, 400);
    return () => clearTimeout(timer);
  }, [images, camera, ready]);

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
    // La imagen seleccionada pasa al frente.
    setImages((list) => {
      const item = list.find((i) => i.id === id);
      return item ? [...list.filter((i) => i.id !== id), item] : list;
    });
  };

  const gesture = useMemo(() => {
    const tap = Gesture.Tap()
      .runOnJS(true)
      .mouseButton(MouseButton.LEFT)
      .onEnd((e, success) => {
        if (!success) return;
        const { images, camera } = latest.current;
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
        const { images, camera, selectedId } = latest.current;
        const p = toWorld(state.down, camera);
        const selected = images.find((i) => i.id === selectedId);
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

    // Dos dedos: sobre la imagen seleccionada la escala; fuera, hace zoom.
    const pinch = Gesture.Pinch()
      .runOnJS(true)
      .onStart((e) => {
        const state = gestureState.current;
        state.pinching = true;
        state.drag = null;
        state.lastScale = 1;
        state.lastFocus = { x: e.focalX, y: e.focalY };
        const { images, camera, selectedId } = latest.current;
        const selected = images.find((i) => i.id === selectedId);
        state.pinchTarget =
          selected && contains(selected, toWorld(state.lastFocus, camera)) ? selected.id : null;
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
        });
      }
      setImages((list) => [...list, ...added]);
    } catch (e) {
      setError(`No se pudo agregar la imagen: ${String(e)}`);
    }
  };

  const selected = images.find((i) => i.id === selectedId);

  const remove = () => {
    if (!selected) return;
    setImages((list) => list.filter((i) => i.id !== selected.id));
    setSelectedId(null);
    storage.deleteImage(selected.key).catch((e) => setError(`No se pudo borrar: ${String(e)}`));
  };

  return (
    <View style={[styles.root, { backgroundColor: palette.root }]}>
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
              {images.map((item) => (
                <ImageNode key={item.id} item={item} forceGray={allGray} />
              ))}
              {selected && (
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
              )}
            </Group>
          </Canvas>
          {ready && images.length === 0 && (
            <Text style={[styles.empty, { color: palette.empty }]}>Toca “Agregar” para poner tus referencias.</Text>
          )}
        </View>
      </GestureDetector>

      {error !== '' && <Text style={[styles.error, { color: palette.error }]}>{error}</Text>}

      <View style={[styles.toolbar, { backgroundColor: palette.toolbar }]}>
        <ScrollView
          horizontal
          style={styles.toolbarScroll}
          contentContainerStyle={styles.toolbarContent}
        >
          <Button label="＋ Agregar" onPress={addImages} disabled={!ready} palette={palette} />
          <Button
            label="Centrar"
            onPress={() => setCamera(fitAll(images, size.current.width, size.current.height))}
            palette={palette}
          />
          <Button
            label="Todo en grises"
            active={allGray}
            onPress={() => setAllGray((v) => !v)}
            palette={palette}
          />
          {selected && (
            <>
              <Button
                label="Espejo ↔"
                active={selected.flipX}
                onPress={() => replace({ ...selected, flipX: !selected.flipX })}
                palette={palette}
              />
              <Button
                label="Espejo ↕"
                active={selected.flipY}
                onPress={() => replace({ ...selected, flipY: !selected.flipY })}
                palette={palette}
              />
              <Button
                label="Grises"
                active={selected.gray}
                onPress={() => replace({ ...selected, gray: !selected.gray })}
                palette={palette}
              />
              <Button label="Borrar" onPress={remove} palette={palette} />
            </>
          )}
        </ScrollView>
        <View style={styles.themeControl}>
          <Text style={[styles.themeLabel, { color: palette.label }]}>Oscuro</Text>
          <Switch
            value={theme === 'dark'}
            onValueChange={onToggleTheme}
            trackColor={{
              false: '#d0d4d8',
              true: '#2563a8',
            }}
            thumbColor="#fff"
          />
        </View>
      </View>
    </View>
  );
}

function Button(props: {
  label: string;
  onPress: () => void;
  active?: boolean;
  disabled?: boolean;
  palette: {
    button: string;
    label: string;
  };
}) {
  return (
    <Pressable
      onPress={props.onPress}
      disabled={props.disabled}
      style={[
        styles.button,
        { backgroundColor: props.palette.button },
        props.active && styles.active,
        props.disabled && styles.disabled,
      ]}
    >
      <Text style={[styles.label, { color: props.palette.label }]}>{props.label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#1e1e1e' },
  canvas: { flex: 1, overflow: 'hidden' },
  empty: { color: '#888', textAlign: 'center', marginTop: 80 },
  error: { color: '#ff8a80', padding: 8 },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    flexGrow: 0,
    paddingRight: 8,
    backgroundColor: '#2a2a2a',
  },
  toolbarScroll: { flex: 1 },
  toolbarContent: { padding: 8, gap: 8 },
  button: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8, backgroundColor: '#3a3a3a' },
  active: { backgroundColor: '#2563a8' },
  disabled: { opacity: 0.4 },
  label: { color: '#fff' },
  themeControl: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  themeLabel: {
    fontSize: 14,
  },
});
