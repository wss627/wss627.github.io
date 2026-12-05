import React, { useEffect, useRef, useState } from 'react';
import { CUBE_VARIATIONS, mountCubeLookdev } from './cube-lookdev';
import './cube-lookdev.css';

export default function CubeLookdevStudio() {
  const canvasRef = useRef(null);
  const controllerRef = useRef(null);
  const [active, setActive] = useState('A');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const preset = params.get('v')?.toUpperCase();
    const initial = preset && CUBE_VARIATIONS[preset] ? preset : 'A';
    setActive(initial);

    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const controller = mountCubeLookdev(canvas, initial);
    controllerRef.current = controller;

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  const handleSelect = (key) => {
    setActive(key);
    controllerRef.current?.applyVariation(key);
  };

  const current = CUBE_VARIATIONS[active];

  return (
    <div className="lookdev-root">
      <header className="lookdev-topbar">
        <span className="lookdev-brand">LUCY PORTFOLIO® · GLASS CUBE STUDY</span>
        <span className="lookdev-hint">Drag to inspect reflections &amp; silhouette</span>
      </header>

      <canvas
        ref={canvasRef}
        className="lookdev-canvas"
        aria-label={`3D smoky frosted glass sculpture — Variation ${current.id}: ${current.name}`}
      />

      <footer className="lookdev-controls">
        <p className="lookdev-caption">
          <strong>Variation {current.id} — {current.name}</strong>
          <span>{current.subtitle}</span>
        </p>
        <div className="lookdev-tabs" role="tablist" aria-label="Glass cube material variations">
          {Object.values(CUBE_VARIATIONS).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active === item.id}
              className={`lookdev-tab ${active === item.id ? 'is-active' : ''}`}
              onClick={() => handleSelect(item.id)}
            >
              <span className="lookdev-tab-key">{item.id}</span>
              <span>{item.name}</span>
            </button>
          ))}
        </div>
      </footer>
    </div>
  );
}
