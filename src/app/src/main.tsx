import React from 'react';
import ReactDOM from 'react-dom/client';
import { GameCanvas } from '@ui/GameCanvas';
import { EditorApp } from './editor/EditorApp';

function App() {
  const isEditor = window.location.hash === '#editor';
  return isEditor ? <EditorApp /> : <GameCanvas />;
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
