import { useState } from 'react';
import { useEditorStore } from './editorStore';

const GROUND_COLORS = [
  { color: '#3a5a40', label: 'Grass' },
  { color: '#8B7355', label: 'Dirt' },
  { color: '#6B6B6B', label: 'Stone' },
  { color: '#2E4057', label: 'Water' },
  { color: '#4a4a4a', label: 'Cave' },
  { color: '#C2B280', label: 'Sand' },
];

interface Props {
  onClose: () => void;
}

export function NewMapDialog({ onClose }: Props) {
  const [id, setId] = useState('');
  const [name, setName] = useState('');
  const [width, setWidth] = useState(64);
  const [height, setHeight] = useState(64);
  const [baseColor, setBaseColor] = useState('#3a5a40');

  const newMap = useEditorStore((s) => s.newMap);

  const handleCreate = () => {
    const mapId = id.trim() || `map-${Date.now()}`;
    const mapName = name.trim() || 'Untitled';
    newMap(mapId, mapName, width, height, baseColor);
    onClose();
  };

  return (
    <div style={styles.overlay} onClick={onClose}>
      <div style={styles.dialog} onClick={(e) => e.stopPropagation()}>
        <div style={styles.dialogTitle}>New Map</div>

        <label style={styles.label}>
          Map ID
          <input
            style={styles.input}
            value={id}
            onChange={(e) => setId(e.target.value)}
            placeholder="e.g. forest-01"
          />
        </label>

        <label style={styles.label}>
          Name
          <input
            style={styles.input}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Dark Forest"
          />
        </label>

        <div style={styles.row}>
          <label style={styles.label}>
            Width
            <input
              style={styles.inputSmall}
              type="number"
              min={4}
              max={64}
              value={width}
              onChange={(e) => setWidth(Number(e.target.value))}
            />
          </label>
          <label style={styles.label}>
            Height
            <input
              style={styles.inputSmall}
              type="number"
              min={4}
              max={64}
              value={height}
              onChange={(e) => setHeight(Number(e.target.value))}
            />
          </label>
        </div>

        <div style={styles.label}>
          Base Color
          <div style={styles.colorRow}>
            {GROUND_COLORS.map((c) => (
              <button
                key={c.color}
                onClick={() => setBaseColor(c.color)}
                title={c.label}
                style={{
                  ...styles.colorSwatch,
                  backgroundColor: c.color,
                  ...(baseColor === c.color ? styles.activeColor : {}),
                }}
              />
            ))}
          </div>
        </div>

        <div style={styles.buttonRow}>
          <button style={styles.cancelButton} onClick={onClose}>Cancel</button>
          <button style={styles.createButton} onClick={handleCreate}>Create</button>
        </div>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  overlay: {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 100,
  },
  dialog: {
    backgroundColor: '#1e1e2e',
    border: '1px solid #444',
    borderRadius: '8px',
    padding: '24px',
    width: '340px',
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
    fontFamily: 'monospace',
    color: '#ccc',
  },
  dialogTitle: {
    fontSize: '16px',
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: '4px',
  },
  label: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
    fontSize: '12px',
    color: '#aaa',
  },
  input: {
    padding: '8px',
    backgroundColor: '#2a2a3a',
    border: '1px solid #555',
    borderRadius: '4px',
    color: '#fff',
    fontSize: '13px',
    fontFamily: 'monospace',
  },
  inputSmall: {
    padding: '8px',
    backgroundColor: '#2a2a3a',
    border: '1px solid #555',
    borderRadius: '4px',
    color: '#fff',
    fontSize: '13px',
    fontFamily: 'monospace',
    width: '100%',
  },
  row: {
    display: 'flex',
    gap: '12px',
  },
  colorRow: {
    display: 'flex',
    gap: '6px',
    marginTop: '4px',
  },
  colorSwatch: {
    width: '32px',
    height: '32px',
    border: '2px solid #555',
    borderRadius: '4px',
    cursor: 'pointer',
  },
  activeColor: {
    borderColor: '#fff',
    boxShadow: '0 0 6px rgba(255,255,255,0.5)',
  },
  buttonRow: {
    display: 'flex',
    gap: '8px',
    justifyContent: 'flex-end',
    marginTop: '8px',
  },
  cancelButton: {
    padding: '8px 16px',
    backgroundColor: '#333',
    color: '#ccc',
    border: '1px solid #555',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '12px',
    fontFamily: 'monospace',
  },
  createButton: {
    padding: '8px 16px',
    backgroundColor: '#4a6fa5',
    color: '#fff',
    border: '1px solid #6a9fd5',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '12px',
    fontFamily: 'monospace',
  },
};
