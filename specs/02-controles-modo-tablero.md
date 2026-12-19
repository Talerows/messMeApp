# SPEC 02 — Controles y modo de tablero completo

> **Estado:** Implementado
> **Depende de:** SPEC 01
> **Fecha:** 2026-12-19
> **Objetivo:** Extraer todos los controles de la barra inferior a `src/BoardToolbar.tsx` con un contenedor transparente y añadir un modo temporal que oculte la barra y permita paneo y zoom sin interactuar con imágenes.

## Alcance

**Incluye:**

- Crear `src/BoardToolbar.tsx` y trasladar allí todos los controles actuales de la barra inferior, incluido el control de tema.
- Hacer transparente el contenedor del componente sin cambiar la apariencia individual de sus botones.
- Añadir en `src/Board.tsx` un botón superpuesto y fijo en la esquina superior izquierda del área visible del tablero para activar o desactivar el modo de tablero completo.
- Mientras el modo está activo, ocultar toda la barra inferior, limpiar la selección y bloquear la selección, el movimiento y el redimensionado de imágenes.
- En el modo de tablero completo, hacer que el arrastre principal panee el tablero desde cualquier punto, incluso encima de una imagen, y que los gestos de zoom afecten la cámara.
- Al desactivar el modo, volver a mostrar la barra inferior sin restaurar la selección anterior.
- Iniciar siempre con el modo desactivado; no persistir este estado.

**Fuera de alcance (para futuras specs):**

- Persistir el modo o la selección entre aperturas.
- Cambiar los gestos de paneo, zoom, selección, movimiento o redimensionado cuando el modo está desactivado.
- Rediseñar los botones individuales, añadir controles nuevos o incorporar dependencias.
- Actualizar `README.md`.

## Modelo de datos

Esta spec no introduce estructuras persistentes ni cambia el modelo guardado del tablero. `src/Board.tsx` tendrá un estado de interfaz booleano y temporal para indicar si el modo de tablero completo está activo; al activarlo, el estado existente de selección se limpiará.

## Plan de implementación

1. Crear `src/BoardToolbar.tsx` con props tipadas y trasladar allí el diseño de la barra, los botones y el control de tema. El contenedor del componente será transparente y cada botón conservará su estilo actual.
2. Reemplazar en `src/Board.tsx` la barra implementada en línea por `BoardToolbar`, conectando los valores y acciones existentes para que los controles sigan funcionando igual.
3. Añadir en `src/Board.tsx` el estado temporal y el botón fijo superpuesto en la esquina superior izquierda. Al activar el modo, limpiar la selección y ocultar la barra; al desactivarlo, mostrarla de nuevo.
4. Ajustar los gestos en `src/Board.tsx`: en el modo de tablero completo, ignorar taps sobre imágenes, convertir el arrastre principal en paneo desde cualquier punto y dirigir los gestos de zoom a la cámara, sin afectar los gestos existentes cuando el modo está desactivado.

## Criterios de aceptación

- [x] Todos los controles de la barra inferior, incluido el cambio de tema, se renderizan desde `BoardToolbar` y conservan sus acciones actuales.
- [x] El contenedor de `BoardToolbar` no pinta un fondo y los botones mantienen sus fondos y estilos actuales.
- [x] El botón fijo aparece en la esquina superior izquierda del área visible del tablero y sigue en esa posición al panear o hacer zoom.
- [x] Al activar el modo, desaparece toda la barra inferior, incluido el control de tema, y el botón fijo permanece visible.
- [x] Al activar el modo, la selección se limpia; tocar una imagen no la selecciona, y arrastrar sobre ella panea el tablero sin moverla ni redimensionarla.
- [x] En el modo de tablero completo, los gestos de zoom cambian la cámara incluso cuando empiezan sobre una imagen; en web, el paneo existente con botón derecho continúa disponible.
- [x] Al desactivar el modo, la barra inferior vuelve a aparecer y no se restaura ninguna selección.
- [ ] Al abrir o recargar la aplicación, el modo comienza desactivado y no se escribe una preferencia nueva en el almacenamiento.
- [x] Con el modo desactivado, los gestos actuales de selección, movimiento, redimensionado, paneo y zoom siguen funcionando.

## Decisiones tomadas y descartadas

- **Sí:** Extraer todos los controles de la barra inferior, incluido el tema, en `src/BoardToolbar.tsx`; así la composición y el modo de ocultamiento tienen un único componente.
- **No:** Mantener el control de tema separado del componente.
- **Sí:** Hacer transparente solo el contenedor y conservar el estilo de los botones.
- **Sí:** Mantener el modo como estado temporal, desactivado al abrir la aplicación.
- **Sí:** Limpiar la selección al entrar y no restaurarla al salir.
- **Sí:** En el modo, usar el arrastre principal para panear desde cualquier punto y dirigir el zoom a la cámara.
- **No:** Cambiar el comportamiento de los gestos fuera del modo, persistir preferencias o actualizar `README.md`.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| La prioridad de gestos puede hacer que un arrastre sobre una imagen siga moviéndola o no panee el tablero. | Verificar en web, iOS y Android que el arrastre principal panea desde imágenes y espacios vacíos, y que no modifica las imágenes. |
| El botón superpuesto puede iniciar accidentalmente un gesto del tablero al alternar el modo. | Verificar que tocar el botón solo cambia el modo y que permanece accesible con la barra oculta. |

## Lo que **no** está en esta spec

- Guardar el modo o la selección entre sesiones.
- Cambiar los gestos cuando el modo está desactivado.
- Rediseñar los botones, añadir controles o dependencias, o actualizar `README.md`.
