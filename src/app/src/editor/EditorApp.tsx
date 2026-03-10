import { EditorCanvas } from './EditorCanvas';
import { Toolbar } from './Toolbar';

export function EditorApp() {
  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <div style={{ position: 'absolute', left: '220px', top: 0, right: 0, bottom: 0 }}>
        <EditorCanvas />
      </div>
      <Toolbar />
    </div>
  );
}
