import { useRef } from 'react';
import { useRig } from '../store/rigStore';
import { elevationToXY, xyToElevation } from '../domain/elevation';
import { SUBJECT_HEAD_Y } from '../domain/lightProps';
import { kelvinToRgb } from '../domain/color';

const WIDTH = 320;
const HEIGHT = 240;
const SCALE = 60; // px per metre
const ORIGIN = { x: 44, y: HEIGHT - 26 };

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

function rgbCss(kelvin: number): string {
  const [r, g, b] = kelvinToRgb(kelvin);
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}

export function ElevationView() {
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
      x: ((e.clientX - rect.left) / rect.width) * WIDTH,
      y: ((e.clientY - rect.top) / rect.height) * HEIGHT,
    };
    const { distanceM, heightM } = xyToElevation(p, SCALE, ORIGIN);
    updateLight(id, { distanceM: clamp(distanceM, 0.4, 3.5), heightM: clamp(heightM, 0.2, 3) });
  }

  const head = elevationToXY(0, SUBJECT_HEAD_Y, SCALE, ORIGIN);
  const floorRight = ORIGIN.x + 3.7 * SCALE;
  const gridRight = WIDTH - 14;
  const multiLight = rig.lights.length > 1;
  const orderedLights = [...rig.lights].sort((a, b) =>
    a.id === activeId ? 1 : b.id === activeId ? -1 : 0
  );

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="diagram-svg"
      style={{ touchAction: 'none' }}
      aria-label="Elevation (side)"
    >
      {/* Horizontal height guide lines (1m, 2m, 3m) */}
      {[1, 2, 3].map((m) => {
        const y = ORIGIN.y - m * SCALE;
        return (
          <g key={`h-${m}`}>
            <line
              x1={ORIGIN.x}
              y1={y}
              x2={gridRight}
              y2={y}
              stroke="rgba(255,255,255,0.06)"
              strokeDasharray="2 3"
            />
            <text
              x={ORIGIN.x - 10}
              y={y + 3}
              fill="#68707d"
              fontSize={9}
              textAnchor="end"
              className="diagram-axis-label"
            >
              {m}m
            </text>
          </g>
        );
      })}

      {/* Vertical distance ticks along floor (1m, 2m, 3m) */}
      {[1, 2, 3].map((d) => {
        const x = ORIGIN.x + d * SCALE;
        return (
          <g key={`d-${d}`}>
            <line
              x1={x}
              y1={ORIGIN.y - 3}
              x2={x}
              y2={ORIGIN.y + 3}
              stroke="rgba(255,255,255,0.16)"
              strokeWidth={1}
            />
            <text
              x={x}
              y={ORIGIN.y + 14}
              fill="#505763"
              fontSize={9}
              textAnchor="middle"
              className="diagram-axis-label"
            >
              {d}m
            </text>
          </g>
        );
      })}

      {/* Floor baseline */}
      <line x1={ORIGIN.x - 8} y1={ORIGIN.y} x2={gridRight} y2={ORIGIN.y} stroke="rgba(255,255,255,0.22)" strokeWidth={1.5} />
      <text x={Math.max(floorRight, gridRight)} y={ORIGIN.y + 15} fill="#68707d" fontSize={10} textAnchor="end">
        floor
      </text>

      {/* Talent posture & head marker */}
      <g>
        <line
          x1={ORIGIN.x}
          y1={ORIGIN.y}
          x2={head.x}
          y2={head.y + 11}
          stroke="#5b9bf8"
          strokeOpacity={0.75}
          strokeWidth={2.5}
          strokeLinecap="round"
        />
        <line
          x1={ORIGIN.x - 7}
          y1={head.y + 22}
          x2={ORIGIN.x + 7}
          y2={head.y + 22}
          stroke="#5b9bf8"
          strokeOpacity={0.55}
          strokeWidth={2}
          strokeLinecap="round"
        />
        <circle
          cx={head.x}
          cy={head.y}
          r={10.5}
          fill="rgba(91, 155, 248, 0.2)"
          stroke="#5b9bf8"
          strokeWidth={2}
        />
        <text x={head.x + 15} y={head.y - 8} fill="#9ca3af" fontSize={10} fontWeight={500} textAnchor="start">
          Talent
        </text>
      </g>

      {/* Draggable light nodes */}
      {orderedLights.map((l) => {
        const pos = elevationToXY(l.distanceM, l.heightM, SCALE, ORIGIN);
        const aimY = SUBJECT_HEAD_Y + Math.tan((l.tiltDeg * Math.PI) / 180) * l.distanceM;
        const aim = elevationToXY(0, aimY, SCALE, ORIGIN);
        const selected = l.id === activeId;
        const kelvinColor = rgbCss(l.kelvin);
        const labelY = pos.y < 32 ? pos.y + 24 : pos.y - 17;

        return (
          <g
            key={l.id}
            className="diagram-light-group"
            onPointerDown={(e) => onPointerDown(l.id, e)}
            onPointerMove={(e) => onPointerMove(l.id, e)}
            onPointerUp={onPointerUp}
          >
            <line
              x1={pos.x}
              y1={pos.y}
              x2={aim.x}
              y2={aim.y}
              stroke={selected ? '#f5c96b' : '#ffffff'}
              strokeOpacity={selected ? 0.45 : 0.2}
              strokeWidth={selected ? 1.25 : 1}
              strokeDasharray="3 3"
            />
            {selected && (
              <circle
                cx={pos.x}
                cy={pos.y}
                r={17}
                fill="rgba(245, 201, 107, 0.14)"
                stroke="rgba(245, 201, 107, 0.45)"
                strokeWidth={1}
              />
            )}
            <circle
              cx={pos.x}
              cy={pos.y}
              r={12}
              fill={kelvinColor}
              stroke={selected ? '#f5c96b' : '#2c313a'}
              strokeWidth={selected ? 2.5 : 1.5}
            />
            {multiLight && (
              <text
                x={pos.x}
                y={pos.y + 3.5}
                fill="#111214"
                fontSize={9}
                fontWeight={700}
                textAnchor="middle"
                style={{ pointerEvents: 'none' }}
              >
                {l.role[0].toUpperCase()}
              </text>
            )}
            <text
              x={pos.x}
              y={labelY}
              fill={selected ? '#f2f3f5' : '#9ca3af'}
              fontSize={10.5}
              fontWeight={500}
              textAnchor="middle"
              className="diagram-readout"
              style={{ pointerEvents: 'none' }}
            >
              {l.heightM.toFixed(1)}m
            </text>
          </g>
        );
      })}
    </svg>
  );
}
