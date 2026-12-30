import { Capacitor } from '@capacitor/core';
import { NativeSurfaceClient, type SurfaceTelemetry } from '@capgo/capacitor-native-surface';

import type { BuiltIn3DModel, LoadModelOptions, SetCameraOptions, SetMaterialOptions } from './definitions';
import { Native3D } from './plugin';
import { Web3DFallbackRenderer } from './web-3d-renderer';
import { registerWeb3DSurface, unregisterWeb3DSurface } from './web-registry';

/**
 * Configuration options for `Native3DSurface`.
 */
export interface Native3DSurfaceOptions {
  /**
   * Optional unique surface identifier. Generated automatically if omitted.
   */
  surfaceId?: string;
  /**
   * Initial built-in procedural PBR model.
   *
   * @default 'metallic-torus'
   */
  model?: BuiltIn3DModel;
  /**
   * Optional local file URL to a `.usdz`, `.scn`, or `.obj` 3D asset.
   */
  url?: string;
  /**
   * Enable continuous automatic orbit rotation.
   *
   * @default true
   */
  autoRotate?: boolean;
  /**
   * Enable stacked RGB+Alpha transparent background so 3D models float cleanly over HTML.
   *
   * @default true
   */
  alpha?: boolean;
  /**
   * Target frames per second (up to 120 on ProMotion displays).
   *
   * @default 60
   */
  fps?: number;
  /**
   * Hardware H.264 target bitrate in bits/sec.
   *
   * @default 12000000
   */
  bitrate?: number;
  /**
   * Explicit logical output width in physical pixels.
   */
  width?: number;
  /**
   * Explicit logical output height in physical pixels.
   */
  height?: number;
  /**
   * Initial camera yaw in radians.
   *
   * @default 0.45
   */
  yaw?: number;
  /**
   * Initial camera pitch in radians.
   *
   * @default 0.28
   */
  pitch?: number;
  /**
   * Initial camera distance from origin.
   *
   * @default 3.8
   */
  distance?: number;
  /**
   * Initial PBR metalness in `[0, 1]`.
   *
   * @default 0.85
   */
  metalness?: number;
  /**
   * Initial PBR roughness in `[0, 1]`.
   *
   * @default 0.18
   */
  roughness?: number;
  /**
   * Initial PBR base color hex string.
   *
   * @default '#38bdf8'
   */
  colorHex?: string;
  /**
   * Render wireframe edges in the desktop browser Canvas2D fallback.
   *
   * @default false
   */
  wireframe?: boolean;
  /**
   * Prefer running WebSocket + WebCodecs + WebGL2 inside an OffscreenCanvas Worker.
   *
   * @default true
   */
  useWorker?: boolean;
  /**
   * Forward orbit drag and pinch-to-zoom pointer gestures to native.
   *
   * @default true
   */
  forwardInput?: boolean;
  /**
   * Automatically resize stream when canvas CSS size changes.
   *
   * @default true
   */
  autoResize?: boolean;
  /**
   * Called ~2x/sec with live FPS and decode/encode telemetry.
   */
  onTelemetry?: (stats: SurfaceTelemetry) => void;
  /**
   * Called on unrecoverable transport or decoder error.
   */
  onError?: (error: Error) => void;
}

/**
 * High-level 3D PBR viewer binding a DOM `<canvas>` to the `native-3d` Mode A producer
 * on iOS (SceneKit + Metal) and Android (hardware MediaCodec Surface), with an interactive
 * Canvas2D 3D shaded/wireframe fallback on desktop browsers.
 */
export class Native3DSurface {
  public readonly surfaceId: string;
  private readonly canvas: HTMLCanvasElement;
  private readonly options: Native3DSurfaceOptions;

  private client: NativeSurfaceClient | null = null;
  private webRenderer: Web3DFallbackRenderer | null = null;
  private started = false;

  constructor(canvas: HTMLCanvasElement, options: Native3DSurfaceOptions = {}) {
    this.canvas = canvas;
    this.options = options;
    this.surfaceId = options.surfaceId ?? `n3d_${Math.random().toString(36).slice(2, 10)}`;
  }

  public async start(): Promise<void> {
    if (this.started) return;
    this.started = true;

    const alpha = this.options.alpha ?? true;
    const model = this.options.model ?? 'metallic-torus';
    const autoRotate = this.options.autoRotate ?? true;
    const yaw = this.options.yaw ?? 0.45;
    const pitch = this.options.pitch ?? 0.28;
    const distance = this.options.distance ?? 3.8;
    const metalness = this.options.metalness ?? 0.85;
    const roughness = this.options.roughness ?? 0.18;
    const colorHex = this.options.colorHex ?? '#38bdf8';

    if (!Capacitor.isNativePlatform()) {
      const renderer = new Web3DFallbackRenderer(
        this.canvas,
        {
          model,
          autoRotate,
          alpha,
          yaw,
          pitch,
          distance,
          metalness,
          roughness,
          colorHex,
          wireframe: Boolean(this.options.wireframe),
        },
        this.options.onTelemetry,
      );
      if (this.options.url) {
        renderer.setModel(undefined, this.options.url, autoRotate);
      }
      this.webRenderer = renderer;
      registerWeb3DSurface(this.surfaceId, {
        applyLoadModel: (opts) => renderer.setModel(opts.builtIn, opts.url, opts.autoRotate),
        applySetCamera: (opts) => renderer.setCamera(opts.yaw, opts.pitch, opts.distance),
        applySetMaterial: (opts) => renderer.setMaterial(opts.metalness, opts.roughness, opts.colorHex),
      });
      renderer.start();
      return;
    }

    const producerOptions: Record<string, string> = {
      builtIn: model,
      autoRotate: String(autoRotate),
      yaw: String(yaw),
      pitch: String(pitch),
      distance: String(distance),
      metalness: String(metalness),
      roughness: String(roughness),
      colorHex,
    };
    if (this.options.url) {
      producerOptions.url = this.options.url;
    }

    this.client = new NativeSurfaceClient(this.canvas, {
      surfaceId: this.surfaceId,
      producer: 'native-3d',
      alpha,
      fps: this.options.fps ?? 60,
      bitrate: this.options.bitrate ?? 12_000_000,
      width: this.options.width,
      height: this.options.height,
      useWorker: this.options.useWorker,
      forwardInput: this.options.forwardInput,
      autoResize: this.options.autoResize,
      options: producerOptions,
      onTelemetry: this.options.onTelemetry,
      onError: this.options.onError,
    });

    await this.client.start();
  }

  public async stop(): Promise<void> {
    if (!this.started) return;
    this.started = false;

    if (this.webRenderer) {
      unregisterWeb3DSurface(this.surfaceId);
      this.webRenderer.stop();
      this.webRenderer = null;
    }

    if (this.client) {
      await this.client.stop();
      this.client = null;
    }
  }

  public async loadModel(options: Omit<LoadModelOptions, 'surfaceId'>): Promise<void> {
    await Native3D.loadModel({
      surfaceId: this.surfaceId,
      ...options,
    });
  }

  public async setCamera(options: Omit<SetCameraOptions, 'surfaceId'>): Promise<void> {
    await Native3D.setCamera({
      surfaceId: this.surfaceId,
      ...options,
    });
  }

  public async setMaterial(options: Omit<SetMaterialOptions, 'surfaceId'>): Promise<void> {
    await Native3D.setMaterial({
      surfaceId: this.surfaceId,
      ...options,
    });
  }
}
