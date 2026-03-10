import { useEffect, useRef, useCallback } from 'react';
import { EditorEngine } from './EditorEngine';
import { useEditorStore } from './editorStore';

export function EditorCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<EditorEngine | null>(null);
  const mapLoadedRef = useRef(false);

  const map = useEditorStore((s) => s.map);
  const mapId = map.id;
  const mapWidth = map.width;
  const mapHeight = map.height;
  const tool = useEditorStore((s) => s.tool);
  const showCollision = useEditorStore((s) => s.showCollision);
  const playing = useEditorStore((s) => s.playing);

  // Initialize engine
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || engineRef.current) return;

    const engine = new EditorEngine(canvas);
    engineRef.current = engine;
    (window as any).__engine = engine;
    engine.start();

    const preventMenu = (e: MouseEvent) => e.preventDefault();
    canvas.addEventListener('contextmenu', preventMenu);

    return () => {
      engine.stop();
      engineRef.current = null;
      canvas.removeEventListener('contextmenu', preventMenu);
    };
  }, []);

  // Full load on new map / dimension change
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.loadMap(map);
    mapLoadedRef.current = true;
  }, [mapId, mapWidth, mapHeight]);

  // Incremental update on tile changes (paint, collision, etc.)
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || !mapLoadedRef.current) return;
    engine.updateMap(map);
  }, [map]);

  // Collision overlay
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (showCollision) {
      engine.showCollisionOverlay(map);
    } else {
      engine.clearCollisionOverlay();
    }
  }, [showCollision, map]);

  // Play/Edit mode
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (playing) {
      engine.enterPlayMode();
    } else {
      engine.exitPlayMode();
    }
  }, [playing]);

  // Wire tool actions
  const wireTools = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;

    engine.setOnTileClick((x, z) => {
      const store = useEditorStore.getState();
      if (store.playing) return;
      if (x < 0 || x >= store.map.width || z < 0 || z >= store.map.height) return;

      switch (store.tool) {
        case 'paint':
        case 'collision':
        case 'erase':
        case 'height':
          store.applyBrush(x, z);
          break;
        case 'object':
          store.addObject(x, z);
          break;
        case 'spawn':
          store.setSpawn('default', x, z);
          break;
      }
    });
  }, []);

  useEffect(() => {
    wireTools();
  }, [tool, wireTools]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: '100%', height: '100%', display: 'block' }}
    />
  );
}
