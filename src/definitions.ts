/**
 * Built-in procedural PBR showcase 3D models available on iOS, Android, and Web.
 */
export type BuiltIn3DModel = 'metallic-torus' | 'crystal-icosahedron' | 'product-box' | 'planetary-sphere';

/**
 * Plugin version response payload.
 */
export interface PluginVersionResult {
  /**
   * Plugin version string (`"9.0.0"`).
   */
  version: string;
}

/**
 * Result of `listModels()`.
 */
export interface ListModelsResult {
  /**
   * Built-in procedural PBR models bundled with the plugin.
   */
  builtInModels: BuiltIn3DModel[];
}

/**
 * Options for loading a 3D model into an active `native-3d` surface.
 */
export interface LoadModelOptions {
  /**
   * Target active surface identifier.
   */
  surfaceId: string;
  /**
   * Local file URL to a 3D asset (`.usdz`, `.scn`, or `.obj` on iOS; `.obj` on Android/Web).
   */
  url?: string;
  /**
   * Built-in procedural PBR showcase model to display.
   */
  builtIn?: BuiltIn3DModel;
  /**
   * Enable or disable continuous automatic orbit rotation.
   */
  autoRotate?: boolean;
}

/**
 * Options for updating the orbit camera on an active `native-3d` surface.
 */
export interface SetCameraOptions {
  /**
   * Target active surface identifier.
   */
  surfaceId: string;
  /**
   * Horizontal orbit angle in radians.
   */
  yaw?: number;
  /**
   * Vertical orbit elevation angle in radians.
   */
  pitch?: number;
  /**
   * Camera distance from the model origin (clamped to `1.6`–`9.0`).
   */
  distance?: number;
}

/**
 * Options for updating the PBR material properties on an active `native-3d` surface.
 */
export interface SetMaterialOptions {
  /**
   * Target active surface identifier.
   */
  surfaceId: string;
  /**
   * PBR metalness factor in `[0, 1]`.
   */
  metalness?: number;
  /**
   * PBR roughness factor in `[0, 1]`.
   */
  roughness?: number;
  /**
   * Base albedo color as a hex string (e.g. `'#38bdf8'` or `'#ff6b6b'`).
   */
  colorHex?: string;
}

/**
 * Capacitor plugin interface for `@capgo/capacitor-native-3d`.
 *
 * Streams native SceneKit/Metal (iOS) and 3D PBR-shaded Surface (Android) models
 * directly into a DOM `<canvas>` via `@capgo/capacitor-native-surface`.
 */
export interface Native3DPlugin {
  /**
   * Returns the plugin version string (`"9.0.0"`).
   */
  getPluginVersion(): Promise<PluginVersionResult>;

  /**
   * Lists the built-in procedural PBR 3D showcase models.
   */
  listModels(): Promise<ListModelsResult>;

  /**
   * Loads a built-in procedural model or local `.usdz`/`.scn`/`.obj` file into an active `native-3d` surface.
   */
  loadModel(options: LoadModelOptions): Promise<void>;

  /**
   * Updates the orbit camera angles and zoom distance for an active `native-3d` surface.
   */
  setCamera(options: SetCameraOptions): Promise<void>;

  /**
   * Updates the PBR material properties (`metalness`, `roughness`, `colorHex`) for an active `native-3d` surface.
   */
  setMaterial(options: SetMaterialOptions): Promise<void>;
}
