import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { makeDefaultRig } from './store/defaults';
import { useRig } from './store/rigStore';
import { PRESETS } from './presets/presets';
import { GENERIC_HEAD } from './subject/subjectSource';

const mockRender = vi.hoisted(() => vi.fn());

vi.mock('./render/createCaptureRenderer', () => ({
  createCaptureRenderer: () => ({
    render: mockRender,
  }),
}));

import { App } from './App';

describe('App studio UI parity', () => {
  beforeEach(() => {
    useRig.setState({ rig: makeDefaultRig(), selectedLightId: null });
    mockRender.mockReset();
    let count = 0;
    mockRender.mockImplementation(async () => `data:image/png;base64,shot-${++count}`);
  });

  it('renders all primary controls, 5 presets, diagrams, subject upload, Exposure, and all 7 light controls with exact bounds', () => {
    const { container } = render(<App />);

    // Primary actions
    expect(screen.getByRole('button', { name: 'Capture' })).toBeInTheDocument();
    const resetBtn = screen.getByRole('button', { name: 'Reset' });
    expect(resetBtn).toHaveAttribute('title', 'Restore the default lighting (keeps your subject)');

    // 5 presets with exact names and descriptions
    for (const preset of PRESETS) {
      const btn = screen.getByRole('button', { name: preset.name });
      expect(btn).toBeInTheDocument();
      expect(btn).toHaveAttribute('title', preset.description);
    }

    // Plan and Elevation SVGs
    const planSvg = screen.getByLabelText('Plan (top-down)');
    expect(planSvg).toHaveAttribute('viewBox', '0 0 320 320');
    const elevationSvg = screen.getByLabelText('Elevation (side)');
    expect(elevationSvg).toHaveAttribute('viewBox', '0 0 320 240');

    // Subject upload input
    const fileInput = container.querySelector('input[type="file"]');
    expect(fileInput).toBeInTheDocument();
    expect(fileInput).toHaveAttribute('accept', '.glb,.gltf');
    expect(screen.getByText(/Subject:/i)).toHaveTextContent('Subject: generic head');

    // Empty capture stage message
    expect(screen.getByText('Press Capture to shoot')).toBeInTheDocument();

    // Exposure slider
    const exposure = screen.getByLabelText(/Exposure/i);
    expect(exposure).toHaveAttribute('min', '-4');
    expect(exposure).toHaveAttribute('max', '4');
    expect(exposure).toHaveAttribute('step', '0.1');

    // All 7 Selected Light controls with exact min/max/step
    const size = screen.getByLabelText(/Size/i);
    expect(size).toHaveAttribute('min', '20');
    expect(size).toHaveAttribute('max', '200');
    expect(size).toHaveAttribute('step', '5');

    const feather = screen.getByLabelText(/Feather/i);
    expect(feather).toHaveAttribute('min', '0');
    expect(feather).toHaveAttribute('max', '1');
    expect(feather).toHaveAttribute('step', '0.05');

    const grid = screen.getByLabelText(/Grid \(restrict spill\)/i);
    expect(grid).toHaveAttribute('type', 'checkbox');
    expect(grid).not.toBeChecked();

    const height = screen.getByLabelText(/Height/i);
    expect(height).toHaveAttribute('min', '0.2');
    expect(height).toHaveAttribute('max', '3');
    expect(height).toHaveAttribute('step', '0.05');

    const tilt = screen.getByLabelText(/Tilt/i);
    expect(tilt).toHaveAttribute('min', '-60');
    expect(tilt).toHaveAttribute('max', '60');
    expect(tilt).toHaveAttribute('step', '1');

    const power = screen.getByLabelText(/Power/i);
    expect(power).toHaveAttribute('min', '0');
    expect(power).toHaveAttribute('max', '3');
    expect(power).toHaveAttribute('step', '0.05');

    const colour = screen.getByLabelText(/Colour/i);
    expect(colour).toHaveAttribute('min', '2000');
    expect(colour).toHaveAttribute('max', '9000');
    expect(colour).toHaveAttribute('step', '100');

    // Modifier dropdown must remain intentionally absent
    expect(container.querySelector('select')).toBeNull();
  });

  it('updates Zustand rig store and formatted readouts when adjusting Exposure and all 7 light controls', () => {
    render(<App />);

    fireEvent.change(screen.getByLabelText(/Exposure/i), { target: { value: '1.5' } });
    fireEvent.change(screen.getByLabelText(/Size/i), { target: { value: '140' } });
    fireEvent.change(screen.getByLabelText(/Feather/i), { target: { value: '0.65' } });
    fireEvent.click(screen.getByLabelText(/Grid \(restrict spill\)/i));
    fireEvent.change(screen.getByLabelText(/Height/i), { target: { value: '2.35' } });
    fireEvent.change(screen.getByLabelText(/Tilt/i), { target: { value: '-25' } });
    fireEvent.change(screen.getByLabelText(/Power/i), { target: { value: '2.25' } });
    fireEvent.change(screen.getByLabelText(/Colour/i), { target: { value: '3200' } });

    const { rig } = useRig.getState();
    const light = rig.lights[0];

    expect(rig.camera.exposure).toBe(1.5);
    expect(light.modifierSizeCm).toBe(140);
    expect(light.feather).toBe(0.65);
    expect(light.grid).toBe(true);
    expect(light.heightM).toBe(2.35);
    expect(light.tiltDeg).toBe(-25);
    expect(light.power).toBe(2.25);
    expect(light.kelvin).toBe(3200);

    expect(screen.getByText('1.5 EV')).toBeInTheDocument();
    expect(screen.getByText('140 cm')).toBeInTheDocument();
    expect(screen.getByText('65%')).toBeInTheDocument();
    expect(screen.getByLabelText(/Grid \(restrict spill\)/i)).toBeChecked();
    expect(screen.getByText('2.35 m')).toBeInTheDocument();
    expect(screen.getByText('-25°')).toBeInTheDocument();
    expect(screen.getByText('2.25')).toBeInTheDocument();
    expect(screen.getByText('3200 K')).toBeInTheDocument();
  });

  it('loads 2 lights on Clamshell and restores default lighting on Reset while keeping a custom subject', () => {
    useRig.getState().setSubjectModel('blob:custom-head-model');
    useRig.getState().setExposure(2.0);
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: 'Clamshell' }));
    expect(useRig.getState().rig.lights).toHaveLength(2);
    expect(useRig.getState().rig.lights.map((l) => l.role)).toEqual(['key', 'fill']);

    const lightingResetBtn = screen.getByTitle('Restore the default lighting (keeps your subject)');
    fireEvent.click(lightingResetBtn);

    const { rig } = useRig.getState();
    expect(rig.lights).toHaveLength(1);
    expect(rig.camera.exposure).toBe(0);
    expect(rig.subject.model).toBe('blob:custom-head-model');
    expect(screen.getByText(/Subject:/i)).toHaveTextContent('Subject: your model');
  });

  it('shows inline error on invalid subject file and restores generic head when resetting a custom subject', () => {
    const originalCreateObjectURL = URL.createObjectURL;
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: vi.fn().mockReturnValue('blob:mock-head'),
    });
    try {
      const { container } = render(<App />);
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;

      const badFile = new File(['not-a-model'], 'portrait.png', { type: 'image/png' });
      fireEvent.change(fileInput, { target: { files: [badFile] } });
      expect(screen.getByText('Use a .glb or .gltf file under 50 MB')).toBeInTheDocument();
      expect(useRig.getState().rig.subject.model).toBe(GENERIC_HEAD);

      const validFile = new File(['glb-bytes'], 'head.glb', { type: 'model/gltf-binary' });
      fireEvent.change(fileInput, { target: { files: [validFile] } });
      expect(screen.queryByText('Use a .glb or .gltf file under 50 MB')).not.toBeInTheDocument();
      expect(useRig.getState().rig.subject.model).toBe('blob:mock-head');
      expect(screen.getByText(/Subject:/i)).toHaveTextContent('Subject: your model');

      // Reset custom subject button (the second Reset button, inside the subject section)
      const resetButtons = screen.getAllByRole('button', { name: 'Reset' });
      expect(resetButtons).toHaveLength(2);
      fireEvent.click(resetButtons[1]);

      expect(useRig.getState().rig.subject.model).toBe(GENERIC_HEAD);
      expect(screen.getByText(/Subject:/i)).toHaveTextContent('Subject: generic head');
    } finally {
      Object.defineProperty(URL, 'createObjectURL', {
        configurable: true,
        writable: true,
        value: originalCreateObjectURL,
      });
    }
  });

  it('adds shots to the gallery on Capture and enters side-by-side A/B compare mode when 2 thumbnails are selected', async () => {
    render(<App />);
    const captureBtn = screen.getByRole('button', { name: 'Capture' });

    fireEvent.click(captureBtn);
    await waitFor(() => {
      expect(screen.getAllByAltText('thumbnail')).toHaveLength(1);
    });
    expect(screen.getByText('Gallery — click to view, click two to compare')).toBeInTheDocument();
    expect(screen.getAllByAltText('capture')).toHaveLength(1);

    fireEvent.click(captureBtn);
    await waitFor(() => {
      expect(screen.getAllByAltText('thumbnail')).toHaveLength(2);
    });
    // Latest capture auto-selected (single view)
    expect(screen.getAllByAltText('capture')).toHaveLength(1);

    // Click the second thumbnail to select both and enter A/B compare mode
    const thumbs = screen.getAllByAltText('thumbnail');
    fireEvent.click(thumbs[1]);

    expect(screen.getByTestId('compare-stage')).toBeInTheDocument();
    expect(screen.getAllByAltText('capture')).toHaveLength(2);
    expect(screen.getByLabelText('Compare slot A')).toHaveTextContent('A');
    expect(screen.getByLabelText('Compare slot B')).toHaveTextContent('B');
  });

  it('keeps lights strictly inside the 320x320 PlanView bounds even at maximum 3.5m distance', () => {
    const { container } = render(<App />);
    const keyId = useRig.getState().rig.lights[0].id;

    for (const angleDeg of [0, 90, 180, 270]) {
      act(() => {
        useRig.getState().updateLight(keyId, { angleDeg, distanceM: 3.5 });
      });
      const group = container.querySelector(`[data-light-id="${keyId}"]`);
      expect(group).toBeInTheDocument();
      const circles = group!.querySelectorAll('circle');
      const nodeCircle = circles[circles.length - 1];
      const cx = parseFloat(nodeCircle.getAttribute('cx') ?? '0');
      const cy = parseFloat(nodeCircle.getAttribute('cy') ?? '0');
      expect(cx).toBeGreaterThanOrEqual(20);
      expect(cx).toBeLessThanOrEqual(300);
      expect(cy).toBeGreaterThanOrEqual(20);
      expect(cy).toBeLessThanOrEqual(300);
    }
  });

  it('shows FILL unselected by default, enables and persists it across presets, and removes it on disable', () => {
    render(<App />);

    // Default state: 1 light (KEY), FILL button visible and unselected
    expect(useRig.getState().rig.lights).toHaveLength(1);
    const fillOffBtn = screen.getByRole('button', { name: 'FILL' });
    expect(fillOffBtn).toHaveAttribute('aria-pressed', 'false');

    // Clicking FILL enables and selects a 2nd fill light
    fireEvent.click(fillOffBtn);
    expect(useRig.getState().rig.lights).toHaveLength(2);
    const fillLight = useRig.getState().rig.lights.find((l) => l.role === 'fill');
    expect(fillLight).toBeDefined();
    expect(useRig.getState().selectedLightId).toBe(fillLight!.id);

    // Customize fill light, then switch presets — fill stays active with user settings
    act(() => {
      useRig.getState().updateLight(fillLight!.id, { power: 0.85, kelvin: 4000 });
    });
    fireEvent.click(screen.getByRole('button', { name: 'Rembrandt' }));
    expect(useRig.getState().rig.lights).toHaveLength(2);
    const persistedFill = useRig.getState().rig.lights.find((l) => l.role === 'fill');
    expect(persistedFill?.power).toBe(0.85);
    expect(persistedFill?.kelvin).toBe(4000);

    // Clicking Clamshell then clicking Split still keeps Fill active
    fireEvent.click(screen.getByRole('button', { name: 'Clamshell' }));
    expect(useRig.getState().rig.lights).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Split' }));
    expect(useRig.getState().rig.lights).toHaveLength(2);
    expect(useRig.getState().rig.lights.some((l) => l.role === 'fill')).toBe(true);

    // Disabling Fill removes it and returns to KEY only
    fireEvent.click(screen.getByRole('button', { name: 'Disable Fill light' }));
    expect(useRig.getState().rig.lights).toHaveLength(1);
    expect(useRig.getState().rig.lights[0].role).toBe('key');
    expect(screen.getByRole('button', { name: 'FILL' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('rotates the subject across -90° to +90° via quick presets and continuous slider', () => {
    render(<App />);

    const slider = screen.getByLabelText('Subject rotation');
    expect(slider).toHaveAttribute('min', '-90');
    expect(slider).toHaveAttribute('max', '90');
    expect(slider).toHaveAttribute('step', '1');
    expect(useRig.getState().rig.subject.headTurnDeg).toBe(0);

    // Quick-snap buttons cover both profiles (-90°, +90°), both 3/4 views (-45°, +45°), and front (0°)
    fireEvent.click(screen.getByRole('button', { name: '-90°' }));
    expect(useRig.getState().rig.subject.headTurnDeg).toBe(-90);

    fireEvent.click(screen.getByRole('button', { name: '-45°' }));
    expect(useRig.getState().rig.subject.headTurnDeg).toBe(-45);

    fireEvent.click(screen.getByRole('button', { name: '+45°' }));
    expect(useRig.getState().rig.subject.headTurnDeg).toBe(45);

    fireEvent.click(screen.getByRole('button', { name: '+90°' }));
    expect(useRig.getState().rig.subject.headTurnDeg).toBe(90);

    // Continuous intermediate angle via slider
    fireEvent.change(slider, { target: { value: '23' } });
    expect(useRig.getState().rig.subject.headTurnDeg).toBe(23);
    expect(screen.getByText('+23°')).toBeInTheDocument();

    // Return to face-on
    fireEvent.click(screen.getByRole('button', { name: '0°' }));
    expect(useRig.getState().rig.subject.headTurnDeg).toBe(0);
  });
});
