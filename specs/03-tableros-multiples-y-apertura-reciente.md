# SPEC 03 — Tableros múltiples y apertura reciente

> **Estado:** Implemented 
> **Depende de:** SPEC 02
> **Fecha:** 2026-12-21
> **Objetivo:** Administrar varios tableros locales y abrir automáticamente el que se modificó más recientemente.

## Alcance

**Incluye:**

- Reemplazar el almacenamiento de un único tablero por una colección de tableros independientes en los adaptadores locales actuales: archivos en iOS y Android, e IndexedDB en web.
- Crear tableros vacíos con un nombre generado y un ID único. Los nombres pueden repetirse.
- Mostrar un componente selector con la lista de tableros, ordenada por fecha de modificación descendente, y acciones para abrir, renombrar y eliminar.
- Actualizar la fecha de modificación al cambiar el contenido del tablero, pero no al renombrarlo ni al seleccionarlo.
- Al iniciar, abrir el tablero con la fecha de modificación más reciente; si no hay tableros, mostrar el selector con la opción de crear uno.
- Confirmar la eliminación de un tablero y borrar sus archivos de imagen locales solo cuando ningún otro tablero los use.
- Mostrar el selector después de eliminar el último tablero.
- Guardar los cambios pendientes antes de volver al selector o cambiar de tablero.
- Añadir junto al control de tema de `BoardToolbar` un botón para volver al selector. El botón permanece dentro de la barra y, por tanto, requiere salir del modo de tablero completo antes de cambiar de tablero.

**Fuera de alcance (para futuras specs):**

- Exportar o importar tableros entre dispositivos; se define en SPEC 04.
- Sincronización en la nube o compartir tableros automáticamente entre dispositivos.
- Duplicar tableros, reordenarlos manualmente o compartir imágenes entre tableros.
- Cambiar los gestos del lienzo o el comportamiento del tema.

## Modelo de datos

Cada tablero tiene una identidad local distinta de los IDs de sus imágenes:

```ts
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
```

- `createdAt` y `modifiedAt` son marcas de tiempo Unix en milisegundos.
- En una edición del contenido se actualiza `modifiedAt`; cambiar el nombre o abrir el tablero no la actualiza.
- La colección se guarda en `boards.json` en iOS y Android, y bajo la clave `boards` en IndexedDB.

## Plan de implementación

1. Añadir `BoardRecord` y `BoardCollection` en `src/types.ts`; implementar en `src/storage.ts` y `src/storage.web.ts` la lectura y escritura de la colección y las operaciones por ID. Mantener la aplicación actual funcional durante la transición.
2. Crear `src/BoardSelector.tsx` con la lista ordenada, creación de tableros vacíos, renombrado, confirmación de borrado y estado vacío.
3. Integrar la selección en `App.tsx`, `src/SkiaRoot.tsx`, `src/SkiaRoot.web.tsx` y `src/Board.tsx`: al iniciar, cargar el tablero más recientemente modificado o mostrar el selector si la colección está vacía; conservar los datos separados por ID.
4. Añadir en `src/BoardToolbar.tsx` el botón para regresar al selector y conectarlo con `src/Board.tsx`. Completar el guardado pendiente antes de salir y actualizar `modifiedAt` al guardar cambios del contenido.

## Criterios de aceptación

- [x] Es posible crear varios tableros vacíos con IDs únicos y nombres generados; se permiten nombres repetidos.
- [x] El selector lista los tableros por `modifiedAt` descendente y permite abrir, renombrar y eliminar cada uno.
- [x] Renombrar o seleccionar un tablero no cambia su fecha de modificación.
- [x] Una modificación del contenido actualiza la fecha de ese tablero; al reiniciar, se abre el de fecha más reciente.
- [x] Si no hay tableros al iniciar o se elimina el último, aparece el selector con la acción para crear un tablero.
- [x] El borrado pide confirmación y elimina los archivos de imagen del tablero solo si no están referenciados por otro.
- [x] Volver al selector guarda primero los cambios pendientes y el botón está junto al control de tema en `BoardToolbar`.
- [x] Desde el selector, abrir otro tablero muestra su contenido y cámara guardados, sin alterar los demás.
- [x] En modo de tablero completo, es necesario salir del modo para usar el botón de regreso, ya que la barra inferior permanece oculta.

## Decisiones tomadas y descartadas

- **Sí:** Mantener la persistencia local en los adaptadores actuales; la transferencia manual entre dispositivos se define por separado.
- **Sí:** Usar IDs únicos para identificar tableros y permitir nombres repetidos.
- **Sí:** Crear tableros vacíos con nombres generados, en vez de copiar el tablero abierto.
- **Sí:** Abrir automáticamente el tablero más recientemente modificado; seleccionar o renombrar no cuenta como modificación del contenido.
- **Sí:** Dejar que la colección quede vacía y mostrar el selector, en vez de crear otro tablero automáticamente al borrar el último.
- **No:** Añadir sincronización en la nube, duplicación o reordenamiento manual.
- **No:** Incluir exportación e importación en esta spec; tienen un flujo de archivo y validación propio en SPEC 04.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| La migración deja datos en el formato anterior o pierde referencias a imágenes. | Migrar sin borrar el origen hasta confirmar la escritura de la colección y verificar que se puedan resolver las imágenes migradas. |
| El borrado de un tablero elimina una imagen que otro registro todavía usa. | Antes de borrar cada archivo, comprobar que ninguna otra entrada de la colección lo referencie. |
| Un guardado pendiente se completa después de abandonar el tablero. | Esperar el guardado antes de navegar al selector y no confirmar el cambio de vista si falla. |

## Lo que **no** está en esta spec

- Exportar o importar tableros; se define en SPEC 04.
- Sincronización entre dispositivos, en la nube o en tiempo real.
- Duplicar tableros, ordenar la lista manualmente o compartir imágenes entre tableros.
- Acceder al selector desde el modo de tablero completo sin salir primero de él.
