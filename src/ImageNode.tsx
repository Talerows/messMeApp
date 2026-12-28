import { ColorMatrix, Group, Image, useImage } from '@shopify/react-native-skia';
import { memo } from 'react';
import type { BoardImage } from './types';

// Luminancia (Rec. 709) en los tres canales; la transparencia no cambia.
const GRAY = [
  0.2126, 0.7152, 0.0722, 0, 0,
  0.2126, 0.7152, 0.0722, 0, 0,
  0.2126, 0.7152, 0.0722, 0, 0,
  0, 0, 0, 1, 0,
];

const FULL_CROP = { x: 0, y: 0, width: 1, height: 1 };

function ImageNode({
  item,
  forceGray,
  opacity = 1,
}: {
  item: BoardImage;
  forceGray: boolean;
  opacity?: number;
}) {
  const image = useImage(item.uri);
  if (!image) return null;
  const { x, y, width, height, flipX, flipY } = item;
  const crop = item.crop ?? FULL_CROP;
  const sourceWidth = width / crop.width;
  const sourceHeight = height / crop.height;
  return (
    <Group
      opacity={opacity}
      transform={[
        { translateX: x },
        { translateY: y },
        { scaleX: flipX ? -1 : 1 },
        { scaleY: flipY ? -1 : 1 },
      ]}
    >
      <Group clip={{ x: -width / 2, y: -height / 2, width, height }}>
        <Image
          image={image}
          x={-(crop.x + crop.width / 2) * sourceWidth}
          y={-(crop.y + crop.height / 2) * sourceHeight}
          width={sourceWidth}
          height={sourceHeight}
          fit="fill"
        >
          {(item.gray || forceGray) && <ColorMatrix matrix={GRAY} />}
        </Image>
      </Group>
    </Group>
  );
}

// memo: al mover una imagen no se vuelven a calcular las demás.
export default memo(ImageNode);
