# LIGHT ROOM — DESIGN.md

**Status:** Locked (approved for implementation)
**Target App:** `lightroom.csi.run` (`cody257/LIGHTROOM`, Cloudflare Pages auto-deploy)
**Hard Constraint:** 100% functional and control parity — preserve every existing button, slider, checkbox, preset, diagram drag behavior, subject upload/reset workflow, and gallery A/B compare behavior. Do not remove, rename away, or break any control. Do not modify `src/domain/`, `src/render/`, `src/presets/`, `src/subject/`, or `src/store/` behavior.

---

## 1. Visual Direction
**Aesthetic:** Calibrated optical darkroom & gaffer's lighting desk.
- **Color-neutral dark surfaces** (zero blue/purple cast) so the user judges portrait shadow density, falloff, and Kelvin color temperature accurately.
- **Canvas-first hierarchy:** The 3:4 portrait capture viewport anchors the center of the workspace; diagrams and precision controls frame it quietly without competing for attention.
- **Tungsten Gold accent (`#F5C96B`):** Matches `public/favicon.svg` and the active light node — reserved strictly for the primary Capture action, active light highlight, active focus rings, and selected gallery frames.
- **Restraint:** Hairline borders (`1px`), optical alignment, zero marketing copy, zero glassmorphism/neon clutter, zero hidden modals for core controls.

---

## 2. Spacing & Geometry (4px Base Grid)
- **Spacing scale:** `4, 8, 12, 16, 20, 24, 32px` (strictly 4px multiples).
- **Border radius:** `4px` (thumbnails, badges), `6px` (buttons, pills, inputs), `8px` (diagram frames, cards), `12px` (hero capture stage).
- **Elevation:** Flat tonal surface hierarchy separated by `1px` hairlines (`--border-subtle` / `--border-default`); avoid heavy drop shadows.

---

## 3. Color & Surface Tokens (`src/styles/tokens.css`)
```css
:root {
  /* Surfaces (color-neutral studio graphite) */
  --bg-app: #0b0c0e;
  --bg-well: #060708;
  --bg-surface: #121417;
  --bg-diagram: #0e1013;
  --bg-elevated: #1a1d22;
  --bg-hover: #23272f;

  /* Borders */
  --border-subtle: rgba(255, 255, 255, 0.07);
  --border-default: rgba(255, 255, 255, 0.12);
  --border-strong: rgba(255, 255, 255, 0.22);

  /* Text */
  --text-primary: #f2f3f5;
  --text-secondary: #9ca3af;
  --text-muted: #68707d;

  /* Accent (Tungsten Gold) */
  --accent: #f5c96b;
  --accent-hover: #f8d688;
  --accent-muted: rgba(245, 201, 107, 0.14);
  --accent-ink: #111214;

  /* Semantic */
  --talent: #5b9bf8;
  --danger: #f06a5b;
  --danger-bg: rgba(240, 106, 91, 0.12);

  /* Typography */
  --font-sans: 'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  --font-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;

  /* Spacing (4px base) */
  --sp-1: 4px;
  --sp-2: 8px;
  --sp-3: 12px;
  --sp-4: 16px;
  --sp-5: 20px;
  --sp-6: 24px;
  --sp-8: 32px;

  /* Radii */
  --r-sm: 4px;
  --r-md: 6px;
  --r-lg: 8px;
  --r-xl: 12px;
}
```

---

## 4. Typography
- **Fonts (`index.html`):** Load Google Fonts `Inter` (weights `400;500;600`) and `JetBrains Mono` (weights `400;500;600`) with `display=swap` and `preconnect` hints to `https://fonts.googleapis.com` and `https://fonts.gstatic.com`, falling back cleanly to system UI/monospace.
- **Tabular Numerals:** `font-variant-numeric: tabular-nums` is **mandatory** on all live numeric values (EV, cm, %, m, °, power, K, and SVG angle/height labels) so readouts never jitter while dragging.
- **Type Scale:**
  - Brand wordmark: `13px`, weight `600`, uppercase, `letter-spacing: 0.14em`, paired with an 18px vector aperture/lamp mark matching `public/favicon.svg`.
  - Section eyebrows / diagram labels: `11px`, weight `600`, uppercase, `letter-spacing: 0.08em`, `--text-muted`.
  - Control labels: `12.5px`, weight `500`, `--text-secondary`.
  - Live numeric readouts: `12px`, `--font-mono`, weight `500`, `--text-primary`, right-aligned on the same row as the control label.

---

## 5. Layout Architecture (Canvas-First Studio Workbench)

### Top Studio Bar (`48px` height, `padding: 0 16px`, bottom hairline border)
- **Left:** Vector emblem + `LIGHT ROOM` wordmark + vertical hairline + **Presets** pill bar (`Butterfly`, `Loop`, `Rembrandt`, `Split`, `Clamshell`, preserving `title={p.description}`).
- **Right:**
  - **Reset** button: subtle outlined/ghost button with crisp 14px vector reset icon + `"Reset"`, preserving `title="Restore the default lighting (keeps your subject)"`.
  - **Capture** button: primary Tungsten Gold (`--accent` fill, `--accent-ink` text) with crisp 14px vector shutter icon + `"Capture"` (switches to subtle spinner + `"Rendering…"` while `busy`).

### Main Workspace — Desktop (`>= 1100px`, viewport-fitted at `1600×1000` with zero awkward outer scroll)
3-column CSS Grid: `352px minmax(0, 1fr) 288px` inside `100dvh` (`height: calc(100dvh - 48px)`).
1. **Left Dock (`352px`, `--bg-surface`, right hairline border, internal `overflow-y: auto` if short viewport):**
   - **Plan (top-down)** diagram card:
     - Responsive SVG with `viewBox="0 0 320 320"` (`width: 100%; height: auto; touch-action: none`).
     - Architectural dark grid (`--bg-diagram`) scaled at `40 px/m` with concentric `1m`, `2m`, `3m` dashed rings plus a `3.5m` outer boundary ring (`r = 40, 80, 120, 140` with axis crosshairs & distance labels) so the full `0.4–3.5 m` throw never clips off-canvas; Talent marker at center with a facing chevron synced to `headTurnDeg`; crisp vector Camera indicator at `(0°, 1.4m)`.
     - Light nodes tinted subtly by `kelvinToRgb(light.kelvin)` core with Tungsten Gold selection ring (`--accent`), dashed aim ray to center, and `tabular-nums` `{Math.round(l.angleDeg)}°` readout (active light painted last so overlapping nodes stay grabbable).
     - Pointer capture (`setPointerCapture`) + `viewBox`-scaled pointer coordinates so drags stay locked and accurate at any rendered size.
   - **Elevation (side)** diagram card:
     - Responsive SVG with `viewBox="0 0 320 240"` (`width: 100%; height: auto; touch-action: none`).
     - Subtle horizontal height ticks (`1m`, `2m`, `3m`), crisp floor baseline + `"floor"` label, Talent head/posture marker + `"Talent"` label, live tilt aim ray (`tiltDeg`), matching Kelvin-tinted draggable light nodes + `{l.heightM.toFixed(1)}m` readout.
     - Pointer capture + `viewBox`-scaled coordinates; exact `distanceM` (`0.4–3.5`) and `heightM` (`0.2–3.0`) clamping preserved.
   - **Subject angle (`SubjectPoseView.tsx`)** card (directly beneath Elevation):
     - Lightweight on-demand Three.js preview of the active subject head (generic or uploaded `.glb`/`.gltf`), draggable horizontally across `-90°` to `+90°`.
     - Centered `-90°` to `+90°` slider (`1°` steps, `0°` center tick, tabular degree readout) plus 5 quick-snap pills: `-90°` (left profile), `-45°`, `0°` (face-on), `+45°`, `+90°` (right profile).
     - Syncs with the Plan View Talent facing chevron and rotates the subject around its vertical centroid pivot on Capture.
   - **Subject** footer card:
     - Status label (`Subject: generic head` / `Subject: your model`).
     - Clean styled upload trigger wrapping/labeling the native `<input type="file" accept=".glb,.gltf" />` (so native file picker and Testing Library queries remain intact).
     - Conditional `Reset` button when `customSubject` is active.
     - Inline error notice (`--danger` / `--danger-bg`) showing `'Use a .glb or .gltf file under 50 MB'` when invalid.

2. **Center Canvas (`1fr`, `--bg-app`):**
   - **Hero Capture Stage (`--bg-well`, `border: 1px solid var(--border-subtle)`, `border-radius: var(--r-xl)`):**
     - Fills available center area cleanly.
     - **Empty state:** Subtle 3:4 viewfinder corner guides + aperture hairline + `"Press Capture to shoot"`.
     - **Single capture:** Centered 3:4 portrait (`object-fit: contain`, constrained to stage height so it never clips).
     - **A/B Compare (2 selected):** Clean 50/50 split with `12px` gutter and subtle `A` / `B` corner badges.
   - **Filmstrip Gallery** (rendered below stage when `captures.length > 0`, up to 12 captures):
     - Header label: `"Gallery — click to view, click two to compare"`.
     - Horizontal strip of crisp 3:4 thumbnails (`56×75px` desktop), `border-radius: 4px`, `2px solid var(--accent)` ring on selected shots.

3. **Right Inspector (`288px`, `--bg-surface`, left hairline border, `overflow-y: auto`):**
   - **Camera** section:
     - `Exposure` slider (`-4` to `4`, step `0.1`, `{rig.camera.exposure.toFixed(1)} EV`) with subtle `0` center tick mark.
   - **Selected light** section (`KEY` and `FILL` always visible in the header; `FILL` starts unselected/off by default, clicking `FILL` adds and selects it, and once enabled it persists across single-light preset switches until disabled via `×` on the `FILL` chip or top-bar `Reset`):
     - *Modifier* subgroup:
       - `Size` (`20–200`, step `5`, `{light.modifierSizeCm} cm`)
       - `Feather` (`0–1`, step `0.05`, `{Math.round((light.feather ?? 0) * 100)}%`)
       - `Grid (restrict spill)` custom-styled accessible checkbox/switch (`checked={light.grid ?? false}`)
     - *Position* subgroup:
       - `Height` (`0.2–3`, step `0.05`, `{light.heightM.toFixed(2)} m`)
       - `Tilt` (`-60–60`, step `1`, `{light.tiltDeg.toFixed(0)}°`, with `0°` center tick)
     - *Output* subgroup:
       - `Power` (`0–3`, step `0.05`, `{light.power.toFixed(2)}`)
       - `Colour` (`2000–9000`, step `100`, `{light.kelvin} K`) with subtle black-body gradient track (`#ff9329` → `#fff4e8` → `#bfd8ff`) and live Kelvin color swatch dot.

### Responsive Breakpoints
- **Tablet (`768px – 1099px`):** Presets wrap cleanly below the top bar or scroll horizontally; Center Canvas sits full-width on top (`min-height: 420px`), with Left Diagrams and Right Inspector arranged in a balanced 2-column grid beneath it.
- **Mobile (`< 768px`):** Sticky compact top bar (`LIGHT ROOM` + `Reset` + `Capture`) → horizontally scrollable Presets strip → Capture Stage + Filmstrip Gallery → Plan & Elevation diagrams (fluid width with touch drag via `viewBox` scaling) → Camera & Light Inspector → Subject upload. All interactive controls maintain `>= 40px` touch target height.

---

## 6. Styling & Interaction Craft
- **Zero-dependency CSS:** Create `src/styles/tokens.css` and `src/styles/studio.css`, imported from `src/main.tsx`. Clean up inline body styles in `index.html` to align with `--bg-app` / `--text-primary`.
- **Custom Range Sliders:** 4px recessed track (`--bg-elevated`), dynamic progress fill via CSS custom property `--pct`, crisp 14px circular thumb (`#f2f3f5` with dark hairline border, hover scale `1.1`, active `--accent` border), and visible keyboard `:focus-visible` ring (`2px solid var(--accent)`, `2px` offset).
- **Vector Icons:** Crisp inline 14–16px SVG icons (no raw `📷`/`↺` emojis; no extra icon library package).
- **Motion:** Subtle `120ms ease` transitions on buttons, pills, thumbnails, and slider thumbs; honor `@media (prefers-reduced-motion: reduce)`.

---

## 7. Verification & Parity Tests
- Keep all 12 existing test suites (58 tests + `setHeadTurn` store test) passing unchanged.
- `src/App.test.tsx` covers 8 focused React Testing Library parity & feature tests:
  1. All primary controls, 5 presets, diagrams, subject upload, Exposure, and all 7 Selected Light controls render with exact `min`/`max`/`step` attributes.
  2. Adjusting Exposure and all 7 light controls updates the Zustand rig store and formatted readouts.
  3. Clicking `Clamshell` loads 2 lights; clicking `Reset` restores defaults while preserving a custom subject.
  4. Invalid subject upload shows `'Use a .glb or .gltf file under 50 MB'`; resetting custom subject restores `'generic head'`.
  5. Mocked Capture adds shots to the gallery and selecting 2 thumbnails enters side-by-side A/B compare mode.
  6. Plan View keeps light handles strictly inside `320×320` at max `3.5 m` distance across all cardinal angles.
  7. `FILL` starts unselected by default, enables and persists across single-light presets, and removes cleanly on disable.
  8. Subject Angle rotates across `-90°` to `+90°` via quick-snap presets and continuous slider.
- Production build (`npm run build`) must pass with zero TypeScript or Vite errors.
