import { WebPlugin } from '@capacitor/core';

import type {
  ListModelsResult,
  LoadModelOptions,
  Native3DPlugin,
  PluginVersionResult,
  SetCameraOptions,
  SetMaterialOptions,
} from './definitions';
import { BUILT_IN_3D_MODELS, getWeb3DSurface } from './web-registry';

export class Native3DWeb extends WebPlugin implements Native3DPlugin {
  async getPluginVersion(): Promise<PluginVersionResult> {
    return {
      version: '9.0.0',
    };
  }

  async listModels(): Promise<ListModelsResult> {
    return {
      builtInModels: [...BUILT_IN_3D_MODELS],
    };
  }

  async loadModel(options: LoadModelOptions): Promise<void> {
    const controller = getWeb3DSurface(options.surfaceId);
    if (controller) {
      controller.applyLoadModel({
        url: options.url,
        builtIn: options.builtIn,
        autoRotate: options.autoRotate,
      });
    }
  }

  async setCamera(options: SetCameraOptions): Promise<void> {
    const controller = getWeb3DSurface(options.surfaceId);
    if (controller) {
      controller.applySetCamera({
        yaw: options.yaw,
        pitch: options.pitch,
        distance: options.distance,
      });
    }
  }

  async setMaterial(options: SetMaterialOptions): Promise<void> {
    const controller = getWeb3DSurface(options.surfaceId);
    if (controller) {
      controller.applySetMaterial({
        metalness: options.metalness,
        roughness: options.roughness,
        colorHex: options.colorHex,
      });
    }
  }
}
