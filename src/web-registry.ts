import type { BuiltIn3DModel, LoadModelOptions, SetCameraOptions, SetMaterialOptions } from './definitions';

export const BUILT_IN_3D_MODELS: BuiltIn3DModel[] = [
  'metallic-torus',
  'crystal-icosahedron',
  'product-box',
  'planetary-sphere',
];

export interface Web3DSurfaceController {
  applyLoadModel(options: Omit<LoadModelOptions, 'surfaceId'>): void;
  applySetCamera(options: Omit<SetCameraOptions, 'surfaceId'>): void;
  applySetMaterial(options: Omit<SetMaterialOptions, 'surfaceId'>): void;
}

const webSurfaces = new Map<string, Web3DSurfaceController>();

export function registerWeb3DSurface(surfaceId: string, controller: Web3DSurfaceController): void {
  webSurfaces.set(surfaceId, controller);
}

export function unregisterWeb3DSurface(surfaceId: string): void {
  webSurfaces.delete(surfaceId);
}

export function getWeb3DSurface(surfaceId: string): Web3DSurfaceController | undefined {
  return webSurfaces.get(surfaceId);
}
