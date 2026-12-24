import { useRef } from 'react';
import { useRig } from '../store/rigStore';
import { polarToXY, xyToPolar } from '../domain/geometry';
import { kelvinToRgb } from '../domain/color';

const SIZE = 320;
const SCALE = 40; // px per metre — fits full 3.5m range (r=140) inside 320x320 with 20px margin
const CENTER = { x: SIZE / 2, y: SIZE / 2 };
const MAX_DISTANCE_M = 3.5;

function rgbCss(kelvin: number): string {
  const [r, g, b] = kelvinToRgb(kelvin);
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}

export function PlanView() {
  const svgRef = useRef<SVGSVGElement>(null);
  const rig = useRig((s) => s.rig);
  const selectedId = useRig((s) => s.selectedLightId);
  const updateLight = useRig((s) => s.updateLight);
  const selectLight = useRig((s) => s.selectLight);

  const activeId = selectedId ?? rig.lights[0]?.id ?? null;

  function onPointerDown(id: string, e: React.PointerEvent<SVGGElement>) {
    selectLight(id);
    if (typeof e.currentTarget.setPointerCapture === 'function') {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore synthetic pointer events in tests without an active pointer.
      }
    }
  }

  function onPointerUp(e: React.PointerEvent<SVGGElement>) {
    if (
      typeof e.currentTarget.releasePointerCapture === 'function' &&
      typeof e.currentTarget.hasPointerCapture === 'function' &&
      e.currentTarget.hasPointerCapture(e.pointerId)
    ) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture already ended.
      }
    }
  }

  function onPointerMove(id: string, e: React.PointerEvent<SVGGElement>) {
    const isDragging =
      e.buttons === 1 ||
      (typeof e.currentTarget.hasPointerCapture === 'function' &&
        e.currentTarget.hasPointerCapture(e.pointerId));
    if (!isDragging || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const p = {
      x: ((e.clientX - rect.left) / rect.width) * SIZE,
      y: ((e.clientY - rect.top) / rect.height) * SIZE,
    };
    const { angleDeg, distanceM } = xyToPolar(p, CENTER, SCALE);
    updateLight(id, { angleDeg, distanceM: Math.min(MAX_DISTANCE_M, Math.max(0.4, distanceM)) });
  }

  const camera = polarToXY(0, 1.4, SCALE, CENTER);
  const headTurnDeg = rig.subject.headTurnDeg ?? 0;
  const multiLight = rig.lights.length > 1;
  // Paint selected light last so it stays on top when two lights are near each other.
  const orderedLights = [...rig.lights].sort((a, b) =>
    a.id === activeId ? 1 : b.id === activeId ? -1 : 0
  );

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      className="diagram-svg"
      style={{ touchAction: 'none' }}
      aria-label="Plan (top-down)"
    >
      {/* Subtle architectural crosshairs & 1m / 2m / 3m / 3.5m distance rings */}
      <line x1={CENTER.x} y1={16} x2={CENTER.x} y2={SIZE - 16} stroke="rgba(255,255,255,0.06)" strokeWidth={1} />
      <line x1={16} y1={CENTER.y} x2={SIZE - 16} y2={CENTER.y} stroke="rgba(255,255,255,0.06)" strokeWidth={1} />
      <circle cx={CENTER.x} cy={CENTER.y} r={SCALE} fill="none" stroke="rgba(255,255,255,0.09)" strokeDasharray="2 3" />
      <circle cx={CENTER.x} cy={CENTER.y} r={SCALE * 2} fill="none" stroke="rgba(255,255,255,0.08)" strokeDasharray="2 3" />
      <circle cx={CENTER.x} cy={CENTER.y} r={SCALE * 3} fill="none" stroke="rgba(255,255,255,0.07)" strokeDasharray="2 3" />
      <circle
        cx={CENTER.x}
        cy={CENTER.y}
        r={SCALE * MAX_DISTANCE_M}
        fill="none"
        stroke="rgba(255,255,255,0.09)"
        strokeWidth={1}
      />

      {/* Distance ring labels */}
      {[1, 2, 3].map((m) => (
        <text
          key={`ring-${m}`}
          x={CENTER.x + SCALE * m - 3}
          y={CENTER.y - 4}
          fill="#68707d"
          fontSize={8.5}
          textAnchor="end"
          className="diagram-axis-label"
        >
          {m}m
        </text>
      ))}

      {/* Subtle cardinal angle ticks */}
      <text x={CENTER.x + 4} y={13} fill="#505763" fontSize={8.5} className="diagram-axis-label">180°</text>
      <text x={SIZE - 4} y={CENTER.y + 11} fill="#505763" fontSize={8.5} textAnchor="end" className="diagram-axis-label">90°</text>
      <text x={4} y={CENTER.y + 11} fill="#505763" fontSize={8.5} className="diagram-axis-label">270°</text>

      {/* Camera axis sightline */}
      <line
        x1={CENTER.x}
        y1={CENTER.y + 13}
        x2={camera.x}
        y2={camera.y - 10}
        stroke="rgba(91, 155, 248, 0.22)"
        strokeWidth={1}
        strokeDasharray="2 3"
      />

      {/* Talent marker (center, facing chevron synced with subject headTurnDeg) */}
      <g>
        <g transform={`rotate(${-headTurnDeg} ${CENTER.x} ${CENTER.y})`}>
          <path
            d={`M ${CENTER.x - 3.5} ${CENTER.y + 9.5} L ${CENTER.x} ${CENTER.y + 14.5} L ${CENTER.x + 3.5} ${CENTER.y + 9.5}`}
            fill="none"
            stroke="#5b9bf8"
            strokeWidth={1.6}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
        <circle
          cx={CENTER.x}
          cy={CENTER.y}
          r={9.5}
          fill="rgba(91, 155, 248, 0.2)"
          stroke="#5b9bf8"
          strokeWidth={1.8}
        />
        <circle cx={CENTER.x} cy={CENTER.y} r={3} fill="#5b9bf8" />
        <text
          x={CENTER.x}
          y={CENTER.y - 14}
          fill="#9ca3af"
          fontSize={9.5}
          fontWeight={500}
          textAnchor="middle"
        >
          Talent
        </text>
      </g>

      {/* Camera indicator (0°, 1.4m) */}
      <g>
        <path
          d={`M ${camera.x - 4} ${camera.y - 6} L ${camera.x - 5.5} ${camera.y - 10} L ${camera.x + 5.5} ${camera.y - 10} L ${camera.x + 4} ${camera.y - 6} Z`}
          fill="#23272f"
          stroke="rgba(255,255,255,0.28)"
          strokeWidth={1}
        />
        <rect
          x={camera.x - 9.5}
          y={camera.y - 6}
          width={19}
          height={12}
          rx={2.5}
          fill="#1a1d22"
          stroke="rgba(255,255,255,0.3)"
          strokeWidth={1.2}
        />
        <circle cx={camera.x} cy={camera.y} r={2.5} fill="none" stroke="#9ca3af" strokeWidth={1} />
        <text
          x={camera.x}
          y={camera.y + 17}
          fill="#9ca3af"
          fontSize={9.5}
          textAnchor="middle"
        >
          camera
        </text>
      </g>

      {/* Draggable light nodes */}
      {orderedLights.map((l) => {
        const pos = polarToXY(l.angleDeg, l.distanceM, SCALE, CENTER);
        const selected = l.id === activeId;
        const kelvinColor = rgbCss(l.kelvin);
        const labelY = pos.y < 36 ? pos.y + 22 : pos.y - 16;
        const labelX = Math.min(SIZE - 20, Math.max(20, pos.x));

        return (
          <g
            key={l.id}
            data-light-id={l.id}
            data-light-role={l.role}
            className="diagram-light-group"
            onPointerDown={(e) => onPointerDown(l.id, e)}
            onPointerMove={(e) => onPointerMove(l.id, e)}
            onPointerUp={onPointerUp}
          >
            <line
              x1={pos.x}
              y1={pos.y}
              x2={CENTER.x}
              y2={CENTER.y}
              stroke={selected ? '#f5c96b' : '#ffffff'}
              strokeOpacity={selected ? 0.45 : 0.2}
              strokeWidth={selected ? 1.25 : 1}
              strokeDasharray="3 3"
            />
            {selected && (
              <circle
                cx={pos.x}
                cy={pos.y}
                r={15}
                fill="rgba(245, 201, 107, 0.14)"
                stroke="rgba(245, 201, 107, 0.45)"
                strokeWidth={1}
              />
            )}
            <circle
              cx={pos.x}
              cy={pos.y}
              r={10.5}
              fill={kelvinColor}
              stroke={selected ? '#f5c96b' : '#2c313a'}
              strokeWidth={selected ? 2.5 : 1.5}
            />
            {multiLight && (
              <text
                x={pos.x}
                y={pos.y + 3.2}
                fill="#111214"
                fontSize={8.5}
                fontWeight={700}
                textAnchor="middle"
                style={{ pointerEvents: 'none' }}
              >
                {l.role[0].toUpperCase()}
              </text>
            )}
            <text
              x={labelX}
              y={labelY}
              fill={selected ? '#f2f3f5' : '#9ca3af'}
              fontSize={10}
              fontWeight={500}
              textAnchor="middle"
              className="diagram-readout"
              style={{ pointerEvents: 'none' }}
            >
              {Math.round(l.angleDeg)}°
            </text>
          </g>
        );
      })}
    </svg>
  );
}
