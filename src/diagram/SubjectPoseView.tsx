import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useRig } from '../store/rigStore';
import { loadSubjectHead } from '../subject/loadSubject';
import { SUBJECT_HEAD_Y } from '../domain/lightProps';

const SNAP_ANGLES = [
  { deg: -90, label: '-90°', title: 'Left profile (-90°)' },
  { deg: -45, label: '-45°', title: 'Three-quarter left (-45°)' },
  { deg: 0, label: '0°', title: 'Face-on (0°)' },
  { deg: 45, label: '+45°', title: 'Three-quarter right (+45°)' },
  { deg: 90, label: '+90°', title: 'Right profile (+90°)' },
] as const;

function formatAngle(deg: number): string {
  if (deg > 0) return `+${deg}°`;
  return `${deg}°`;
}

function sliderStyle(deg: number): React.CSSProperties {
  const p = ((deg + 90) / 180) * 100;
  const start = Math.min(50, p);
  const end = Math.max(50, p);
  return {
    '--pct': `${p}%`,
    '--fill-start': `${start}%`,
    '--fill-end': `${end}%`,
  } as React.CSSProperties;
}

export function SubjectPoseView() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ startX: number; startDeg: number } | null>(null);
  const renderSceneRef = useRef<(() => void) | null>(null);
  const pivotRef = useRef<THREE.Group | null>(null);

  const headTurnDeg = useRig((s) => s.rig.subject.headTurnDeg);
  const subjectModel = useRig((s) => s.rig.subject.model);
  const setHeadTurn = useRig((s) => s.setHeadTurn);
  const headTurnRef = useRef(headTurnDeg);
  headTurnRef.current = headTurnDeg;

  const [webglReady, setWebglReady] = useState(false);

  // Initialize lightweight on-demand WebGL preview scene once
  useEffect(() => {
    const canvas = canvasRef.current;
    const viewport = viewportRef.current;
    if (!canvas || !viewport || typeof WebGLRenderingContext === 'undefined') return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    } catch {
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.1, 20);
    camera.position.set(0, SUBJECT_HEAD_Y, 0.92);
    camera.lookAt(0, SUBJECT_HEAD_Y, 0);

    // Subtle studio reference lighting so facial planes & profile read clearly
    const keyLight = new THREE.DirectionalLight(0xfff4e6, 2.2);
    keyLight.position.set(0.8, SUBJECT_HEAD_Y + 0.9, 1.4);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xcbdcff, 0.75);
    fillLight.position.set(-1.1, SUBJECT_HEAD_Y + 0.2, 0.9);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xf5c96b, 0.65);
    rimLight.position.set(0, SUBJECT_HEAD_Y + 0.5, -1.2);
    scene.add(rimLight);

    const ambient = new THREE.AmbientLight(0xffffff, 0.22);
    scene.add(ambient);

    const pivot = new THREE.Group();
    pivot.rotation.y = (headTurnRef.current * Math.PI) / 180;
    scene.add(pivot);
    pivotRef.current = pivot;

    const resizeAndRender = () => {
      if (!renderer) return;
      const w = Math.max(120, Math.round(viewport.clientWidth));
      const h = Math.max(80, Math.round(viewport.clientHeight));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    };

    renderSceneRef.current = () => {
      if (!renderer) return;
      renderer.render(scene, camera);
    };

    resizeAndRender();
    setWebglReady(true);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(resizeAndRender);
      ro.observe(viewport);
    }

    return () => {
      ro?.disconnect();
      renderSceneRef.current = null;
      pivotRef.current = null;
      renderer?.dispose();
    };
  }, []);

  // Load (or swap) the 3D subject model into the preview pivot
  useEffect(() => {
    let cancelled = false;
    const pivot = pivotRef.current;
    if (!pivot || !webglReady) return;

    loadSubjectHead(subjectModel).then((loaded) => {
      if (cancelled || !pivotRef.current) return;
      pivotRef.current.clear();
      pivotRef.current.add(loaded.clone(true));
      pivotRef.current.rotation.y = (headTurnRef.current * Math.PI) / 180;
      renderSceneRef.current?.();
    });

    return () => {
      cancelled = true;
    };
  }, [subjectModel, webglReady]);

  // Rotate pivot on demand whenever headTurnDeg changes
  useEffect(() => {
    const pivot = pivotRef.current;
    if (!pivot) return;
    pivot.rotation.y = (headTurnDeg * Math.PI) / 180;
    renderSceneRef.current?.();
  }, [headTurnDeg]);

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    dragRef.current = { startX: e.clientX, startDeg: headTurnDeg };
    if (typeof e.currentTarget.setPointerCapture === 'function') {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore synthetic pointer events in tests.
      }
    }
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    // 1.1px drag per degree feels direct and controlled across the 180° sweep
    setHeadTurn(dragRef.current.startDeg + dx * 0.9);
  }

  function onPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    dragRef.current = null;
    if (
      typeof e.currentTarget.releasePointerCapture === 'function' &&
      typeof e.currentTarget.hasPointerCapture === 'function' &&
      e.currentTarget.hasPointerCapture(e.pointerId)
    ) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if capture already ended.
      }
    }
  }

  return (
    <section className="diagram-card pose-card" aria-label="Subject angle">
      <div className="diagram-header">
        <span className="eyebrow">Subject angle</span>
        <span className="diagram-meta pose-readout">{formatAngle(headTurnDeg)}</span>
      </div>

      <div
        ref={viewportRef}
        className="pose-viewport"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        title="Drag left or right to rotate subject (-90° to +90°)"
      >
        <canvas ref={canvasRef} className="pose-canvas" aria-hidden="true" />
        <span className="pose-drag-hint pose-drag-hint--left" aria-hidden="true">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path d="M7.5 2.5 4 6l3.5 3.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <span className="pose-drag-hint pose-drag-hint--right" aria-hidden="true">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path d="M4.5 2.5 8 6 4.5 9.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </div>

      <label className="pose-slider-field">
        <span className="sr-only-input">Subject rotation</span>
        <span className="slider-wrap slider-wrap--centered">
          <input
            type="range"
            className="studio-range studio-range--centered pose-range"
            min={-90}
            max={90}
            step={1}
            value={headTurnDeg}
            style={sliderStyle(headTurnDeg)}
            onChange={(e) => setHeadTurn(parseInt(e.target.value, 10))}
          />
        </span>
      </label>

      <div className="pose-presets" role="group" aria-label="Subject angle presets">
        {SNAP_ANGLES.map((a) => {
          const isActive = headTurnDeg === a.deg;
          return (
            <button
              key={a.deg}
              type="button"
              title={a.title}
              aria-pressed={isActive}
              className={`pose-pill${isActive ? ' pose-pill--active' : ''}`}
              onClick={() => setHeadTurn(a.deg)}
            >
              {a.label}
            </button>
          );
        })}
      </div>
    </section>
  );
}
