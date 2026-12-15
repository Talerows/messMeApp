# SPEC 01 — Tema, alineación magnética y paneo web

> **Estado:** Implementado 
> **Depende de:** Ninguna
> **Fecha:** 2026-12-15
> **Objetivo:** Agregar un tema oscuro con preferencia persistente, alineación magnética por bordes al mover imágenes y paneo web con arrastre izquierdo desde cualquier punto, conservando el paneo con botón derecho en espacios vacíos.

## Alcance

**Incluye:**

- Añadir un toggle al final de la barra inferior para alternar entre tema claro y oscuro.
- Aplicar el tema elegido a toda la interfaz, incluido el área segura, el lienzo, la barra inferior, los controles y los estados de error o vacío.
- Usar el tema oscuro en el primer uso y conservar la elección entre sesiones, de manera independiente del tablero.
- Al mover una imagen, atraer sus bordes a los bordes de otras imágenes cuando la distancia sea de 8 px o menos en pantalla. Considerar tanto bordes paralelos como bordes enfrentados.
- Aplicar únicamente la alineación con menor desplazamiento; no combinar ajustes en los ejes X e Y.
- En web, paneo con arrastre derecho desde cualquier lugar del lienzo.
- En web, conservar el paneo con arrastre izquierdo desde el espacio vacío.
- Mantener sin cambios los gestos táctiles existentes en móvil.

**Fuera de alcance (para futuras specs):**

- Seguir automáticamente el tema del sistema operativo.
- Cambiar los gestos de paneo, movimiento o redimensionado táctiles.
- Ajuste a cuadrícula, guías, centros de imagen o alineaciones simultáneas en varios ejes.
- Nuevos atajos de teclado o controles de paneo.
- Cambios al formato persistido del tablero, sus imágenes o sus coordenadas.

## Modelo de datos

La preferencia de tema se guarda aparte del tablero para que cambiar la apariencia no modifique los datos de las imágenes.

```ts
export type ThemeMode = 'light' | 'dark';

export type ThemePreference = {
  mode: ThemeMode;
};
```

- En iOS y Android, guardar la preferencia en un archivo independiente `theme.json`.
- En web, guardar la preferencia bajo la clave `theme` en el almacén IndexedDB existente.
- Si no hay una preferencia guardada, usar `dark`.

## Plan de implementación

1. Añadir `ThemeMode` y `ThemePreference` en `src/types.ts`, y operaciones para cargar y guardar la preferencia en `src/storage.ts` y `src/storage.web.ts`. La preferencia debe ser independiente de `SavedBoard`; la aplicación debe seguir iniciando con tema oscuro si no existe.
2. Conectar la preferencia a `App.tsx`, `src/SkiaRoot.tsx`, `src/SkiaRoot.web.tsx` y `src/Board.tsx`. Aplicar una paleta coherente a todas las superficies y colocar el toggle al final de la barra inferior.
3. Implementar en `src/geometry.ts` el cálculo de ajuste entre bordes y conectarlo al arrastre de imágenes en `src/Board.tsx`. Convertir el umbral de 8 px de pantalla a coordenadas del lienzo según el zoom y aplicar solo el candidato más cercano.
4. Actualizar los gestos web en `src/Board.tsx`: arrastre derecho para paneo desde cualquier lugar, si hay una imagen seleccionada mantener la seleccion. 
5. Actualizar `README.md` para describir el toggle, el ajuste magnético y los gestos de mouse disponibles en web.

## Criterios de aceptación

- [x] El primer inicio usa tema oscuro; el toggle alterna entre tema claro y oscuro.
- [x] El cambio de tema se aplica al área segura, el lienzo y todos los controles, y se mantiene después de cerrar y volver a abrir la aplicación o recargar el navegador.
- [x] La preferencia de tema se guarda aparte del tablero; cargar o guardar el tablero no la reemplaza.
- [x] Al arrastrar una imagen, sus bordes pueden ajustarse a bordes paralelos o enfrentados de otra imagen cuando la separación sea de 8 px o menos en pantalla.
- [x] A más de 8 px de distancia no se aplica el ajuste magnético.
- [x] Cuando hay varios ajustes posibles, se aplica solo el de menor desplazamiento; no se combinan ajustes X e Y.
- [x] En web, arrastrar con el botón derecho panea el lienzo tanto desde espacio vacío como desde encima de una imagen, sin mover ni redimensionar esa imagen.
- [x] El menú contextual del navegador no interrumpe el gesto con botón derecho dentro del lienzo.
- [x] Los gestos táctiles actuales de paneo, movimiento y redimensionado siguen funcionando en móvil.

## Decisiones tomadas y descartadas

- **Sí:** Mantener las tres mejoras en una sola spec, según la decisión del usuario.
- **Sí:** Usar el tema oscuro en el primer uso y guardar la selección en los adaptadores de almacenamiento existentes.
- **No:** Seguir el tema del sistema; el toggle controla una preferencia explícita.
- **Sí:** Ajustar bordes paralelos y enfrentados dentro de 8 px de pantalla, escogiendo solo el candidato más cercano.
- **No:** Combinar simultáneamente ajustes en X e Y.
- **Sí:** En web, reservar el arrastre derecho para el paneo desde cualquier punto.
- **Sí:** Conservar el paneo izquierdo desde espacio vacío y evitar que el menú contextual interrumpa el gesto.
- **No:** Cambiar el comportamiento táctil ni añadir dependencias para estas mejoras.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| El navegador abre su menú contextual y cancela el paneo con botón derecho. | Evitar el menú contextual en el lienzo y verificar por separado clic, arrastre y paneo desde espacio vacío. |
| El nuevo mapeo de botones interfiere con la selección, el movimiento o el redimensionado en web. | Probar clic derecho y arrastre derecho desde el cuerpo y las esquinas de una imagen seleccionada; probar paneo desde espacio vacío y sobre imágenes. |
| El umbral del ajuste varía visualmente al cambiar el zoom. | Medir el umbral en píxeles de pantalla y convertirlo usando la escala actual de la cámara. |

## Lo que **no** está en esta spec

- Tema automático según el sistema operativo.
- Cambios a gestos táctiles o atajos de teclado.
- Alineación a cuadrícula, centros o varios ejes al mismo tiempo.
- Cambios al modelo de imágenes o a la persistencia del tablero.
