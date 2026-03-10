# Igneo RPG Engine - Documento de Arquitectura

## Tabla de Contenidos

1. [Stack Tecnológico](#stack-tecnológico)
2. [Entorno de Desarrollo Docker](#entorno-de-desarrollo-docker)
3. [Estructura del Proyecto](#estructura-del-proyecto)
4. [Arquitectura Central: Frontera React vs Engine](#arquitectura-central-frontera-react-vs-engine)
5. [Pipeline de Renderizado](#pipeline-de-renderizado)
6. [Cámara Isométrica](#cámara-isométrica)
7. [Grilla del Mundo](#grilla-del-mundo)
8. [Entidad Player](#entidad-player)
9. [Sistema de Input](#sistema-de-input)
10. [Game Loop](#game-loop)
11. [Flujo de Desarrollo](#flujo-de-desarrollo)

---

## Stack Tecnológico

| Tecnología | Rol | Por qué |
|---|---|---|
| **Vite** | Bundler / dev server | HMR rápido, ES modules nativos, TypeScript sin config extra |
| **React** | Capa de UI solamente | Maneja HUD, menús, overlays. NO toca la lógica del juego |
| **TypeScript** | Lenguaje | Type safety en todo el codebase |
| **Three.js** | Renderer 3D | Estándar de la industria para WebGL. Maneja scene graph, materiales, cámara, renderizado |
| **Zustand** | Estado global | Store liviano. Puente entre el estado del engine y la UI React (aún no conectado) |

Decisión clave: React está intencionalmente limitado a la capa de UI. El engine del juego es dueño del canvas y corre su propio loop. Esto evita el overhead del reconciliación de React en el path de render y mantiene el engine testeable sin DOM.

---

## Entorno de Desarrollo Docker

```
Dockerfile          -> Imagen Node 22 Alpine, WORKDIR /app
docker-compose.yml  -> Monta el código fuente, volume para node_modules
Makefile            -> Atajos CLI
```

### Cómo funciona

1. `make up` ejecuta `docker compose up -d --build`
2. Docker construye una imagen mínima desde `Dockerfile` (solo Node + workdir)
3. El contenedor arranca y ejecuta: `npm install && npm run dev`
4. Tu código fuente local está montado con bind mount en `/app`, así que los cambios en tu máquina se reflejan instantáneamente vía HMR de Vite
5. `node_modules` se instala dentro del contenedor pero se escribe en tu filesystem local vía el bind mount. Como el host es Linux (mismo OS que el contenedor), no hay incompatibilidades de binarios. Esto permite que tu IDE tenga acceso directo a los tipos y autocompletado

### Mapeo de puertos

```
Host :5173 -> Container :5173 (Vite dev server)
```

### Targets del Makefile

| Target | Comando | Propósito |
|---|---|---|
| `up` | `docker compose up -d --build` | Construir imagen + levantar contenedor |
| `down` | `docker compose down` | Parar contenedor |
| `logs` | `docker compose logs -f` | Ver logs en stream |
| `install` | `docker compose run --rm game npm install` | Correr npm install sin levantar el dev server |
| `clean` | `docker compose down -v` | Parar + borrar volume de node_modules |

### Config de Vite para Docker

En `vite.config.ts`, hay dos configuraciones críticas para que funcione dentro de Docker:

```ts
server: {
  host: '0.0.0.0',    // Escuchar en todas las interfaces (no solo localhost dentro del container)
  watch: {
    usePolling: true,  // Los eventos del filesystem no se propagan bien a través de bind mounts
  },                   // de Docker. El polling revisa archivos periódicamente en vez de depender
}                      // de inotify.
```

---

## Estructura del Proyecto

```
src/
├── main.tsx                        # Entry point de React. Monta <GameCanvas />
├── vite-env.d.ts                   # Declaraciones de tipos de Vite
├── ui/                             # Componentes React (capa de UI)
│   └── GameCanvas.tsx              # Elemento canvas + bootstrap del engine
├── engine/                         # Lógica pura del juego (SIN imports de React)
│   ├── core/
│   │   ├── Engine.ts               # Orquestador: renderer, scene, loop
│   │   └── IsometricCamera.ts      # Factory de cámara + lógica de seguimiento
│   ├── world/
│   │   └── WorldGrid.ts            # Geometría de la grilla de tiles
│   ├── entities/
│   │   └── Player.ts               # Mesh del jugador + lógica de movimiento
│   └── input/
│       └── InputManager.ts         # Tracking del estado del teclado
└── assets/                         # (vacío) Modelos, texturas, sonidos
```

### Aliases de paths

Definidos tanto en `tsconfig.json` (para el IDE y type checking) como en `vite.config.ts` (para el bundling):

| Alias | Mapea a | Ejemplo |
|---|---|---|
| `@engine/*` | `src/engine/*` | `import { Player } from '@engine/entities/Player'` |
| `@ui/*` | `src/ui/*` | `import { GameCanvas } from '@ui/GameCanvas'` |
| `@game/*` | `src/*` | `import { algo } from '@game/algoModulo'` |

---

## Arquitectura Central: Frontera React vs Engine

Esta es la decisión de diseño más importante. La frontera es estricta:

```
┌─────────────────────────────────────────────┐
│  Territorio React                           │
│                                             │
│  main.tsx ──> GameCanvas.tsx                 │
│                   │                         │
│                   │ useEffect (solo mount)   │
│                   │                         │
│                   ▼                         │
│            new Engine(canvas)               │
│            engine.start()                   │
│                                             │
│  React NO llama al engine en re-renders     │
│  React NO es dueño del animation loop       │
│  React NO lee/escribe estado del engine     │
│  (todavía — Zustand hará de puente luego)   │
└─────────────────────────────────────────────┘
                    │
                    │  referencia al canvas (elemento DOM)
                    ▼
┌─────────────────────────────────────────────┐
│  Territorio Engine (TypeScript + Three.js)  │
│                                             │
│  El Engine es dueño de:                     │
│    - WebGLRenderer                          │
│    - Scene graph                            │
│    - Cámara                                 │
│    - Game loop (requestAnimationFrame)       │
│    - Manejo de input                        │
│    - Updates de entidades                   │
│                                             │
│  El Engine tiene CERO imports de React      │
│  El Engine puede funcionar con cualquier    │
│  proveedor de canvas                        │
└─────────────────────────────────────────────┘
```

### Por qué importa esta separación

1. **Performance**: La reconciliación de React es costosa. El game loop corre 60 veces por segundo. Si React fuera dueño del ciclo de render, cada frame dispararía diffing. Al mantener React fuera del loop, el engine renderiza directo al canvas vía Three.js sin overhead.

2. **Testeabilidad**: El engine se puede instanciar con un canvas mock (o OffscreenCanvas) para unit tests. No hace falta montar componentes React para testear lógica del juego.

3. **Portabilidad**: Si algún día quisiéramos sacar React (o cambiarlo por otra cosa), al engine le da igual. Solo necesita un elemento `<canvas>`.

---

## Pipeline de Renderizado

El pipeline completo desde el arranque hasta los píxeles en pantalla:

```
1. El browser carga index.html
2. index.html carga src/main.tsx como ES module
3. main.tsx renderiza <GameCanvas /> en #root
4. GameCanvas se monta, useEffect se dispara:
   a. Crea Engine(canvas)
   b. El constructor del Engine:
      - Crea WebGLRenderer atado al canvas
      - Crea Scene (scene graph de Three.js)
      - Crea OrthographicCamera (isométrica)
      - Crea WorldGrid (plano + líneas de grilla) -> agrega a la scene
      - Crea Player (mesh cápsula) -> agrega a la scene
      - Agrega luces (ambient + directional) -> agrega a la scene
      - Crea InputManager
      - Bindea handler de resize
   c. Llama a engine.start()
      - InputManager registra listeners de teclado
      - Clock arranca
      - Game loop comienza (requestAnimationFrame)
5. Cada frame (loop):
   a. clock.getDelta() -> tiempo desde el último frame en segundos
   b. input.getDirection() -> {x, z} del estado del teclado
   c. player.update(delta, direction) -> mueve el mesh del jugador
   d. updateCameraTarget(camera, player.position) -> la cámara sigue
   e. renderer.render(scene, camera) -> Three.js dibuja al canvas
```

### Scene graph

```
Scene
├── AmbientLight (blanca, intensidad 0.6)
├── DirectionalLight (blanca, intensidad 0.8, posición [10, 20, 10])
├── WorldGrid (Group)
│   ├── Mesh (PlaneGeometry) — la superficie del suelo
│   └── GridHelper — las líneas de la grilla
└── Player.mesh (Mesh, CapsuleGeometry)
```

---

## Cámara Isométrica

Archivo: `src/engine/core/IsometricCamera.ts`

### Qué es la proyección isométrica

En una vista isométrica verdadera, la cámara mira la escena desde un ángulo donde los tres ejes (X, Y, Z) aparecen igualmente acortados. Esto crea el look clásico de "grilla diamante" usado en Diablo, Age of Empires, etc.

### La matemática

Dos rotaciones definen el ángulo isométrico:

```
Rotación Y = 45° (π/4 radianes)
    -> Rota la vista en diagonal, para que veamos los ejes X y Z por igual

Rotación X = arctan(sin(45°)) ≈ 35.264°
    -> Inclina la vista hacia abajo. Este ángulo específico asegura proporciones
    -> isométricas verdaderas donde los tres ejes tienen la misma longitud visual.
```

### OrthographicCamera vs PerspectiveCamera

Usamos `OrthographicCamera` (no `PerspectiveCamera`) porque:

- **Ortográfica**: Sin distorsión de perspectiva. Los objetos lejanos se ven del mismo tamaño que los cercanos. Esto es lo que usan los juegos isométricos clásicos.
- **Perspectiva**: Los objetos se achican con la distancia. Se ve más realista pero rompe la estética isométrica.

### Parámetros de la cámara

```ts
OrthographicCamera(left, right, top, bottom, near, far)
```

- `left/right/top/bottom`: Definen el rectángulo visible en unidades del mundo. Controlados por `viewSize` (12) y el aspect ratio.
- Un viewSize de 12 significa que se ven aprox. 24 unidades del mundo en vertical.
- El aspect ratio ajusta la extensión horizontal para que los tiles no se estiren.

### Seguimiento de cámara

```ts
function updateCameraTarget(camera, target) {
  // Mantiene el mismo vector de offset (diagonal, 20 unidades en cada eje)
  offset = Vector3(20, 20, 20)
  camera.position = target + offset
  camera.lookAt(target)
}
```

La cámara mantiene un offset fijo del jugador. Como es ortográfica, la distancia no afecta el zoom — solo `viewSize` lo hace.

---

## Grilla del Mundo

Archivo: `src/engine/world/WorldGrid.ts`

### Estructura

La grilla es un `THREE.Group` que contiene dos hijos:

1. **PlaneGeometry** — Un rectángulo plano sobre el plano XZ (rotado -90° en X). Es la superficie del suelo. Color: verde oscuro (`0x3a5a40`).

2. **GridHelper** — Helper built-in de Three.js que dibuja líneas de grilla. Posicionado en Y=0.01 (ligeramente arriba del plano para evitar z-fighting — un artefacto de renderizado donde dos superficies a la misma profundidad producen flickering).

### Sistema de coordenadas

```
        Y (arriba)
        │
        │
        │
        └──────── X (derecha)
       /
      /
     Z (hacia la cámara en vista isométrica)
```

- El suelo es el **plano XZ** (Y=0).
- Tile `(0,0)` está en la posición del mundo `(0, 0, 0)`.
- Tile `(col, row)` está en la posición del mundo `(col * tileSize, 0, row * tileSize)`.
- `tileSize` por defecto es 1 unidad del mundo.
- La grilla es 10x10, centrada de forma que el medio queda aprox. en `(4.5, 0, 4.5)`.

---

## Entidad Player

Archivo: `src/engine/entities/Player.ts`

### Mesh

Un `CapsuleGeometry(0.25, 0.6, 4, 8)`:
- Radio: 0.25 unidades
- Altura de la sección cilíndrica: 0.6 unidades
- Altura total: ~1.1 unidades (0.6 + 2 × 0.25)
- Pocos segmentos (4 en tapa, 8 radiales) para un look low-poly
- Color: naranja terracota (`0xe07a5f`)
- Posición Y: 0.55 (mitad de la altura total, para que se apoye sobre el suelo)

### Sistema de movimiento

El player usa un patrón de **posición objetivo + lerp** en vez de setear la posición directamente:

```
Input presionado -> targetPosition se mueve a MOVE_SPEED (5 unidades/seg) × delta
Cada frame      -> mesh.position hace lerp hacia targetPosition (factor 0.15)
```

Por qué lerp en vez de movimiento directo:

- **Suavidad**: El mesh se desliza hacia el objetivo, creando movimiento fluido sin arranques/frenadas bruscas.
- **Desacoplamiento**: El input setea intención (target), el render muestra el resultado (current). Es un patrón común en game dev porque separa "lo que el jugador quiere" de "lo que la pantalla muestra".
- **Tolerancia al frame rate**: `delta` escala el movimiento del target por tiempo transcurrido, así la velocidad es consistente sin importar el frame rate.

El factor de lerp (0.15) significa que cada frame, el mesh recorre el 15% de la distancia restante hacia el target. Esto crea un easing exponencial — rápido al principio, luego desacelerando.

Nota: el lerp actual depende del frame rate (no usa delta), lo que significa que a frame rates más altos el movimiento se sentirá ligeramente más rápido. Es aceptable por ahora pero debería corregirse para motion de calidad producción.

---

## Sistema de Input

Archivo: `src/engine/input/InputManager.ts`

### Diseño

El input manager es event-driven pero expone una interfaz de **polling**:

```
Eventos de teclado (keydown/keyup) -> Actualizan un Set<string> de teclas presionadas
El game loop hace polling         -> getDirection() lee el Set y devuelve {x, z}
```

Este patrón es estándar en desarrollo de juegos porque:

1. Los eventos se disparan asincrónicamente en tiempos decididos por el browser
2. El game loop corre a su propia cadencia (requestAnimationFrame)
3. Consultar el estado actual cada frame asegura que el input siempre se lea en el momento correcto, sin procesarse fuera de orden ni perderse entre frames

### Mapeo de teclas

| Tecla | Dirección |
|---|---|
| W / ArrowUp | z = -1 (adelante, alejándose de la cámara) |
| S / ArrowDown | z = +1 (atrás, hacia la cámara) |
| A / ArrowLeft | x = -1 (izquierda) |
| D / ArrowRight | x = +1 (derecha) |

### Normalización diagonal

Al presionar dos teclas simultáneamente (ej. W+D), la dirección cruda sería `{x:1, z:-1}`, que tiene magnitud √2 ≈ 1.414. Sin normalización, el movimiento diagonal sería ~41% más rápido que el cardinal. El código normaliza esto a longitud unitaria:

```ts
if (x !== 0 && z !== 0) {
  const len = Math.sqrt(x * x + z * z); // √2
  x /= len;  // 1/√2 ≈ 0.707
  z /= len;  // 1/√2 ≈ 0.707
}
// Ahora la magnitud = √(0.707² + 0.707²) = 1.0
```

### Ciclo de vida

- `attach()`: Agrega event listeners de teclado a `window`. Llamado por `engine.start()`.
- `detach()`: Remueve listeners y limpia el estado. Llamado por `engine.stop()`.

Este ciclo de vida explícito asegura que no queden event listeners colgados cuando el engine se apaga (ej. cuando el componente React se desmonta durante hot reload).

---

## Game Loop

Archivo: `src/engine/core/Engine.ts` — el método `loop`.

### requestAnimationFrame

El browser llama a `requestAnimationFrame(callback)` aproximadamente 60 veces por segundo (sincronizado con la tasa de refresco del display). Es la forma estándar de correr game loops en el browser:

- Se pausa automáticamente cuando la pestaña está oculta (ahorra CPU/GPU)
- Sincronizado con el refresco del display, previniendo screen tearing
- Devuelve un handle que se puede cancelar con `cancelAnimationFrame()`

### Delta time

```ts
const delta = this.clock.getDelta();
```

`THREE.Clock.getDelta()` devuelve el tiempo en segundos desde la última llamada. Es crucial para independencia del frame rate:

- A 60 FPS: delta ≈ 0.0167s
- A 30 FPS: delta ≈ 0.0333s

Al multiplicar la velocidad de movimiento por delta, el jugador recorre la misma distancia por segundo sin importar el frame rate. Por ejemplo con MOVE_SPEED = 5:

- A 60 FPS: 5 × 0.0167 = 0.083 unidades por frame × 60 = 5 unidades/seg
- A 30 FPS: 5 × 0.0333 = 0.167 unidades por frame × 30 = 5 unidades/seg

### Orden del frame

Cada frame se ejecuta en este orden exacto:

```
1. Calcular delta time
2. Leer estado de input
3. Actualizar entidades (movimiento del jugador)
4. Actualizar cámara (seguir al jugador)
5. Renderizar la escena
```

El orden importa. El input debe leerse antes de actualizar entidades (sino renderizarías el input del frame anterior). La cámara debe actualizarse después de las entidades (sino estaría un frame atrasada respecto al jugador). El render tiene que ser último (sino dibujarías el estado del frame anterior).

---

## Flujo de Desarrollo

### Workflow del día a día

```
1. make up                          # Levantar el contenedor
2. Abrir http://localhost:5173      # Ver el juego
3. Editar archivos en src/          # Vite HMR recarga automáticamente
4. make logs                        # Debuggear problemas (ver output del container)
5. make down                        # Terminar por hoy
```

### Dónde agregar cosas nuevas

| Quiero... | Dónde ponerlo |
|---|---|
| Agregar una mecánica de juego nueva | `src/engine/` — mantenerlo en TypeScript puro |
| Agregar una entidad nueva (NPC, item) | `src/engine/entities/` |
| Agregar features de terreno | `src/engine/world/` |
| Agregar un tipo de input nuevo (mouse, gamepad) | `src/engine/input/` |
| Agregar elementos de UI (barra de vida, inventario) | `src/ui/` — componentes React |
| Compartir estado entre engine y UI | Zustand store (por crear) |
| Agregar modelos 3D o texturas | `src/assets/` |

### El puente Zustand (aún no implementado)

Cuando necesitemos que la UI de React refleje estado del juego (vida, inventario, etc.):

```
Engine actualiza game state -> Escribe en Zustand store
UI React se suscribe al store -> Re-renderiza solo los componentes afectados
Acciones de UI React (click botón) -> Escribe en Zustand store
Engine lee el store -> Aplica cambios en el próximo frame
```

Esto mantiene el engine y React desacoplados. El Zustand store es el único punto de comunicación.

### Agregar sistemas nuevos

El patrón para agregar un sistema nuevo (ej. combate, pathfinding) sería:

```
1. Crear el módulo en src/engine/{subsistema}/
2. El módulo expone una clase o funciones con método update(delta)
3. Engine.ts lo instancia y llama update(delta) en el game loop
4. Si el sistema necesita input, lee de InputManager
5. Si el sistema necesita renderizar, agrega meshes a la scene
6. Si React necesita saber del sistema, escribe a un Zustand store
```
