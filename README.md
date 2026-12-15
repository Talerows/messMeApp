# refNative

Aplicación multiplataforma para crear un tablero visual de referencias. Permite reunir imágenes en un lienzo, moverlas, redimensionarlas, voltearlas y verlas en escala de grises.

## Funciones

- Agregar varias imágenes desde el selector de archivos o la galería.
- Mover imágenes y cambiar su tamaño manteniendo la proporción.
- Desplazar y acercar/alejar el lienzo; centrar todas las imágenes.
- Voltear imágenes horizontal o verticalmente.
- Aplicar escala de grises a una imagen o a todo el tablero.
- Alternar entre tema claro y oscuro; la preferencia se conserva independientemente del tablero.
- Alinear magnéticamente bordes paralelos o enfrentados al mover imágenes, si están a 8 px o menos en pantalla; se aplica solo el ajuste más cercano.
- Guardar el tablero automáticamente en el dispositivo o navegador.

## Gestos

- En móvil, arrastra con un dedo para mover imágenes o desplazar el lienzo desde un espacio vacío; usa dos dedos sobre la imagen seleccionada para redimensionarla, o fuera de ella para acercar/alejar el lienzo.
- En web, arrastra con el botón izquierdo para mover imágenes, o desde una esquina seleccionada para redimensionarlas; desde un espacio vacío desplaza el lienzo.
- En web, arrastra con el botón derecho desde cualquier punto del lienzo para desplazarlo, incluso desde encima de una imagen; la selección se conserva.
- En web, usa la rueda del mouse para acercar o alejar el lienzo.

## Tecnologías

- Expo SDK 58, React Native y TypeScript.
- React Native Skia para dibujar el lienzo y las imágenes.
- React Native Gesture Handler para los gestos.
- Expo Image Picker para seleccionar imágenes.
- Expo File System en iOS/Android e IndexedDB en web para persistencia local.
- CanvasKit/WebAssembly para renderizar Skia en el navegador.

No requiere un servidor de backend: el tablero y las imágenes se guardan localmente.

## Requisitos

- Node.js y npm.
- Un navegador moderno con WebAssembly habilitado.

## Ejecutar en web

Desde la carpeta del proyecto, instala las dependencias y arranca Expo:

```powershell
npm ci
npm run web
```

Abre en el navegador la dirección que aparece como `Web` en la terminal (normalmente `http://localhost:8081`).

### CanvasKit para web

Skia necesita el archivo `public/canvaskit.wasm`. Si no existe —por ejemplo, después de clonar el proyecto— créalo con el script incluido en React Native Skia:

```powershell
node .\node_modules\@shopify\react-native-skia\scripts\setup-canvaskit.js public
```

Luego ejecuta `npm run web`. Si Expo ya estaba iniciado, deténlo con `Ctrl+C` y vuelve a arrancarlo; si persisten errores de caché:

```powershell
npx expo start --web --clear
```

Si actualizas `@shopify/react-native-skia`, vuelve a ejecutar el comando de configuración de CanvasKit.

## Estructura principal

- `App.tsx`: prepara la raíz de la app, los gestos y el área segura.
- `src/Board.tsx`: tablero, barra de herramientas, gestos y guardado automático.
- `src/ImageNode.tsx`: renderizado de cada imagen con Skia.
- `src/geometry.ts`: cálculos de zoom, selección y redimensionado.
- `src/storage.ts`: almacenamiento local en iOS/Android.
- `src/storage.web.ts`: almacenamiento local en el navegador.
- `src/SkiaRoot.web.tsx`: carga Skia de forma diferida en web.
