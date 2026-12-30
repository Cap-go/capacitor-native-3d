import CoreVideo
import Foundation
import QuartzCore
import SceneKit

#if canImport(CapgoNativeSurfaceCore)
import CapgoNativeSurfaceCore
#elseif canImport(CapgoCapacitorNativeSurface)
import CapgoCapacitorNativeSurface
#endif

private struct CameraPose {
    let yaw: Float
    let pitch: Float
    let distance: Float
}

/// SceneKit + Metal 3D PBR producer streaming zero-copy IOSurface CVPixelBuffers
/// with stacked RGB+Alpha transparency into `@capgo/capacitor-native-surface`.
public final class Native3DProducer: NativeSurfaceProducer {
    public let producerType = "native-3d"

    private struct SceneState {
        var yaw: Float = 0.45
        var pitch: Float = 0.28
        var distance: Float = 3.8
        var autoRotate: Bool = true
        var isDragging: Bool = false
        var lastPointerX: Float = 0.5
        var lastPointerY: Float = 0.5
        var isPinching: Bool = false
        var pinchBaseDistance: Float = 3.8
        var material: Native3DMaterialConfig = Native3DMaterialConfig()
        var currentBuiltIn: String = "metallic-torus"
    }

    private let compositor = Native3DMetalCompositor()
    private var scnRenderer: SCNRenderer?
    private var cameraNode: SCNNode?
    private var contentRoot: SCNNode?
    private var activeModelNode: SCNNode?

    private weak var sink: NativeSurfaceSink?
    private var config: NativeSurfaceConfig?
    private var displayLink: CADisplayLink?
    private let renderQueue = DispatchQueue(label: "app.capgo.native3d.render", qos: .userInteractive)
    private let stateLock = NSLock()

    private var state = SceneState()
    private var startTime: CFTimeInterval = 0
    private var lastFrameTime: CFTimeInterval = 0
    private var isRenderingFrame = false

    public init() {}

    public func start(config: NativeSurfaceConfig, sink: NativeSurfaceSink) throws {
        self.config = config
        self.sink = sink
        self.startTime = CACurrentMediaTime()
        self.lastFrameTime = startTime

        applyInitialOptions(config.options)

        let built = Native3DGeometryBuilder.makeScene()
        self.cameraNode = built.cameraNode
        self.contentRoot = built.contentRoot

        if let device = compositor.device {
            let renderer = SCNRenderer(device: device, options: nil)
            renderer.scene = built.scene
            renderer.pointOfView = built.cameraNode
            renderer.autoenablesDefaultLighting = false
            self.scnRenderer = renderer
        }
        try compositor.configure(config: config)

        let initialUrl = config.options["url"]
        let initialBuiltIn = config.options["builtIn"] ?? "metallic-torus"
        loadModelOnRenderQueue(builtIn: initialBuiltIn, urlString: initialUrl)

        DispatchQueue.main.async { [weak self] in
            self?.startDisplayLink(fps: config.fps)
        }
    }

    public func stop() {
        DispatchQueue.main.async { [weak self] in
            self?.displayLink?.invalidate()
            self?.displayLink = nil
        }
        renderQueue.sync {
            self.compositor.reset()
            self.scnRenderer = nil
            self.sink = nil
        }
    }

    public func resize(width: Int, height: Int) {
        renderQueue.async { [weak self] in
            guard let self = self, let prev = self.config else { return }
            let updated = NativeSurfaceConfig(
                surfaceId: prev.surfaceId,
                width: width,
                height: height,
                fps: prev.fps,
                bitrate: prev.bitrate,
                stackedAlpha: prev.stackedAlpha,
                options: prev.options
            )
            self.config = updated
            self.compositor.resize(width: updated.width, height: updated.height, codedHeight: updated.codedHeight)
        }
    }

    public func handleInput(_ event: SurfaceInputEvent) {
        stateLock.lock()
        defer { stateLock.unlock() }

        switch event.type {
        case .pointerDown:
            state.isDragging = true
            state.isPinching = false
            state.lastPointerX = event.x
            state.lastPointerY = event.y
        case .pointerMove:
            if state.isDragging {
                let deltaX = event.x - state.lastPointerX
                let deltaY = event.y - state.lastPointerY
                state.lastPointerX = event.x
                state.lastPointerY = event.y
                state.yaw += deltaX * Float.pi * 2.2
                state.pitch = min(1.35, max(-1.35, state.pitch + deltaY * Float.pi * 1.4))
            }
        case .pointerUp, .pointerCancel:
            state.isDragging = false
            state.isPinching = false
        case .pinch:
            if !state.isPinching {
                state.isPinching = true
                state.pinchBaseDistance = state.distance
            }
            let safeScale = max(0.25, event.param1)
            state.distance = min(9.0, max(1.6, state.pinchBaseDistance / safeScale))
        default:
            break
        }
    }

    public func handleCommand(_ command: String, payload: [String: String]) -> [String: Any]? {
        switch command {
        case "loadModel":
            return applyLoadModelCommand(payload)
        case "setCamera":
            return applyCameraCommand(payload)
        case "setMaterial":
            return applyMaterialCommand(payload)
        default:
            return nil
        }
    }

    private func applyLoadModelCommand(_ payload: [String: String]) -> [String: Any] {
        if let autoRotateStr = payload["autoRotate"] {
            stateLock.lock()
            state.autoRotate = (autoRotateStr != "false" && autoRotateStr != "0")
            stateLock.unlock()
        }
        let builtIn = payload["builtIn"]
        let urlString = payload["url"]
        if builtIn != nil || urlString != nil {
            renderQueue.async { [weak self] in
                self?.loadModelOnRenderQueue(builtIn: builtIn, urlString: urlString)
            }
        }
        return ["ok": true]
    }

    private func applyCameraCommand(_ payload: [String: String]) -> [String: Any] {
        stateLock.lock()
        applyCameraOptions(payload)
        stateLock.unlock()
        return ["ok": true]
    }

    private func applyMaterialCommand(_ payload: [String: String]) -> [String: Any] {
        stateLock.lock()
        applyMaterialOptions(payload)
        let updatedMaterial = state.material
        stateLock.unlock()

        renderQueue.async { [weak self] in
            guard let root = self?.contentRoot else { return }
            Native3DGeometryBuilder.applyMaterial(config: updatedMaterial, to: root)
        }
        return ["ok": true]
    }

    private func applyInitialOptions(_ options: [String: String]) {
        stateLock.lock()
        defer { stateLock.unlock() }
        if let builtIn = options["builtIn"], !builtIn.isEmpty {
            state.currentBuiltIn = builtIn
        }
        if let autoRotateStr = options["autoRotate"] {
            state.autoRotate = (autoRotateStr != "false" && autoRotateStr != "0")
        }
        applyCameraOptions(options)
        applyMaterialOptions(options)
    }

    private func applyCameraOptions(_ options: [String: String]) {
        if let yawStr = options["yaw"], let yaw = Float(yawStr) {
            state.yaw = yaw
        }
        if let pitchStr = options["pitch"], let pitch = Float(pitchStr) {
            state.pitch = min(1.35, max(-1.35, pitch))
        }
        if let distStr = options["distance"], let dist = Float(distStr) {
            state.distance = min(9.0, max(1.6, dist))
        }
    }

    private func applyMaterialOptions(_ options: [String: String]) {
        if let metalStr = options["metalness"], let metal = Float(metalStr) {
            state.material.metalness = min(1.0, max(0.0, metal))
        }
        if let roughStr = options["roughness"], let rough = Float(roughStr) {
            state.material.roughness = min(1.0, max(0.04, rough))
        }
        if let colorHex = options["colorHex"], !colorHex.isEmpty {
            state.material.colorHex = colorHex
        }
    }

    private func loadModelOnRenderQueue(builtIn: String?, urlString: String?) {
        guard let root = contentRoot else { return }
        stateLock.lock()
        if let builtIn = builtIn, !builtIn.isEmpty {
            state.currentBuiltIn = builtIn
        }
        let targetBuiltIn = state.currentBuiltIn
        let matConfig = state.material
        stateLock.unlock()

        let nextNode: SCNNode
        if let urlString = urlString, !urlString.isEmpty,
           let external = Native3DGeometryBuilder.loadExternalNode(urlString: urlString, materialConfig: nil) {
            nextNode = external
        } else {
            nextNode = Native3DGeometryBuilder.makeBuiltInNode(name: targetBuiltIn, materialConfig: matConfig)
        }

        activeModelNode?.removeFromParentNode()
        root.addChildNode(nextNode)
        activeModelNode = nextNode
    }

    private func startDisplayLink(fps: Int) {
        displayLink?.invalidate()
        let link = CADisplayLink(target: self, selector: #selector(onDisplayLink(_:)))
        if #available(iOS 15.0, *) {
            let target = Float(fps)
            link.preferredFrameRateRange = CAFrameRateRange(
                minimum: min(30, target),
                maximum: target,
                preferred: target
            )
        } else {
            link.preferredFramesPerSecond = fps
        }
        link.add(to: .main, forMode: .common)
        displayLink = link
    }

    @objc private func onDisplayLink(_ link: CADisplayLink) {
        renderQueue.async { [weak self] in
            self?.renderFrame()
        }
    }

    private func renderFrame() {
        guard !isRenderingFrame,
              let config = config,
              let sink = sink,
              let pool = compositor.pixelBufferPool,
              let pixelBuffer = compositor.nextPixelBuffer() else {
            return
        }
        isRenderingFrame = true

        let now = CACurrentMediaTime()
        let deltaTime = Float(min(0.05, max(0.001, now - lastFrameTime)))
        lastFrameTime = now

        let pose = advanceCameraState(deltaTime: deltaTime)
        updateCameraNode(pose: pose)

        guard let renderer = scnRenderer else {
            isRenderingFrame = false
            sink.pushPixelBuffer(pixelBuffer, presentationTimeMs: now * 1000.0)
            return
        }

        let committed = compositor.renderAndCommit(
            renderer: renderer,
            pixelBuffer: pixelBuffer,
            config: config,
            elapsed: now - startTime
        ) { [weak self] in
            self?.renderQueue.async { [weak self] in
                guard let self = self else { return }
                self.isRenderingFrame = false
                guard let activeConfig = self.config,
                      self.sink != nil,
                      self.compositor.pixelBufferPool === pool,
                      CVPixelBufferGetWidth(pixelBuffer) == activeConfig.width,
                      CVPixelBufferGetHeight(pixelBuffer) == activeConfig.codedHeight else {
                    return
                }
                sink.pushPixelBuffer(pixelBuffer, presentationTimeMs: now * 1000.0)
            }
        }
        if !committed {
            isRenderingFrame = false
        }
    }

    private func advanceCameraState(deltaTime: Float) -> CameraPose {
        stateLock.lock()
        defer { stateLock.unlock() }
        if state.autoRotate && !state.isDragging {
            state.yaw += deltaTime * 0.72
        }
        return CameraPose(yaw: state.yaw, pitch: state.pitch, distance: state.distance)
    }

    private func updateCameraNode(pose: CameraPose) {
        guard let cameraNode = cameraNode else { return }
        let cosPitch = cos(pose.pitch)
        let posX = pose.distance * cosPitch * sin(pose.yaw)
        let posY = pose.distance * sin(pose.pitch)
        let posZ = pose.distance * cosPitch * cos(pose.yaw)
        cameraNode.position = SCNVector3(posX, posY, posZ)
        cameraNode.look(at: SCNVector3Zero)
    }
}
