export type ImageCrop = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type BoardImage = {
  id: string;
  /** Nombre de la copia guardada por la app. */
  key: string;
  /** Dirección para dibujarla; se calcula al abrir y no se guarda. */
  uri: string;
  /** Centro de la imagen, en coordenadas del lienzo. */
  x: number;
  y: number;
  width: number;
  height: number;
  flipX: boolean;
  flipY: boolean;
  gray: boolean;
  alwaysOnTop: boolean;
  /** Región visible normalizada respecto a la imagen fuente original. */
  crop?: ImageCrop;
};

/** pantalla = lienzo * scale + (x, y) */
export type Camera = { x: number; y: number; scale: number };

export type ThemeMode = 'light' | 'dark';

export type ThemePreference = {
  mode: ThemeMode;
};

export type SavedBoard = {
  images: Omit<BoardImage, 'uri'>[];
  camera: Camera;
};

export type BoardRecord = {
  id: string;
  name: string;
  createdAt: number;
  modifiedAt: number;
  board: SavedBoard;
};

export type BoardCollection = {
  boards: BoardRecord[];
};
