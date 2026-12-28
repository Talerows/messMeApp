import { Circle, Rect } from '@shopify/react-native-skia';
import { memo, useCallback, useRef, useState } from 'react';
import ImageNode from './ImageNode';
import type { BoardImage, ImageCrop } from './types';

const ACCENT = '#4da3ff';
const FULL_CROP: ImageCrop = { x: 0, y: 0, width: 1, height: 1 };
const MIN_CROP_SIZE = 0.0001;

type Point = { x: number; y: number };

export type CropDrag =
  | { kind: 'crop-move'; start: ImageCrop; down: Point }
  | { kind: 'crop-resize'; start: ImageCrop; sx: number; sy: number };

function cropBounds(image: BoardImage, crop: ImageCrop) {
  return {
    left: image.x - image.width / 2 + crop.x * image.width,
    top: image.y - image.height / 2 + crop.y * image.height,
    right: image.x - image.width / 2 + (crop.x + crop.width) * image.width,
    bottom: image.y - image.height / 2 + (crop.y + crop.height) * image.height,
  };
}

function cropHandles(image: BoardImage, crop: ImageCrop) {
  const bounds = cropBounds(image, crop);
  return [
    { sx: -1, sy: -1, x: bounds.left, y: bounds.top },
    { sx: 1, sy: -1, x: bounds.right, y: bounds.top },
    { sx: -1, sy: 1, x: bounds.left, y: bounds.bottom },
    { sx: 1, sy: 1, x: bounds.right, y: bounds.bottom },
  ];
}

function cropPreviewImage(image: BoardImage): BoardImage {
  const crop = image.crop ?? FULL_CROP;
  const width = image.width / crop.width;
  const height = image.height / crop.height;
  const offsetX = (crop.x + crop.width / 2 - 0.5) * width;
  const offsetY = (crop.y + crop.height / 2 - 0.5) * height;
  return {
    ...image,
    x: image.x - (image.flipX ? -offsetX : offsetX),
    y: image.y - (image.flipY ? -offsetY : offsetY),
    width,
    height,
    crop: FULL_CROP,
  };
}

function currentCropSelection(image: BoardImage): ImageCrop {
  const crop = image.crop ?? FULL_CROP;
  return {
    ...crop,
    x: image.flipX ? 1 - crop.x - crop.width : crop.x,
    y: image.flipY ? 1 - crop.y - crop.height : crop.y,
  };
}

function containsCrop(image: BoardImage, crop: ImageCrop, point: Point): boolean {
  const bounds = cropBounds(image, crop);
  return point.x >= bounds.left && point.x <= bounds.right &&
    point.y >= bounds.top && point.y <= bounds.bottom;
}

function resizeCrop(
  start: ImageCrop,
  sx: number,
  sy: number,
  point: Point,
  image: BoardImage,
): ImageCrop {
  const left = image.x - image.width / 2;
  const top = image.y - image.height / 2;
  const startRight = start.x + start.width;
  const startBottom = start.y + start.height;
  const oppositeX = sx < 0 ? startRight : start.x;
  const oppositeY = sy < 0 ? startBottom : start.y;
  const minWidth = Math.min(MIN_CROP_SIZE, start.width);
  const minHeight = Math.min(MIN_CROP_SIZE, start.height);
  const x = Math.max(0, Math.min(1, (point.x - left) / image.width));
  const y = Math.max(0, Math.min(1, (point.y - top) / image.height));
  const nextX = sx < 0
    ? Math.max(0, Math.min(x, oppositeX - minWidth))
    : Math.min(1, Math.max(x, oppositeX + minWidth));
  const nextY = sy < 0
    ? Math.max(0, Math.min(y, oppositeY - minHeight))
    : Math.min(1, Math.max(y, oppositeY + minHeight));
  return {
    x: sx < 0 ? nextX : oppositeX,
    y: sy < 0 ? nextY : oppositeY,
    width: Math.abs(oppositeX - nextX),
    height: Math.abs(oppositeY - nextY),
  };
}

export function useCropEditor() {
  const [active, setActive] = useState(false);
  const [selection, setSelection] = useState<ImageCrop>(FULL_CROP);
  const selectionRef = useRef(selection);
  selectionRef.current = selection;

  const reset = useCallback(() => {
    setActive(false);
    setSelection(FULL_CROP);
  }, []);

  const enter = useCallback((image: BoardImage) => {
    setSelection(currentCropSelection(image));
    setActive(true);
  }, []);

  const apply = useCallback((image: BoardImage): BoardImage => {
    const cropSelection = selectionRef.current;
    const preview = cropPreviewImage(image);
    const crop: ImageCrop = {
      x: image.flipX ? 1 - cropSelection.x - cropSelection.width : cropSelection.x,
      y: image.flipY ? 1 - cropSelection.y - cropSelection.height : cropSelection.y,
      width: cropSelection.width,
      height: cropSelection.height,
    };
    setActive(false);
    return {
      ...image,
      x: preview.x + (cropSelection.x + cropSelection.width / 2 - 0.5) * preview.width,
      y: preview.y + (cropSelection.y + cropSelection.height / 2 - 0.5) * preview.height,
      width: preview.width * cropSelection.width,
      height: preview.height * cropSelection.height,
      crop,
    };
  }, []);

  const startDrag = useCallback((
    image: BoardImage,
    point: Point,
    scale: number,
  ): CropDrag | null => {
    const cropSelection = selectionRef.current;
    const preview = cropPreviewImage(image);
    const handle = cropHandles(preview, cropSelection).find(
      (corner) => Math.hypot(corner.x - point.x, corner.y - point.y) <= 24 / scale,
    );
    if (handle) {
      return {
        kind: 'crop-resize',
        start: cropSelection,
        sx: handle.sx,
        sy: handle.sy,
      };
    }
    if (containsCrop(preview, cropSelection, point)) {
      return { kind: 'crop-move', start: cropSelection, down: point };
    }
    return null;
  }, []);

  const updateDrag = useCallback((image: BoardImage, drag: CropDrag, point: Point) => {
    const preview = cropPreviewImage(image);
    if (drag.kind === 'crop-move') {
      const deltaX = (point.x - drag.down.x) / preview.width;
      const deltaY = (point.y - drag.down.y) / preview.height;
      setSelection({
        ...drag.start,
        x: Math.max(0, Math.min(1 - drag.start.width, drag.start.x + deltaX)),
        y: Math.max(0, Math.min(1 - drag.start.height, drag.start.y + deltaY)),
      });
      return;
    }
    setSelection(resizeCrop(drag.start, drag.sx, drag.sy, point, preview));
  }, []);

  return {
    active,
    selection,
    reset,
    enter,
    apply,
    startDrag,
    updateDrag,
    previewImage: cropPreviewImage,
  };
}

export const CropImageLayer = memo(function CropImageLayer(props: {
  image: BoardImage;
  active: boolean;
  forceGray: boolean;
}) {
  const { image, active, forceGray } = props;
  return (
    <>
      {active && image.crop && (
        <ImageNode
          key="crop-preview"
          item={cropPreviewImage(image)}
          forceGray={forceGray}
          opacity={0.3}
        />
      )}
      <ImageNode key="board-image" item={image} forceGray={forceGray} />
    </>
  );
});

export function CropSelectionOverlay(props: {
  image: BoardImage;
  selection: ImageCrop;
  cameraScale: number;
}) {
  const { image, selection, cameraScale } = props;
  const bounds = cropBounds(image, selection);
  return (
    <>
      <Rect
        x={bounds.left}
        y={bounds.top}
        width={bounds.right - bounds.left}
        height={bounds.bottom - bounds.top}
        color={ACCENT}
        style="stroke"
        strokeWidth={2 / cameraScale}
      />
      {cropHandles(image, selection).map((corner) => (
        <Circle
          key={`${corner.sx},${corner.sy}`}
          cx={corner.x}
          cy={corner.y}
          r={9 / cameraScale}
          color={ACCENT}
        />
      ))}
    </>
  );
}
