import { registerPlugin } from '@capacitor/core';

import type { Native3DPlugin } from './definitions';

export const Native3D = registerPlugin<Native3DPlugin>('Native3D', {
  web: () => import('./web').then((m) => new m.Native3DWeb()),
});
