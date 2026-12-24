import type React from 'react';
import { useRig } from '../store/rigStore';
import { kelvinToRgb } from '../domain/color';

const DEFAULT_FILL_LIGHT = {
  role: 'fill' as const,
  modifier: 'strip' as const,
  modifierSizeCm: 120,
  angleDeg: 315,
  distanceM: 1.5,
  heightM: 1.4,
  tiltDeg: 0,
  power: 0.5,
  kelvin: 5600,
};

function pct(value: number, min: number, max: number): number {
  if (max <= min) return 0;
  return Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));
}

function sliderStyle(value: number, min: number, max: number, centered = false): React.CSSProperties {
  const p = pct(value, min, max);
  if (!centered) {
    return { '--pct': `${p}%` } as React.CSSProperties;
  }
  const start = Math.min(50, p);
  const end = Math.max(50, p);
  return {
    '--pct': `${p}%`,
    '--fill-start': `${start}%`,
    '--fill-end': `${end}%`,
  } as React.CSSProperties;
}

function kelvinCss(kelvin: number): string {
  const [r, g, b] = kelvinToRgb(kelvin);
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}

export function LightProperties() {
  const rig = useRig((s) => s.rig);
  const selectedId = useRig((s) => s.selectedLightId);
  const addLight = useRig((s) => s.addLight);
  const removeLight = useRig((s) => s.removeLight);
  const updateLight = useRig((s) => s.updateLight);
  const selectLight = useRig((s) => s.selectLight);
  const setExposure = useRig((s) => s.setExposure);

  const keyLight = rig.lights.find((l) => l.role === 'key') ?? rig.lights[0];
  const fillLight = rig.lights.find((l) => l.role === 'fill') ?? null;
  const extraLights = rig.lights.filter((l) => l.id !== keyLight?.id && l.id !== fillLight?.id);
  const light = rig.lights.find((l) => l.id === selectedId) ?? rig.lights[0];

  function onClickFill() {
    if (!fillLight) {
      addLight(DEFAULT_FILL_LIGHT);
      return;
    }
    selectLight(fillLight.id);
  }

  function onDisableFill() {
    if (!fillLight) return;
    removeLight(fillLight.id);
    if (keyLight) {
      selectLight(keyLight.id);
    }
  }

  return (
    <div className="inspector-root">
      <section className="inspector-section" aria-label="Camera">
        <div className="inspector-section-header">
          <span className="eyebrow">Camera</span>
        </div>

        <label className="control-field">
          <span className="control-header">
            <span className="control-label">Exposure</span>
            <span className="control-value">{rig.camera.exposure.toFixed(1)} EV</span>
          </span>
          <span className="slider-wrap slider-wrap--centered">
            <input
              type="range"
              className="studio-range studio-range--centered"
              min={-4}
              max={4}
              step={0.1}
              value={rig.camera.exposure}
              style={sliderStyle(rig.camera.exposure, -4, 4, true)}
              onChange={(e) => setExposure(parseFloat(e.target.value))}
            />
          </span>
        </label>
      </section>

      {light && (
        <>
          <div className="inspector-divider" aria-hidden="true" />

          <section className="inspector-section" aria-label="Selected light">
            <div className="inspector-section-header">
              <span className="inspector-heading">Selected light</span>
              <div className="light-role-tabs" role="group" aria-label="Studio lights">
                {keyLight && (
                  <button
                    type="button"
                    className={`role-tab${light.id === keyLight.id ? ' role-tab--active' : ''}`}
                    aria-pressed={light.id === keyLight.id}
                    onClick={() => selectLight(keyLight.id)}
                  >
                    KEY
                  </button>
                )}

                {fillLight ? (
                  <span
                    className={`role-chip${light.id === fillLight.id ? ' role-chip--active' : ' role-chip--enabled'}`}
                  >
                    <button
                      type="button"
                      className="role-chip-main"
                      aria-pressed={light.id === fillLight.id}
                      title="Select Fill light"
                      onClick={onClickFill}
                    >
                      <span className="role-dot role-dot--on" aria-hidden="true" />
                      FILL
                    </button>
                    <button
                      type="button"
                      className="role-chip-remove"
                      aria-label="Disable Fill light"
                      title="Turn off Fill light"
                      onClick={onDisableFill}
                    >
                      <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
                        <path
                          d="M2.25 2.25 7.75 7.75M7.75 2.25 2.25 7.75"
                          stroke="currentColor"
                          strokeWidth="1.4"
                          strokeLinecap="round"
                        />
                      </svg>
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    className="role-tab role-tab--off"
                    aria-pressed={false}
                    title="Enable Fill light"
                    onClick={onClickFill}
                  >
                    <span className="role-dot role-dot--off" aria-hidden="true" />
                    FILL
                  </button>
                )}

                {extraLights.map((l) => {
                  const isSelected = l.id === light.id;
                  return (
                    <button
                      key={l.id}
                      type="button"
                      className={`role-tab${isSelected ? ' role-tab--active' : ''}`}
                      aria-pressed={isSelected}
                      onClick={() => selectLight(l.id)}
                    >
                      {l.role.toUpperCase()}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Modifier subgroup */}
            <div className="inspector-subgroup">
              <span className="subgroup-title">Modifier</span>

              <label className="control-field">
                <span className="control-header">
                  <span className="control-label">Size</span>
                  <span className="control-value">{light.modifierSizeCm} cm</span>
                </span>
                <span className="slider-wrap">
                  <input
                    type="range"
                    className="studio-range"
                    min={20}
                    max={200}
                    step={5}
                    value={light.modifierSizeCm}
                    style={sliderStyle(light.modifierSizeCm, 20, 200)}
                    onChange={(e) => updateLight(light.id, { modifierSizeCm: parseInt(e.target.value, 10) })}
                  />
                </span>
              </label>

              <label className="control-field">
                <span className="control-header">
                  <span className="control-label">Feather</span>
                  <span className="control-value">{Math.round((light.feather ?? 0) * 100)}%</span>
                </span>
                <span className="slider-wrap">
                  <input
                    type="range"
                    className="studio-range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={light.feather ?? 0}
                    style={sliderStyle(light.feather ?? 0, 0, 1)}
                    onChange={(e) => updateLight(light.id, { feather: parseFloat(e.target.value) })}
                  />
                </span>
              </label>

              <label className="control-toggle">
                <span className="control-toggle-label">Grid (restrict spill)</span>
                <input
                  type="checkbox"
                  className="studio-switch"
                  checked={light.grid ?? false}
                  onChange={(e) => updateLight(light.id, { grid: e.target.checked })}
                />
              </label>
            </div>

            {/* Position subgroup */}
            <div className="inspector-subgroup">
              <span className="subgroup-title">Position</span>

              <label className="control-field">
                <span className="control-header">
                  <span className="control-label">Height</span>
                  <span className="control-value">{light.heightM.toFixed(2)} m</span>
                </span>
                <span className="slider-wrap">
                  <input
                    type="range"
                    className="studio-range"
                    min={0.2}
                    max={3}
                    step={0.05}
                    value={light.heightM}
                    style={sliderStyle(light.heightM, 0.2, 3)}
                    onChange={(e) => updateLight(light.id, { heightM: parseFloat(e.target.value) })}
                  />
                </span>
              </label>

              <label className="control-field">
                <span className="control-header">
                  <span className="control-label">Tilt</span>
                  <span className="control-value">{light.tiltDeg.toFixed(0)}°</span>
                </span>
                <span className="slider-wrap slider-wrap--centered">
                  <input
                    type="range"
                    className="studio-range studio-range--centered"
                    min={-60}
                    max={60}
                    step={1}
                    value={light.tiltDeg}
                    style={sliderStyle(light.tiltDeg, -60, 60, true)}
                    onChange={(e) => updateLight(light.id, { tiltDeg: parseInt(e.target.value, 10) })}
                  />
                </span>
              </label>
            </div>

            {/* Output subgroup */}
            <div className="inspector-subgroup">
              <span className="subgroup-title">Output</span>

              <label className="control-field">
                <span className="control-header">
                  <span className="control-label">Power</span>
                  <span className="control-value">{light.power.toFixed(2)}</span>
                </span>
                <span className="slider-wrap">
                  <input
                    type="range"
                    className="studio-range"
                    min={0}
                    max={3}
                    step={0.05}
                    value={light.power}
                    style={sliderStyle(light.power, 0, 3)}
                    onChange={(e) => updateLight(light.id, { power: parseFloat(e.target.value) })}
                  />
                </span>
              </label>

              <label className="control-field">
                <span className="control-header">
                  <span className="control-label">Colour</span>
                  <span className="control-value">
                    <span
                      className="kelvin-swatch"
                      style={{ backgroundColor: kelvinCss(light.kelvin) }}
                      aria-hidden="true"
                    />
                    {light.kelvin} K
                  </span>
                </span>
                <span className="slider-wrap">
                  <input
                    type="range"
                    className="studio-range studio-range--kelvin"
                    min={2000}
                    max={9000}
                    step={100}
                    value={light.kelvin}
                    style={sliderStyle(light.kelvin, 2000, 9000)}
                    onChange={(e) => updateLight(light.id, { kelvin: parseInt(e.target.value, 10) })}
                  />
                </span>
              </label>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
