# SPEC 05 — Imágenes siempre encima y centrado

> **Estado:** Approved
> **Depende de:** Ninguna
> **Fecha:** 2026-12-28
> **Objetivo:** Mantener las imágenes marcadas por encima de las normales y hacer que Centrar ajuste la vista a la imagen seleccionada o al tablero completo.

## Alcance

**Incluye:**

- Añadir a `BoardImage` el atributo persistente `alwaysOnTop`, desactivado por defecto para imágenes nuevas y para datos guardados que todavía no lo contienen.
- Añadir a la barra actual un botón checkmark que aparece al seleccionar una imagen, refleja el valor de `alwaysOnTop` y permite activarlo o desactivarlo.
- Dibujar todas las imágenes fijadas por encima de las imágenes normales, en web, iOS y Android.
- Al fijar una imagen, colocarla al frente del grupo fijado. Al desfijarla, colocarla al frente del grupo normal.
- Al seleccionar una imagen normal, llevarla al frente del grupo normal sin permitir que cubra una imagen fijada. Al seleccionar una imagen fijada, llevarla al frente del grupo fijado.
- Al tocar imágenes superpuestas, seleccionar la que está visualmente al frente.
- Conservar los atributos y el orden de capas al guardar y volver a abrir un tablero.
- Corregir Centrar: ajustar la vista a la imagen seleccionada y, si no hay selección, mantener el ajuste actual de todas las imágenes.

**Fuera de alcance (para futuras specs):**

- Implementar la transferencia JSON. Cuando se implemente SPEC 04, el atributo `alwaysOnTop` deberá exportarse e importarse; los archivos que no lo contengan se interpretarán como `false`.
- Cambiar otras acciones, gestos o estilos de la barra.

## Modelo de datos

`BoardImage` incorpora un booleano. Los datos existentes sin el atributo se normalizan a `false` al abrir el tablero.

```ts
export type BoardImage = {
  // Propiedades existentes...
  alwaysOnTop: boolean;
};
```

- El atributo forma parte de las imágenes guardadas en `SavedBoard`.
- El orden del arreglo de imágenes conserva el orden visual dentro de cada grupo. Las imágenes normales se dibujan antes que las fijadas.
- Dentro de cada grupo, la imagen seleccionada o marcada más recientemente queda al frente.
- Los tableros guardados antes de esta spec siguen abriendo sin error y sus imágenes se consideran normales.

## Plan de implementación

1. Añadir `alwaysOnTop` a `src/types.ts`. En `src/Board.tsx`, inicializarlo en `false` para imágenes nuevas y normalizar a `false` los tableros cargados que no tengan el atributo.
2. Actualizar en `src/Board.tsx` el orden de las imágenes al seleccionar o cambiar la marca: conservar el grupo normal debajo del fijado y reordenar cada imagen solo dentro de su grupo. Mantener el mismo orden para el dibujo y la detección de la imagen superior.
3. Añadir en `src/BoardToolbar.tsx` el botón checkmark para la imagen seleccionada y conectarlo desde `src/Board.tsx` a `alwaysOnTop`. El estado activo del botón debe reflejar el atributo y cada cambio debe guardarse mediante el guardado actual del tablero.
4. Cambiar la acción Centrar en `src/Board.tsx` para ajustar la cámara a la imagen seleccionada o, si no hay selección, a todas las imágenes.

## Criterios de aceptación

- [ ] Una imagen nueva tiene `alwaysOnTop: false`.
- [ ] Un tablero antiguo sin `alwaysOnTop` se abre sin error y todas sus imágenes se tratan como normales.
- [ ] El checkmark aparece al seleccionar una imagen, muestra su estado y alterna `alwaysOnTop`.
- [ ] Toda imagen fijada se dibuja por encima de cualquier imagen normal, incluso después de seleccionar o agregar una imagen normal.
- [ ] Seleccionar una imagen normal la lleva al frente de las normales, pero nunca por encima de las fijadas.
- [ ] Seleccionar una imagen fijada la lleva al frente de las fijadas; al tocar imágenes superpuestas, se selecciona la que se ve encima.
- [ ] Al fijar una imagen, esta pasa al frente del grupo fijado; al desfijarla, pasa al frente del grupo normal.
- [ ] El atributo y el orden visual se conservan al guardar y volver a abrir el tablero en web, iOS y Android.
- [ ] Con una imagen seleccionada, Centrar ajusta la vista para mostrar esa imagen; sin selección, ajusta la vista para mostrar todas las imágenes.
- [ ] El lint y el chequeo de tipos del proyecto terminan sin errores.

## Decisiones tomadas y descartadas

- **Sí:** Separar Crop en una spec posterior; esta spec cubre Always on Top y la corrección de Centrar.
- **Sí:** Usar `alwaysOnTop: boolean`, con valor `false` para imágenes nuevas y datos anteriores.
- **Sí:** Mantener dos grupos de capas. Las fijadas siempre quedan por encima de las normales.
- **Sí:** Seleccionar una imagen la lleva al frente de su propio grupo, sin cruzar la prioridad entre grupos.
- **Sí:** Centrar ajusta el zoom y la posición a la imagen seleccionada; sin selección conserva el ajuste del tablero completo.
- **Sí:** Mantener esta spec independiente de SPEC 04. Su implementación está pendiente; esta spec registra que la futura transferencia JSON debe preservar el atributo.
- **No:** Implementar la transferencia JSON aquí o modificar la spec existente SPEC 04.
- **No:** Incluir el modo Crop ni cambios generales a los gestos o al diseño de la barra.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Los tableros existentes no tienen el nuevo atributo. | Normalizar el valor ausente a `false` al cargarlos y comprobar que se guardan sin perder el resto de sus datos. |
| El dibujo y la detección de toques usan órdenes distintos. | Usar el mismo orden visual para renderizar y para seleccionar imágenes superpuestas. |
| La futura transferencia JSON omite el atributo. | Mantener explícito el requisito para SPEC 04: exportar e importar `alwaysOnTop`, con `false` como valor predeterminado para archivos anteriores. |

## Lo que **no** está en esta spec

- Crop y la edición de una porción de imagen.
- Implementar importación o exportación JSON; el requisito para la futura implementación queda registrado en esta spec.
- Rediseñar la barra o modificar comportamientos no relacionados con capas y centrado.
