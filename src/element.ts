import type { SurfaceTelemetry } from '@capgo/capacitor-native-surface';

import type { BuiltIn3DModel, LoadModelOptions, SetCameraOptions, SetMaterialOptions } from './definitions';
import { Native3DSurface } from './native-3d-surface';
import { BUILT_IN_3D_MODELS } from './web-registry';

function parseOptionalNumber(raw: string | null): number | undefined {
  if (raw === null || raw.trim() === '') return undefined;
  const val = Number(raw);
  return Number.isFinite(val) ? val : undefined;
}

function parseBuiltInModel(raw: string | null): BuiltIn3DModel {
  if (raw && (BUILT_IN_3D_MODELS as string[]).includes(raw)) {
    return raw as BuiltIn3DModel;
  }
  return 'metallic-torus';
}

function parseAlphaAttribute(el: HTMLElement): boolean {
  if (!el.hasAttribute('alpha')) return true;
  const raw = el.getAttribute('alpha');
  return raw !== 'false' && raw !== '0';
}

function parseAutoRotateAttribute(el: HTMLElement): boolean {
  if (!el.hasAttribute('auto-rotate')) return true;
  const raw = el.getAttribute('auto-rotate');
  return raw !== 'false' && raw !== '0';
}

/**
 * Zero-framework Custom Element: `<native-3d-canvas model="metallic-torus" alpha></native-3d-canvas>`
 * Renders native PBR 3D models inside a real DOM `<canvas>` with transparent backgrounds,
 * orbit drag, pinch-to-zoom, and full CSS stacking/overlay compatibility.
 */
export class Native3DCanvasElement extends HTMLElement {
  private readonly canvas: HTMLCanvasElement;
  private surface: Native3DSurface | null = null;

  static get observedAttributes(): string[] {
    return [
      'model',
      'url',
      'alpha',
      'auto-rotate',
      'fps',
      'bitrate',
      'surface-id',
      'metalness',
      'roughness',
      'color',
      'yaw',
      'pitch',
      'distance',
      'wireframe',
    ];
  }

  constructor() {
    super();
    const shadow = this.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = `
      :host {
        display: block;
        position: relative;
        overflow: hidden;
        touch-action: none;
      }
      canvas {
        display: block;
        width: 100%;
        height: 100%;
        touch-action: none;
      }
    `;
    this.canvas = document.createElement('canvas');
    shadow.append(style, this.canvas);
  }

  public get surfaceId(): string {
    return this.surface?.surfaceId ?? this.getAttribute('surface-id') ?? '';
  }

  connectedCallback(): void {
    void this.restart();
  }

  disconnectedCallback(): void {
    void this.surface?.stop();
    this.surface = null;
  }

  attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
    if (!this.isConnected || oldValue === newValue) return;
    if (!this.surface) {
      void this.restart();
      return;
    }

    if (name === 'alpha' || name === 'fps' || name === 'bitrate' || name === 'surface-id' || name === 'wireframe') {
      void this.restart();
      return;
    }

    if (name === 'model' || name === 'url' || name === 'auto-rotate') {
      void this.surface.loadModel({
        builtIn: name === 'model' ? parseBuiltInModel(newValue) : undefined,
        url: name === 'url' ? (newValue ?? undefined) : undefined,
        autoRotate: name === 'auto-rotate' ? parseAutoRotateAttribute(this) : undefined,
      });
      return;
    }

    if (name === 'metalness' || name === 'roughness' || name === 'color') {
      void this.surface.setMaterial({
        metalness: parseOptionalNumber(this.getAttribute('metalness')),
        roughness: parseOptionalNumber(this.getAttribute('roughness')),
        colorHex: this.getAttribute('color') ?? undefined,
      });
      return;
    }

    if (name === 'yaw' || name === 'pitch' || name === 'distance') {
      void this.surface.setCamera({
        yaw: parseOptionalNumber(this.getAttribute('yaw')),
        pitch: parseOptionalNumber(this.getAttribute('pitch')),
        distance: parseOptionalNumber(this.getAttribute('distance')),
      });
    }
  }

  public async restart(): Promise<void> {
    if (this.surface) {
      await this.surface.stop();
      this.surface = null;
    }

    this.surface = new Native3DSurface(this.canvas, {
      surfaceId: this.getAttribute('surface-id') || undefined,
      model: parseBuiltInModel(this.getAttribute('model')),
      url: this.getAttribute('url') || undefined,
      alpha: parseAlphaAttribute(this),
      autoRotate: parseAutoRotateAttribute(this),
      fps: parseOptionalNumber(this.getAttribute('fps')) ?? 60,
      bitrate: parseOptionalNumber(this.getAttribute('bitrate')) ?? 12_000_000,
      metalness: parseOptionalNumber(this.getAttribute('metalness')),
      roughness: parseOptionalNumber(this.getAttribute('roughness')),
      colorHex: this.getAttribute('color') || undefined,
      yaw: parseOptionalNumber(this.getAttribute('yaw')),
      pitch: parseOptionalNumber(this.getAttribute('pitch')),
      distance: parseOptionalNumber(this.getAttribute('distance')),
      wireframe: this.hasAttribute('wireframe'),
      onTelemetry: (stats: SurfaceTelemetry) => {
        this.dispatchEvent(new CustomEvent('telemetry', { detail: stats }));
      },
      onError: (err: Error) => {
        this.dispatchEvent(new CustomEvent('surface-error', { detail: err }));
      },
    });

    await this.surface.start();
  }

  public async loadModel(options: Omit<LoadModelOptions, 'surfaceId'>): Promise<void> {
    await this.surface?.loadModel(options);
  }

  public async setCamera(options: Omit<SetCameraOptions, 'surfaceId'>): Promise<void> {
    await this.surface?.setCamera(options);
  }

  public async setMaterial(options: Omit<SetMaterialOptions, 'surfaceId'>): Promise<void> {
    await this.surface?.setMaterial(options);
  }
}

/**
 * Registers the `<native-3d-canvas>` Custom Element if not already defined.
 */
export function defineNative3DElement(tagName = 'native-3d-canvas'): void {
  if (typeof customElements !== 'undefined' && !customElements.get(tagName)) {
    customElements.define(tagName, Native3DCanvasElement);
  }
}
