import { useState } from 'react';
import { useEditorStore, EditorTool, BrushSize } from './editorStore';
import { NewMapDialog } from './NewMapDialog';

const TOOLS: { id: EditorTool; label: string; key: string }[] = [
  { id: 'paint', label: 'Paint', key: '1' },
  { id: 'collision', label: 'Collision', key: '2' },
  { id: 'object', label: 'Object', key: '3' },
  { id: 'spawn', label: 'Spawn', key: '4' },
  { id: 'height', label: 'Height', key: '5' },
  { id: 'erase', label: 'Erase', key: '6' },
];

const GROUND_COLORS = [
  { color: '#3a5a40', label: 'Grass' },
  { color: '#8B7355', label: 'Dirt' },
  { color: '#6B6B6B', label: 'Stone' },
  { color: '#2E4057', label: 'Water' },
  { color: '#4a4a4a', label: 'Cave' },
  { color: '#C2B280', label: 'Sand' },
];

const BRUSH_SIZES: BrushSize[] = [1, 2, 4];

const OBJECT_TYPES = ['tree', 'rock', 'chest', 'barrel'];

export function Toolbar() {
  const [showNewMap, setShowNewMap] = useState(false);

  const {
    tool, setTool,
    paintColor, setPaintColor,
    brushSize, setBrushSize,
    selectedObjectType, setSelectedObjectType,
    heightDelta, setHeightDelta,
    showCollision, toggleCollision,
    playing, togglePlaying,
    map,
  } = useEditorStore();

  const handleSave = () => {
    const json = JSON.stringify(map, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${map.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleLoad = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const data = JSON.parse(reader.result as string);
        useEditorStore.getState().setMap(data);
      };
      reader.readAsText(file);
    };
    input.click();
  };

  const renderToolPanel = () => {
    switch (tool) {
      case 'paint':
        return (
          <div style={styles.toolPanel}>
            <div style={styles.title}>Color</div>
            <div style={styles.colorRow}>
              {GROUND_COLORS.map((c) => (
                <button
                  key={c.color}
                  onClick={() => setPaintColor(c.color)}
                  title={c.label}
                  style={{
                    ...styles.colorSwatch,
                    backgroundColor: c.color,
                    ...(paintColor === c.color ? styles.activeColor : {}),
                  }}
                />
              ))}
            </div>
            <div style={styles.title}>Brush Size</div>
            <div style={styles.toolRow}>
              {BRUSH_SIZES.map((s) => (
                <button
                  key={s}
                  onClick={() => setBrushSize(s)}
                  style={{
                    ...styles.toolButton,
                    ...(brushSize === s ? styles.activeTool : {}),
                  }}
                >
                  {s}x{s}
                </button>
              ))}
            </div>
          </div>
        );
      case 'collision':
        return (
          <div style={styles.toolPanel}>
            <div style={styles.hint}>Click to toggle walkable/blocked.</div>
            <div style={styles.title}>Brush Size</div>
            <div style={styles.toolRow}>
              {BRUSH_SIZES.map((s) => (
                <button
                  key={s}
                  onClick={() => setBrushSize(s)}
                  style={{
                    ...styles.toolButton,
                    ...(brushSize === s ? styles.activeTool : {}),
                  }}
                >
                  {s}x{s}
                </button>
              ))}
            </div>
          </div>
        );
      case 'object':
        return (
          <div style={styles.toolPanel}>
            <div style={styles.title}>Object Type</div>
            <div style={styles.toolRow}>
              {OBJECT_TYPES.map((t) => (
                <button
                  key={t}
                  onClick={() => setSelectedObjectType(t)}
                  style={{
                    ...styles.toolButton,
                    ...(selectedObjectType === t ? styles.activeTool : {}),
                  }}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        );
      case 'height':
        return (
          <div style={styles.toolPanel}>
            <div style={styles.hint}>Click to raise/lower terrain. Negative = water.</div>
            <div style={styles.title}>Height Step</div>
            <div style={styles.toolRow}>
              {[-5, -1, 1, 5].map((d) => (
                <button
                  key={d}
                  onClick={() => setHeightDelta(d)}
                  style={{
                    ...styles.toolButton,
                    ...(heightDelta === d ? styles.activeTool : {}),
                  }}
                >
                  {d > 0 ? `+${d}` : d}
                </button>
              ))}
            </div>
            <div style={styles.title}>Brush Size</div>
            <div style={styles.toolRow}>
              {BRUSH_SIZES.map((s) => (
                <button
                  key={s}
                  onClick={() => setBrushSize(s)}
                  style={{
                    ...styles.toolButton,
                    ...(brushSize === s ? styles.activeTool : {}),
                  }}
                >
                  {s}x{s}
                </button>
              ))}
            </div>
          </div>
        );
      case 'spawn':
        return (
          <div style={styles.toolPanel}>
            <div style={styles.hint}>Click a tile to set the player spawn point.</div>
          </div>
        );
      case 'erase':
        return (
          <div style={styles.toolPanel}>
            <div style={styles.hint}>Click to erase objects and portals.</div>
            <div style={styles.title}>Brush Size</div>
            <div style={styles.toolRow}>
              {BRUSH_SIZES.map((s) => (
                <button
                  key={s}
                  onClick={() => setBrushSize(s)}
                  style={{
                    ...styles.toolButton,
                    ...(brushSize === s ? styles.activeTool : {}),
                  }}
                >
                  {s}x{s}
                </button>
              ))}
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <>
      <div style={styles.container}>
        <button
          onClick={togglePlaying}
          style={playing ? styles.stopButton : styles.playButton}
        >
          {playing ? 'Stop' : 'Play'}
        </button>

        {playing && (
          <div style={styles.hint}>
            WASD or arrows to move. Press Stop to return to editor.
          </div>
        )}

        {!playing && (
          <>
            <div style={styles.section}>
              <div style={styles.title}>File</div>
              <div style={styles.toolRow}>
                <button onClick={() => setShowNewMap(true)} style={styles.newMapButton}>
                  + New Map
                </button>
                <button onClick={handleSave} style={styles.toolButton}>Save</button>
                <button onClick={handleLoad} style={styles.toolButton}>Load</button>
              </div>
            </div>

            <div style={styles.separator} />

            <div style={styles.section}>
              <div style={styles.title}>Tools</div>
              <div style={styles.toolRow}>
                {TOOLS.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setTool(t.id)}
                    style={{
                      ...styles.toolButton,
                      ...(tool === t.id ? styles.activeTool : {}),
                    }}
                  >
                    {t.label} [{t.key}]
                  </button>
                ))}
              </div>
            </div>

            {renderToolPanel()}

            <div style={styles.separator} />

            <div style={styles.section}>
              <div style={styles.title}>View</div>
              <button onClick={toggleCollision} style={styles.toolButton}>
                {showCollision ? 'Hide' : 'Show'} Collision
              </button>
            </div>
          </>
        )}

        <div style={styles.info}>
          <div>{map.name}</div>
          <div>{map.width}x{map.height} | {map.id}</div>
        </div>
      </div>

      {showNewMap && <NewMapDialog onClose={() => setShowNewMap(false)} />}
    </>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '220px',
    height: '100%',
    backgroundColor: 'rgba(20, 20, 35, 0.95)',
    color: '#ccc',
    padding: '12px',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    fontFamily: 'monospace',
    fontSize: '12px',
    overflowY: 'auto',
  },
  section: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  separator: {
    borderTop: '1px solid #333',
  },
  title: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: '11px',
    textTransform: 'uppercase',
    letterSpacing: '1px',
  },
  toolRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '4px',
  },
  toolPanel: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    padding: '8px',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: '4px',
    border: '1px solid #333',
  },
  toolButton: {
    padding: '6px 10px',
    backgroundColor: '#333',
    color: '#ccc',
    border: '1px solid #555',
    borderRadius: '3px',
    cursor: 'pointer',
    fontSize: '11px',
  },
  newMapButton: {
    padding: '6px 10px',
    backgroundColor: '#2a4a2a',
    color: '#8f8',
    border: '1px solid #4a6a4a',
    borderRadius: '3px',
    cursor: 'pointer',
    fontSize: '11px',
    width: '100%',
  },
  activeTool: {
    backgroundColor: '#4a6fa5',
    borderColor: '#6a9fd5',
    color: '#fff',
  },
  colorRow: {
    display: 'flex',
    gap: '4px',
    flexWrap: 'wrap',
  },
  colorSwatch: {
    width: '28px',
    height: '28px',
    border: '2px solid #555',
    borderRadius: '3px',
    cursor: 'pointer',
  },
  activeColor: {
    borderColor: '#fff',
    boxShadow: '0 0 4px rgba(255,255,255,0.5)',
  },
  hint: {
    color: '#888',
    fontSize: '11px',
    lineHeight: '1.4',
  },
  playButton: {
    padding: '10px',
    backgroundColor: '#2a6a2a',
    color: '#8f8',
    border: '1px solid #4a8a4a',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '14px',
    fontFamily: 'monospace',
    fontWeight: 'bold',
    width: '100%',
  },
  stopButton: {
    padding: '10px',
    backgroundColor: '#6a2a2a',
    color: '#f88',
    border: '1px solid #8a4a4a',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '14px',
    fontFamily: 'monospace',
    fontWeight: 'bold',
    width: '100%',
  },
  info: {
    marginTop: 'auto',
    color: '#666',
    fontSize: '10px',
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
  },
};
