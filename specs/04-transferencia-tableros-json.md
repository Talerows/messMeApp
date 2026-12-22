# SPEC 04 — Transferencia de tableros mediante JSON

> **Estado:** Draft
> **Depende de:** SPEC 03
> **Fecha:** 2026-12-21
> **Objetivo:** Exportar e importar un tablero completo mediante un archivo JSON autocontenido para transferirlo manualmente entre dispositivos.

## Alcance

**Incluye:**

- Exportar un tablero desde sus opciones en el selector e importar un archivo desde el selector.
- Crear un archivo `.json` autocontenido que incluya el nombre, la fecha de modificación, la cámara, los datos de las imágenes y sus bytes codificados en Base64.
- Preservar al importar el nombre, la fecha de modificación, el contenido, la cámara, las posiciones, los tamaños, los volteos y los ajustes de escala de grises.
- Importar cada archivo como un tablero nuevo con un ID local único y claves locales nuevas para sus imágenes. Asignar `createdAt` a la fecha local de importación y conservar `modifiedAt` del archivo.
- Ofrecer el flujo de descarga y selección de archivos en web, y el flujo de compartir/guardar y seleccionar archivos en iOS y Android.
- Rechazar archivos malformados, incompletos o con imágenes ilegibles sin crear un tablero parcial, y mostrar un error.
- Mantener la transferencia manual mediante archivos; no añadir sincronización en la nube.

**Fuera de alcance (para futuras specs):**

- Sincronización automática entre dispositivos, cuentas o almacenamiento en la nube.
- Formatos ZIP, JSON sin imágenes o transferencia de imágenes por separado.
- Actualizar o reemplazar un tablero existente al importar.
- Versionado del esquema JSON y migraciones entre versiones del formato.

## Modelo de datos

El archivo exportado representa el contenido portable, no la identidad ni las claves de almacenamiento locales. Los bytes de cada imagen se codifican en Base64:

```ts
export type PortableBoard = {
  name: string;
  modifiedAt: number;
  camera: Camera;
  images: Array<
    Omit<BoardImage, 'uri' | 'key'> & {
      mediaType: string;
      dataBase64: string;
    }
  >;
};
```

- `modifiedAt` usa una marca de tiempo Unix en milisegundos y se conserva al importar.
- El importador genera un ID nuevo para el tablero y claves de almacenamiento nuevas para los archivos de imagen.
- El archivo no incluye una versión de esquema.

## Plan de implementación

1. Añadir `PortableBoard` en `src/types.ts` e implementar en un nuevo `src/boardTransfer.ts` la serialización y validación del JSON, incluidos los datos de cámara, metadatos de imagen y bytes Base64.
2. Extender `src/storage.ts` y `src/storage.web.ts` para leer los bytes de las imágenes exportadas y guardar las imágenes importadas bajo claves locales nuevas. Si falla cualquier lectura o escritura, limpiar los archivos parcialmente creados y no añadir el tablero.
3. Añadir en `src/BoardSelector.tsx` la acción de exportación en las opciones de cada tablero y la acción general de importación. Usar descarga y selección de archivo en web, y los flujos de compartir/guardar y selección de archivos en iOS y Android.
4. Tras una importación válida, añadir el tablero nuevo a la colección existente, conservar su nombre y fecha de modificación, actualizar el selector y mostrar errores visibles sin alterar los tableros existentes.

## Criterios de aceptación

- [ ] Exportar un tablero produce un único archivo `.json` que contiene nombre, fecha de modificación, cámara, propiedades de cada imagen y sus bytes.
- [ ] Importar un archivo válido crea un tablero nuevo con ID y claves de imagen locales únicos; no reemplaza ni modifica tableros existentes.
- [ ] Después de exportar e importar, se conservan las imágenes, la cámara, las posiciones, los tamaños, los volteos y los ajustes de escala de grises.
- [ ] El tablero importado conserva la fecha `modifiedAt` del archivo y recibe un `createdAt` local nuevo.
- [ ] Es posible descargar y seleccionar el archivo en web, y compartir/guardar y seleccionar el archivo en iOS y Android.
- [ ] Un JSON malformado, incompleto o con una imagen ilegible muestra un error y no deja un tablero ni archivos parciales.
- [ ] Importar más de una vez el mismo archivo crea tableros independientes y no sobrescribe las imágenes locales.
- [ ] El archivo se puede trasladar manualmente a otro dispositivo sin iniciar sesión ni usar sincronización en la nube.

## Decisiones tomadas y descartadas

- **Sí:** Usar un JSON autocontenido con los bytes de imagen codificados en Base64 para trasladar el tablero completo en un solo archivo.
- **Sí:** Exportar e importar desde el selector; exportar aparece en las opciones de cada tablero e importar como acción del selector.
- **Sí:** Importar como tablero nuevo, conservar su nombre y fecha de modificación, y asignar identidad y almacenamiento local nuevos.
- **Sí:** Mantener la fecha de modificación de origen; por ello, el tablero importado no necesariamente será el que se abra automáticamente al siguiente inicio.
- **Sí:** Rechazar la importación completa y mostrar un error ante datos inválidos, sin dejar cambios parciales.
- **No:** Incluir una versión de esquema en el JSON.
- **No:** Usar ZIP, exportar únicamente referencias locales, reemplazar tableros o añadir sincronización automática.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Las imágenes grandes producen archivos JSON voluminosos o elevan el uso de memoria. | Procesar y validar las imágenes de forma controlada, informar errores de lectura/escritura y no dejar importaciones parciales. |
| No incluir una versión de esquema dificulta reconocer archivos de formatos futuros. | Validar los campos y tipos obligatorios y mostrar un error claro cuando el archivo no sea compatible. |
| El archivo usa una fecha anterior a los tableros del dispositivo de destino. | Conservar la fecha de origen tal como se decidió y ordenar el selector por esa fecha, sin elevar el tablero importado artificialmente. |

## Lo que **no** está en esta spec

- Sincronización automática o servicios en la nube.
- Archivos ZIP o transferencia de imágenes por separado.
- Reemplazar tableros existentes al importar.
- Versionar el esquema o migrar formatos JSON futuros.
