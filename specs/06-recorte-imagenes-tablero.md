# SPEC 06 — Recorte no destructivo de imágenes

> **Estado:** Draft
> **Depende de:** Ninguna
> **Fecha:** 2026-12-28
> **Objetivo:** Añadir un modo Crop para limitar la porción visible de una imagen con un rectángulo libre, sin reescalar ni alterar el archivo original.

## Alcance

**Incluye:**

- Añadir a `BoardImage` un atributo opcional para representar el recorte no destructivo de la imagen original.
- Mostrar el botón Crop en la barra cuando haya una imagen seleccionada.
- Al entrar en Crop, mantener la cámara actual. No ajustar, recentrar ni cambiar automáticamente el zoom.
- Permitir seleccionar un rectángulo de proporción libre sobre el área visible de la imagen. La selección inicial cubre toda la imagen actual y se puede mover y redimensionar.
- Al volver a pulsar Crop, aplicar el área seleccionada y salir del modo. No añadir un flujo Cancelar.
- En una edición posterior, mostrar el área actualmente recortada y permitir reducirla o mover la selección dentro de ella. No permitir ampliarla más allá del recorte actual ni añadir una acción para restablecer la imagen completa.
- Conservar la escala original de los píxeles: reducir los límites visibles de `BoardImage` proporcionalmente al área seleccionada, sin estirar ni reescalar la porción conservada.
- Conservar en el tablero la posición que ocupaba la porción seleccionada antes del recorte.
- Mostrar el indicador de selección en la orientación visible de la imagen y conservar sus volteos.
- Durante Crop, deshabilitar los demás controles de la barra y las interacciones normales de imagen. Mantener habilitado el botón Crop para aplicar y salir.
- Permitir los gestos de cámara existentes durante Crop. Conservar los cambios de cámara al salir.
- Guardar el recorte como parte del tablero en web, iOS y Android.

**Fuera de alcance (para futuras specs):**

- Crop destructivo, generación de un nuevo archivo recortado o reescalado de la imagen.
- Cancelar o restablecer un recorte, y ampliar un recorte ya aplicado.
- Ajustar automáticamente la cámara al entrar o salir de Crop.
- Implementar la transferencia JSON. Cuando se implemente SPEC 04, el atributo de recorte deberá exportarse e importarse.
- Cambios a otros controles o gestos fuera del modo Crop.

## Modelo de datos

`BoardImage` obtiene un atributo opcional `crop`. Sus coordenadas y dimensiones son fracciones normalizadas de la imagen fuente original, entre `0` y `1`. La ausencia de `crop` representa la imagen completa.

```ts
export type ImageCrop = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type BoardImage = {
  // Propiedades existentes...
  crop?: ImageCrop;
};
```

- El área debe tener anchura y altura mayores que cero y permanecer dentro de la imagen fuente.
- Al recortar nuevamente, el área nueva se combina con `crop` para conservar las coordenadas respecto a la imagen fuente original.
- El archivo de imagen original y su `key` no cambian.
- `BoardImage.width` y `BoardImage.height` representan las dimensiones visibles resultantes, a la escala original. `x` e `y` se ajustan para que la porción elegida conserve su posición en el tablero.
- Los tableros guardados antes de esta spec, sin `crop`, muestran la imagen completa.
- La propiedad queda incluida en las imágenes guardadas del tablero. La futura implementación JSON de SPEC 04 deberá preservar el rectángulo; los archivos anteriores sin él representan la imagen completa.

## Plan de implementación

1. Añadir `ImageCrop` y `crop` a `src/types.ts`. Conservar la semántica actual de las imágenes sin `crop`: se muestran completas y no requieren migración destructiva.
2. Añadir el botón Crop en `src/BoardToolbar.tsx` y el estado de modo en `src/Board.tsx`. Mostrarlo solo con una imagen seleccionada; durante el modo, deshabilitar los demás controles y dejar Crop disponible para salir.
3. Implementar en `src/Board.tsx` el rectángulo de selección y su interacción. Mantener la cámara al entrar, permitir los gestos existentes de cámara durante la edición y bloquear el movimiento y el redimensionado normales de la imagen seleccionada.
4. Actualizar `src/ImageNode.tsx` para dibujar solo la región indicada por `crop`, conservando la orientación volteada y los efectos visuales existentes. Al salir de Crop, actualizar el rectángulo normalizado y los límites y posición visibles de `BoardImage`, sin alterar el archivo fuente ni reescalar la selección.

## Criterios de aceptación

- [ ] Una imagen nueva y un tablero anterior sin `crop` muestran la imagen completa.
- [ ] El botón Crop solo aparece cuando hay una imagen seleccionada.
- [ ] Entrar en Crop no cambia la cámara. El usuario puede navegar con los gestos de cámara existentes y sus cambios se conservan al salir.
- [ ] El rectángulo inicial cubre toda el área visible actual de la imagen y permite seleccionar una porción rectangular de proporción libre.
- [ ] Las interacciones de Crop modifican el rectángulo sin mover ni redimensionar la imagen con los gestos normales.
- [ ] En Crop, los controles de la barra distintos de Crop están deshabilitados; pulsar Crop otra vez aplica el recorte y sale del modo.
- [ ] Tras aplicar, solo se ve la porción seleccionada. Sus límites se reducen proporcionalmente y la porción conserva su escala y posición previas en el tablero.
- [ ] El archivo original permanece intacto, y el recorte conserva la apariencia volteada de la imagen.
- [ ] Al volver a entrar en Crop, se muestra el recorte actual y solo se puede reducir o mover dentro de esa región.
- [ ] El atributo de recorte se conserva al guardar y volver a abrir el tablero en web, iOS y Android.
- [ ] El lint y el chequeo de tipos del proyecto terminan sin errores.

## Decisiones tomadas y descartadas

- **Sí:** Guardar el recorte de forma no destructiva en un rectángulo normalizado opcional relativo a la imagen fuente.
- **Sí:** Aplicar el recorte al salir pulsando Crop otra vez; no hay acción Cancelar.
- **Sí:** Al recortar, conservar la escala de los píxeles y la posición de la porción elegida, reduciendo los límites de la imagen en el tablero.
- **Sí:** En ediciones posteriores, mostrar el recorte actual y permitir restringirlo más, sin ampliarlo ni restablecerlo.
- **Sí:** Mantener la cámara sin cambios al entrar; durante el modo, permitir sus gestos existentes y conservar sus cambios.
- **Sí:** Mantener el archivo original y representar el recorte como metadatos.
- **No:** Reescalar o reemplazar el archivo fuente, o cambiar la proporción de la selección.
- **No:** Añadir controles de cancelar/restablecer, ampliar recortes existentes o modificar SPEC 04 en esta implementación.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Las coordenadas del rectángulo no coinciden con la imagen cuando tiene volteos activos. | Convertir la selección visible a coordenadas de la fuente y verificar ambos volteos en web, iOS y Android. |
| Los gestos de cámara interfieren con el redimensionado del rectángulo. | Separar la interacción del rectángulo de los gestos de cámara y comprobar el flujo con ratón y pantalla táctil. |
| La futura transferencia JSON omite el recorte. | Mantener explícito el requisito de incluir `crop` en la futura implementación de SPEC 04. |

## Lo que **no** está en esta spec

- Modificar o reemplazar el archivo de imagen original.
- Reescalar el recorte, cancelar/restablecerlo o ampliar una región ya recortada.
- Ajustar automáticamente la cámara al entrar o salir del modo.
- Implementar la transferencia JSON ni modificar SPEC 04.
