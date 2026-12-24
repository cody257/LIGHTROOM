import { useRef, useState } from 'react';
import { PlanView } from './diagram/PlanView';
import { ElevationView } from './diagram/ElevationView';
import { SubjectPoseView } from './diagram/SubjectPoseView';
import { LightProperties } from './panels/LightProperties';
import { useRig } from './store/rigStore';
import { createCaptureRenderer } from './render/createCaptureRenderer';
import { PRESETS } from './presets/presets';
import { GENERIC_HEAD, isAllowedSubjectFile } from './subject/subjectSource';
import type { Light } from './domain/types';

const renderer = createCaptureRenderer();

interface Capture {
  id: string;
  url: string;
}

const PRESET_SIGNATURES = PRESETS.map((p) => ({
  name: p.name,
  lights: p.build(),
}));

function lightMatchesTemplate(l: Light, t: Light): boolean {
  return (
    l.role === t.role &&
    l.modifierSizeCm === t.modifierSizeCm &&
    (l.feather ?? 0) === (t.feather ?? 0) &&
    (l.grid ?? false) === (t.grid ?? false) &&
    Math.abs(l.angleDeg - t.angleDeg) < 0.5 &&
    Math.abs(l.distanceM - t.distanceM) < 0.02 &&
    Math.abs(l.heightM - t.heightM) < 0.02 &&
    Math.abs(l.tiltDeg - t.tiltDeg) < 0.5 &&
    Math.abs(l.power - t.power) < 0.01 &&
    l.kelvin === t.kelvin
  );
}

function lightsMatchPreset(current: Light[], template: Light[]): boolean {
  const templateHasFill = template.some((l) => l.role === 'fill');
  if (templateHasFill) {
    if (current.length !== template.length) return false;
    return current.every((l, i) => lightMatchesTemplate(l, template[i]));
  }
  const nonFill = current.filter((l) => l.role !== 'fill');
  if (nonFill.length !== template.length) return false;
  return nonFill.every((l, i) => lightMatchesTemplate(l, template[i]));
}

function BrandEmblem() {
  return (
    <svg className="studio-brand-mark" viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#1a1d22" stroke="rgba(255,255,255,0.12)" strokeWidth="2" />
      <circle cx="32" cy="30" r="14" fill="none" stroke="#f5c96b" strokeWidth="4" />
      <circle cx="32" cy="30" r="6" fill="#f5c96b" />
      <path d="M22 48h20" stroke="#f2f3f5" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

function ShutterIcon() {
  return (
    <svg className="btn-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="8" cy="8" r="2.5" fill="currentColor" />
      <path d="M8 1.75v2M8 12.25v2M1.75 8h2M12.25 8h2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

function ResetIcon() {
  return (
    <svg className="btn-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M3.25 7.75A4.75 4.75 0 1 1 4.65 11.1"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M2.5 4.5v3.25h3.25"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function UploadIcon() {
  return (
    <svg className="btn-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M8 10.5V3.25M8 3.25 5.25 6M8 3.25 10.75 6"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M3 11.25v1.25a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-1.25"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ViewfinderReticle() {
  return (
    <svg className="stage-empty-reticle" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <circle cx="20" cy="20" r="11" stroke="currentColor" strokeWidth="1" strokeDasharray="3 3" />
      <circle cx="20" cy="20" r="2.5" stroke="currentColor" strokeWidth="1" />
      <path d="M20 4v5M20 31v5M4 20h5M31 20h5" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}

export function App() {
  const [captures, setCaptures] = useState<Capture[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [subjectError, setSubjectError] = useState<string | null>(null);
  const seq = useRef(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const lights = useRig((s) => s.rig.lights);
  const setLights = useRig((s) => s.setLights);
  const resetRig = useRig((s) => s.resetRig);
  const subjectModel = useRig((s) => s.rig.subject.model);
  const setSubjectModel = useRig((s) => s.setSubjectModel);

  async function capture() {
    setBusy(true);
    try {
      const url = await renderer.render(useRig.getState().rig);
      const id = `cap-${seq.current++}`;
      setCaptures((c) => [{ id, url }, ...c].slice(0, 12));
      setSelected([id]);
    } finally {
      setBusy(false);
    }
  }

  function toggleSelect(id: string) {
    setSelected((sel) => (sel.includes(id) ? sel.filter((s) => s !== id) : [...sel, id].slice(-2)));
  }

  function onUploadSubject(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!isAllowedSubjectFile(file)) {
      setSubjectError('Use a .glb or .gltf file under 50 MB');
      return;
    }
    setSubjectError(null);
    setSubjectModel(URL.createObjectURL(file));
  }

  function onResetSubject() {
    setSubjectModel(GENERIC_HEAD);
    setSubjectError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function applyPreset(preset: (typeof PRESETS)[number]) {
    const built = preset.build();
    const builtHasFill = built.some((l) => l.role === 'fill');
    const state = useRig.getState();
    const existingFill = state.rig.lights.find((l) => l.role === 'fill');

    if (!builtHasFill && existingFill) {
      const wasEditingFill = state.selectedLightId === existingFill.id;
      setLights([...built, existingFill]);
      if (wasEditingFill) {
        state.selectLight(existingFill.id);
      }
      return;
    }

    setLights(built);
  }

  const chosen = captures.filter((c) => selected.includes(c.id));
  const compare = chosen.length === 2;
  const customSubject = subjectModel !== GENERIC_HEAD;
  const activePresetName = PRESET_SIGNATURES.find((p) => lightsMatchPreset(lights, p.lights))?.name ?? null;

  return (
    <div className="studio-shell">
      <header className="studio-header">
        <div className="studio-brand">
          <BrandEmblem />
          <h1 className="studio-wordmark">LIGHT ROOM</h1>
        </div>

        <div className="header-divider" aria-hidden="true" />

        <nav className="presets-bar" aria-label="Lighting presets">
          <span className="presets-label">Presets</span>
          {PRESETS.map((p) => {
            const isActive = activePresetName === p.name;
            return (
              <button
                key={p.name}
                type="button"
                title={p.description}
                aria-pressed={isActive}
                className={`preset-btn${isActive ? ' preset-btn--active' : ''}`}
                onClick={() => applyPreset(p)}
              >
                {p.name}
              </button>
            );
          })}
        </nav>

        <div className="header-actions">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={resetRig}
            title="Restore the default lighting (keeps your subject)"
          >
            <ResetIcon />
            <span>Reset</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={capture}
            disabled={busy}
          >
            {busy ? <span className="btn-spinner" aria-hidden="true" /> : <ShutterIcon />}
            <span>{busy ? 'Rendering…' : 'Capture'}</span>
          </button>
        </div>
      </header>

      <main className="studio-workspace">
        <aside className="studio-dock" aria-label="Studio lighting diagrams and subject">
          <div className="dock-diagrams">
            <section className="diagram-card">
              <div className="diagram-header">
                <span className="eyebrow">Plan (top-down)</span>
                <span className="diagram-meta">{lights.length} {lights.length === 1 ? 'light' : 'lights'}</span>
              </div>
              <PlanView />
            </section>

            <section className="diagram-card">
              <div className="diagram-header">
                <span className="eyebrow">Elevation (side)</span>
                <span className="diagram-meta">0.2–3.0m</span>
              </div>
              <ElevationView />
            </section>

            <SubjectPoseView />
          </div>

          <section className="subject-card" aria-label="Subject model">
            <div className="subject-header">
              <span className="subject-status">
                Subject: <span className="subject-status-value">{customSubject ? 'your model' : 'generic head'}</span>
              </span>
              <span className="diagram-meta">.glb / .gltf</span>
            </div>

            <div className="subject-controls">
              <label className="subject-upload-trigger">
                <UploadIcon />
                <span>Upload .glb / .gltf</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".glb,.gltf"
                  onChange={onUploadSubject}
                  className="sr-only-input"
                />
              </label>
              {customSubject && (
                <button
                  type="button"
                  className="btn btn-ghost subject-reset-btn"
                  onClick={onResetSubject}
                >
                  Reset
                </button>
              )}
            </div>

            {subjectError && (
              <div className="subject-error" role="alert">
                {subjectError}
              </div>
            )}
          </section>
        </aside>

        <section className="studio-stage-col" aria-label="Portrait capture stage">
          <div className="capture-stage">
            {chosen.length === 0 && (
              <div className="stage-empty">
                <span className="stage-empty-corner stage-empty-corner--tl" aria-hidden="true" />
                <span className="stage-empty-corner stage-empty-corner--tr" aria-hidden="true" />
                <span className="stage-empty-corner stage-empty-corner--bl" aria-hidden="true" />
                <span className="stage-empty-corner stage-empty-corner--br" aria-hidden="true" />
                <ViewfinderReticle />
                <span className="stage-empty-text">Press Capture to shoot</span>
              </div>
            )}

            {chosen.length === 1 && (
              <div className="capture-single">
                <img
                  key={chosen[0].id}
                  src={chosen[0].url}
                  alt="capture"
                  className="capture-single-img"
                />
              </div>
            )}

            {compare && (
              <div className="capture-compare" data-testid="compare-stage">
                {chosen.map((c, idx) => (
                  <div key={c.id} className="capture-compare-slot">
                    <span className="stage-badge" aria-label={`Compare slot ${idx === 0 ? 'A' : 'B'}`}>
                      {idx === 0 ? 'A' : 'B'}
                    </span>
                    <img src={c.url} alt="capture" className="capture-compare-img" />
                  </div>
                ))}
              </div>
            )}
          </div>

          {captures.length > 0 && (
            <section className="gallery-panel" aria-label="Capture gallery">
              <div className="gallery-header">
                <span className="gallery-helper">Gallery — click to view, click two to compare</span>
                <span className="gallery-count">{captures.length}/12</span>
              </div>
              <div className="gallery-strip">
                {captures.map((c) => {
                  const isSelected = selected.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className={`gallery-thumb-btn${isSelected ? ' gallery-thumb-btn--selected' : ''}`}
                      aria-pressed={isSelected}
                      onClick={() => toggleSelect(c.id)}
                    >
                      <img src={c.url} alt="thumbnail" className="gallery-thumb-img" />
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </section>

        <aside className="studio-inspector" aria-label="Camera and light inspector">
          <LightProperties />
        </aside>
      </main>
    </div>
  );
}
