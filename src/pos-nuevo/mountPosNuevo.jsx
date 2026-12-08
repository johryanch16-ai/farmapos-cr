import React from 'react';
import { createRoot } from 'react-dom/client';
import './pos-nuevo.css';
import PosNuevoApp from './PosNuevoApp';

let mountedRoot = null;

export function mountPosNuevo() {
  const container = document.getElementById('pos-nuevo-root');
  if (!container || mountedRoot) return;
  mountedRoot = createRoot(container);
  mountedRoot.render(
    <React.StrictMode>
      <PosNuevoApp />
    </React.StrictMode>
  );
}
