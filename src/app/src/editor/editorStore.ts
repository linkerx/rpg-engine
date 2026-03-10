import { create } from 'zustand';
import { MapData, createEmptyMap } from '@engine/world/MapData';

export type EditorTool = 'paint' | 'collision' | 'object' | 'portal' | 'spawn' | 'erase' | 'height';
export type BrushSize = 1 | 2 | 4;

interface EditorState {
  map: MapData;
  tool: EditorTool;
  paintColor: string;
  brushSize: BrushSize;
  selectedObjectType: string;
  showCollision: boolean;
  playing: boolean;
  heightDelta: number;

  setTool: (tool: EditorTool) => void;
  togglePlaying: () => void;
  setPaintColor: (color: string) => void;
  setBrushSize: (size: BrushSize) => void;
  setSelectedObjectType: (type: string) => void;
  setHeightDelta: (delta: number) => void;
  toggleCollision: () => void;
  setMap: (map: MapData) => void;
  newMap: (id: string, name: string, width: number, height: number, baseColor: string) => void;
  applyBrush: (centerX: number, centerZ: number) => void;
  toggleTileWalkable: (x: number, z: number) => void;
  addObject: (x: number, z: number) => void;
  addPortal: (x: number, z: number, targetScene: string, targetSpawn: string) => void;
  setSpawn: (name: string, x: number, z: number) => void;
  eraseAt: (x: number, z: number) => void;
}

let objectCounter = 0;

export const useEditorStore = create<EditorState>((set, get) => ({
  map: createEmptyMap('new-map', 64, 64),
  tool: 'paint',
  paintColor: '#3a5a40',
  brushSize: 1 as BrushSize,
  selectedObjectType: 'tree',
  showCollision: false,
  playing: false,
  heightDelta: 1,

  setTool: (tool) => set({ tool }),
  togglePlaying: () => set((s) => ({ playing: !s.playing })),
  setPaintColor: (paintColor) => set({ paintColor }),
  setBrushSize: (brushSize) => set({ brushSize }),
  setSelectedObjectType: (selectedObjectType) => set({ selectedObjectType }),
  setHeightDelta: (heightDelta) => set({ heightDelta }),
  toggleCollision: () => set((s) => ({ showCollision: !s.showCollision })),

  setMap: (map) => set({ map }),

  newMap: (id, name, width, height, baseColor) =>
    set({ map: createEmptyMap(id, width, height, name, baseColor) }),

  applyBrush: (centerX, centerZ) => {
    const { map, brushSize, tool, paintColor, heightDelta } = get();
    const { tiles } = map;
    let changed = false;
    let objects = map.objects;
    let portals = map.portals;

    for (let dz = 0; dz < brushSize; dz++) {
      for (let dx = 0; dx < brushSize; dx++) {
        const x = centerX + dx;
        const z = centerZ + dz;
        if (x < 0 || x >= map.width || z < 0 || z >= map.height) continue;

        const tile = tiles[z]![x]!;

        if (tool === 'paint') {
          if (tile.color !== paintColor) {
            tiles[z]![x] = { ...tile, color: paintColor };
            changed = true;
          }
        } else if (tool === 'collision') {
          tiles[z]![x] = { ...tile, walkable: !tile.walkable };
          changed = true;
        } else if (tool === 'height') {
          const newH = tile.height + heightDelta;
          tiles[z]![x] = { ...tile, height: newH };
          changed = true;
        } else if (tool === 'erase') {
          const newObjects = objects.filter((o) => !(Math.floor(o.x) === x && Math.floor(o.z) === z));
          const newPortals = portals.filter((p) => !(Math.floor(p.x) === x && Math.floor(p.z) === z));
          if (newObjects.length !== objects.length || newPortals.length !== portals.length) {
            objects = newObjects;
            portals = newPortals;
            changed = true;
          }
        }
      }
    }

    if (changed) {
      set({ map: { ...map, tiles, objects, portals } });
    }
  },

  toggleTileWalkable: (x, z) => {
    const { map } = get();
    if (x < 0 || x >= map.width || z < 0 || z >= map.height) return;
    const newTiles = map.tiles.map((row) => row.map((t) => ({ ...t })));
    const tile = newTiles[z]![x]!;
    newTiles[z]![x] = { ...tile, walkable: !tile.walkable };
    set({ map: { ...map, tiles: newTiles } });
  },

  addObject: (x, z) => {
    const { map, selectedObjectType, paintColor } = get();
    const id = `${selectedObjectType}-${++objectCounter}`;
    const objects = [...map.objects, { id, type: selectedObjectType, x, z, color: paintColor, height: map.tileSize * 0.8, solid: true }];
    set({ map: { ...map, objects } });
  },

  addPortal: (x, z, targetScene, targetSpawn) => {
    const { map } = get();
    const portals = [...map.portals, { x, z, targetScene, targetSpawn }];
    set({ map: { ...map, portals } });
  },

  setSpawn: (name, x, z) => {
    const { map } = get();
    const spawns = { ...map.spawns, [name]: { x, z } };
    set({ map: { ...map, spawns } });
  },

  eraseAt: (x, z) => {
    const { map } = get();
    const objects = map.objects.filter((o) => !(Math.floor(o.x) === x && Math.floor(o.z) === z));
    const portals = map.portals.filter((p) => !(Math.floor(p.x) === x && Math.floor(p.z) === z));
    set({ map: { ...map, objects, portals } });
  },
}));

// Debug access
(window as any).__editorStore = useEditorStore;
