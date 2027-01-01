# @capgo/capacitor-native-3d

<!-- native-surface-hero -->
<p align="center"><b>Native 3D models in your web UI. SceneKit and Metal on iOS, hardware rendering on Android, drawn into a transparent HTML <code>&lt;canvas&gt;</code>.</b></p>

<p align="center"><img src="https://raw.githubusercontent.com/Cap-go/capacitor-native-3d/main/assets/hero.png" alt="Native 3D torus with a transparent background over HTML" width="720" /></p>
<p align="center"><sub>Browser preview over a striped page, to show the transparency. iOS and Android render it natively.</sub></p>

Showing a product or object in 3D usually means a heavy WebGL engine or a native view that breaks your layout. **Native 3D renders the model in native code** and streams it into a canvas, so it scrolls, layers, and rounds its corners like any other element, while the user orbits and zooms it with their fingers.

## Why it's special

- **It is just a `<canvas>`.** Rounded corners, `z-index`, CSS transforms, scrolling, and HTML modals on top all work, because the native frames land in a normal DOM element. No native view floating over your WebView, no transparent-WebView hacks.
- **Real transparency.** Frames carry an alpha channel, so content floats over your own HTML, gradients, and photos.
- **Touch goes back to native.** Drag, tap, and pinch on the canvas are sent to the native renderer in real time.
- **Runs in the browser too.** The same API has a WebGL / Canvas2D preview, so you can build and test the UI on desktop before opening Xcode or Android Studio.
- **Load your own models.** `.usdz`, `.scn`, and `.obj` on iOS and `.obj` on Android, plus four built-in showcase models.
- **Live materials.** Change metalness, roughness, and color while it renders.
- **Orbit and zoom** with drag and pinch, or drive the camera from code.

## Try it in 30 seconds

```bash
bun add @capgo/capacitor-native-3d
bunx cap sync
```

```ts
import { defineNative3DElement } from '@capgo/capacitor-native-3d';
defineNative3DElement();
```

```html
<native-3d-canvas model="metallic-torus" alpha></native-3d-canvas>
```

[Documentation](https://capgo.app/docs/plugins/native-3d/) · [All Native Surface libraries](https://capgo.app/libraries/) · [Demo app with every library](https://github.com/Cap-go/capacitor-native-surface/tree/main/example-app)

<p align="center"><sub>Part of the <b>Native Surface</b> family: <a href="https://github.com/Cap-go/capacitor-native-surface">surface</a> · <a href="https://github.com/Cap-go/capacitor-native-shader">shader</a> · <a href="https://github.com/Cap-go/capacitor-native-3d">3d</a> · <a href="https://github.com/Cap-go/capacitor-native-charts">charts</a> · <a href="https://github.com/Cap-go/capacitor-native-popup">popup</a> · <a href="https://github.com/Cap-go/capacitor-native-lottie">lottie</a> · <a href="https://capgo.app/libraries/">all libraries</a></sub></p>
<!-- /native-surface-hero -->

<a href="https://capgo.app/?ref=plugin_native_3d"><img src="https://capgo.app/readme-banner.svg?repo=Cap-go/capacitor-native-3d" alt="Capgo - Build Capacitor apps with AI, ship updates instantly" /></a>

<div align="center">
  <p><b>Capgo</b>: push fixes to your Capacitor users in minutes, build signed iOS and Android apps without a Mac, and roll back in one click.</p>
  <h2><a href="https://capgo.app/register/?ref=plugin_native_3d">➡️ Get started for free</a></h2>
  <p>14-day free trial</p>
</div>

> 🤖 **Building with an AI coding agent?** Install [Capgo skills](https://capgo.app/skills/?ref=plugin_native_3d) so Claude Code, Codex, Cursor, Copilot, or Gemini CLI know how to install and use `@capgo/capacitor-native-3d` in your Capacitor app: `npx skills add Cap-go/capgo-skills`. Then ask your agent: *"Add @capgo/capacitor-native-3d to my Capacitor app and wire it up."* [Agent setup guides](https://capgo.app/agents/?ref=plugin_native_3d) · [Hosted MCP](https://capgo.app/docs/ai/mcp/?ref=plugin_native_3d)

## Built and maintained with AI

We build, improve and fix our plugins with heavy use of AI, so issues usually get fixed in under a day and pull requests get feedback the same day. A human still reviews, tests and merges 50+ pull requests daily.

- Most plugin issues get a fix pull request the same day, often within a couple of hours, and are usually resolved in one to two days.
- Every pull request goes through our AI review system, usually within minutes.
- Our AI pre-checks tests, code review, conventions and security, then a human reviews, tests and merges.
- A human, Martin, reviews, tests and merges 50+ pull requests every day.
- In the last 90 days, 95% of plugin issues were resolved.

[Learn more about how we build with AI](https://capgo.app/docs/plugins/ai-engineering/)

## Snapshot

- **Plugin name:** `@capgo/capacitor-native-3d`
- **One-line value:** Native 3D PBR model viewer streaming SceneKit/Metal (iOS) and hardware Surface 3D rendering (Android) directly into a DOM `<canvas>` with transparent backgrounds, orbit drag, and pinch-to-zoom.
- **Maintainer:** Capgo
- **Status:** stable

## Why this plugin exists

Embedding native 3D renderers behind or above a WebView breaks normal DOM scrolling, CSS `z-index`, rounded corners, and HTML modals. `@capgo/capacitor-native-3d` builds on `@capgo/capacitor-native-surface` Mode A GPU-to-Canvas streaming so real native PBR 3D models render inside an ordinary `<canvas>` element with stacked RGB+Alpha transparency — floating seamlessly over your HTML/CSS UI at 60–120 FPS.

### What it does

- **iOS (SceneKit + Metal):** Zero-copy `SCNRenderer` → Metal stacked RGB+Alpha composite → `CVPixelBuffer` → VideoToolbox hardware H.264 stream into `<canvas>`. Loads `.usdz`, `.scn`, and `.obj` local files plus 4 built-in procedural PBR showcase models.
- **Android (Hardware Surface):** Depth-sorted 3D PBR-shaded procedural meshes (`metallic-torus`, `crystal-icosahedron`, `product-box`, `planetary-sphere`) plus `.obj` file loader with specular highlights and stacked RGB+Alpha transparency rendered directly onto the `MediaCodec` hardware `Surface`.
- **Interactive Controls:** Orbit rotation via pointer drag, pinch-to-zoom, live `metalness`, `roughness`, and `colorHex` PBR material updates, and programmatic orbit camera control.
- **Web & Custom Element:** Includes `Native3DSurface` (with interactive Canvas2D 3D fallback on desktop browsers) and `<native-3d-canvas model="metallic-torus" alpha>` via `defineNative3DElement()`.

### What it does not do

- Does not replace full game engines or ARKit world-tracking sessions.
- Does not fetch remote unauthenticated 3D assets directly from native; download remote models to local storage first or pass a local file URL.

## Compatibility

| Plugin version | Capacitor compatibility | Maintained |
| -------------- | ----------------------- | ---------- |
| v9.\*.\*       | v9.\*.\*                | ✅         |

Policy:

- New plugins start at version `9.0.0` (Capacitor 9 baseline).
- Backward compatibility for older Capacitor majors is supported on demand.

## Install

You can use our AI-Assisted Setup to install the plugin. Add the Capgo skills to your AI tool using the following command:

```bash
npx skills add https://github.com/cap-go/capacitor-skills --skill capacitor-plugins
```

Then use the following prompt:

```text
Use the `capacitor-plugins` skill from `cap-go/capacitor-skills` to install the `@capgo/capacitor-native-3d` plugin in my project.
```

If you prefer Manual Setup, install the plugin and sync native projects:

```bash
bun add @capgo/capacitor-native-3d
bunx cap sync
```

Native Surface comes with it: with Swift Package Manager (the Capacitor 9 default) and on Android, `cap sync` adds its native code. Nothing else to install or configure.

- **CocoaPods apps** also run `bun add @capgo/capacitor-native-surface`, because Native Surface is not on the CocoaPods trunk and Capacitor only writes Podfile entries for packages the app lists.
- If your app lists `@capgo/capacitor-native-surface` itself, keep it at 9.1.0 or later (`cap sync` stops with a message otherwise).

## Usage

### Custom Element (`<native-3d-canvas>`)

```html
<native-3d-canvas
  id="viewer"
  model="metallic-torus"
  metalness="0.85"
  roughness="0.18"
  color="#38bdf8"
  alpha
  style="width: 100%; height: 360px;"
></native-3d-canvas>
```

```typescript
import { defineNative3DElement } from '@capgo/capacitor-native-3d';

defineNative3DElement();
```

### Programmatic API (`Native3DSurface` & `Native3D`)

```typescript
import { Native3D, Native3DSurface } from '@capgo/capacitor-native-3d';

const canvas = document.querySelector<HTMLCanvasElement>('#scene-canvas')!;
const surface = new Native3DSurface(canvas, {
  model: 'crystal-icosahedron',
  alpha: true,
  metalness: 0.9,
  roughness: 0.12,
  colorHex: '#a855f7',
  onTelemetry: (stats) => console.log(`${stats.fps} FPS (${stats.codec})`),
});

await surface.start();

// Switch models or adjust PBR materials at runtime
await Native3D.loadModel({
  surfaceId: surface.surfaceId,
  builtIn: 'planetary-sphere',
  autoRotate: true,
});

await Native3D.setMaterial({
  surfaceId: surface.surfaceId,
  metalness: 0.75,
  roughness: 0.22,
  colorHex: '#f59e0b',
});

await Native3D.setCamera({
  surfaceId: surface.surfaceId,
  yaw: 0.8,
  pitch: 0.35,
  distance: 3.4,
});
```

## Integration Notes

- **iOS:** Requires iOS 16+. Uses Apple SceneKit and Metal frameworks (linked automatically via SwiftPM and CocoaPods) and registers the `native-3d` producer on `NativeSurfaceRegistry.shared` during plugin load. Supports `.usdz`, `.scn`, and `.obj` local file URLs.
- **Android:** Requires Android API 26+ (compileSdk 37). Registers the `native-3d` producer on `NativeSurfaceRegistry` during plugin load and supports `.obj` local/asset URLs.
- **Web:** Desktop browsers automatically use the interactive Canvas2D 3D PBR-shaded/wireframe fallback renderer with drag orbit, wheel/pinch zoom, and transparent background support.

## Example App

The `example-app/` folder showcases all 4 built-in PBR models, live metalness/roughness/color controls, transparent vs. studio-grid background toggle, and an HTML modal overlay floating directly over the live 3D canvas.

## API

<docgen-index>

* [`getPluginVersion()`](#getpluginversion)
* [`listModels()`](#listmodels)
* [`loadModel(...)`](#loadmodel)
* [`setCamera(...)`](#setcamera)
* [`setMaterial(...)`](#setmaterial)
* [Interfaces](#interfaces)
* [Type Aliases](#type-aliases)

</docgen-index>

<docgen-api>
<!--Update the source file JSDoc comments and rerun docgen to update the docs below-->

Capacitor plugin interface for `@capgo/capacitor-native-3d`.

Streams native SceneKit/Metal (iOS) and 3D PBR-shaded Surface (Android) models
directly into a DOM `<canvas>` via `@capgo/capacitor-native-surface`.

### getPluginVersion()

```typescript
getPluginVersion() => Promise<PluginVersionResult>
```

Returns the plugin version string (`"9.0.0"`).

**Returns:** <code>Promise&lt;<a href="#pluginversionresult">PluginVersionResult</a>&gt;</code>

--------------------


### listModels()

```typescript
listModels() => Promise<ListModelsResult>
```

Lists the built-in procedural PBR 3D showcase models.

**Returns:** <code>Promise&lt;<a href="#listmodelsresult">ListModelsResult</a>&gt;</code>

--------------------


### loadModel(...)

```typescript
loadModel(options: LoadModelOptions) => Promise<void>
```

Loads a built-in procedural model or local `.usdz`/`.scn`/`.obj` file into an active `native-3d` surface.

| Param         | Type                                                          |
| ------------- | ------------------------------------------------------------- |
| **`options`** | <code><a href="#loadmodeloptions">LoadModelOptions</a></code> |

--------------------


### setCamera(...)

```typescript
setCamera(options: SetCameraOptions) => Promise<void>
```

Updates the orbit camera angles and zoom distance for an active `native-3d` surface.

| Param         | Type                                                          |
| ------------- | ------------------------------------------------------------- |
| **`options`** | <code><a href="#setcameraoptions">SetCameraOptions</a></code> |

--------------------


### setMaterial(...)

```typescript
setMaterial(options: SetMaterialOptions) => Promise<void>
```

Updates the PBR material properties (`metalness`, `roughness`, `colorHex`) for an active `native-3d` surface.

| Param         | Type                                                              |
| ------------- | ----------------------------------------------------------------- |
| **`options`** | <code><a href="#setmaterialoptions">SetMaterialOptions</a></code> |

--------------------


### Interfaces


#### PluginVersionResult

Plugin version response payload.

| Prop          | Type                | Description                        |
| ------------- | ------------------- | ---------------------------------- |
| **`version`** | <code>string</code> | Plugin version string (`"9.0.0"`). |


#### ListModelsResult

Result of `listModels()`.

| Prop                | Type                          | Description                                             |
| ------------------- | ----------------------------- | ------------------------------------------------------- |
| **`builtInModels`** | <code>BuiltIn3DModel[]</code> | Built-in procedural PBR models bundled with the plugin. |


#### LoadModelOptions

Options for loading a 3D model into an active `native-3d` surface.

| Prop             | Type                                                      | Description                                                                              |
| ---------------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| **`surfaceId`**  | <code>string</code>                                       | Target active surface identifier.                                                        |
| **`url`**        | <code>string</code>                                       | Local file URL to a 3D asset (`.usdz`, `.scn`, or `.obj` on iOS; `.obj` on Android/Web). |
| **`builtIn`**    | <code><a href="#builtin3dmodel">BuiltIn3DModel</a></code> | Built-in procedural PBR showcase model to display.                                       |
| **`autoRotate`** | <code>boolean</code>                                      | Enable or disable continuous automatic orbit rotation.                                   |


#### SetCameraOptions

Options for updating the orbit camera on an active `native-3d` surface.

| Prop            | Type                | Description                                                     |
| --------------- | ------------------- | --------------------------------------------------------------- |
| **`surfaceId`** | <code>string</code> | Target active surface identifier.                               |
| **`yaw`**       | <code>number</code> | Horizontal orbit angle in radians.                              |
| **`pitch`**     | <code>number</code> | Vertical orbit elevation angle in radians.                      |
| **`distance`**  | <code>number</code> | Camera distance from the model origin (clamped to `1.6`–`9.0`). |


#### SetMaterialOptions

Options for updating the PBR material properties on an active `native-3d` surface.

| Prop            | Type                | Description                                                          |
| --------------- | ------------------- | -------------------------------------------------------------------- |
| **`surfaceId`** | <code>string</code> | Target active surface identifier.                                    |
| **`metalness`** | <code>number</code> | PBR metalness factor in `[0, 1]`.                                    |
| **`roughness`** | <code>number</code> | PBR roughness factor in `[0, 1]`.                                    |
| **`colorHex`**  | <code>string</code> | Base albedo color as a hex string (e.g. `'#38bdf8'` or `'#ff6b6b'`). |


### Type Aliases


#### BuiltIn3DModel

Built-in procedural PBR showcase 3D models available on iOS, Android, and Web.

<code>'metallic-torus' | 'crystal-icosahedron' | 'product-box' | 'planetary-sphere'</code>

</docgen-api>
