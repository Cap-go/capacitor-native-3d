import CoreVideo
import Foundation
import Metal
import SceneKit

#if canImport(CapgoNativeSurfaceCore)
import CapgoNativeSurfaceCore
#elseif canImport(CapgoCapacitorNativeSurface)
import CapgoCapacitorNativeSurface
#endif

struct CompositeUniforms {
    var stackedAlpha: Float
    var aspect: Float
    var pad0: Float
    var pad1: Float
}

/// Manages offscreen Metal render targets, CVPixelBufferPool, and the stacked RGB+Alpha composite pass.
final class Native3DMetalCompositor {
    let device: MTLDevice?
    private let commandQueue: MTLCommandQueue?
    private var compositePipeline: MTLRenderPipelineState?
    private var textureCache: CVMetalTextureCache?
    private(set) var pixelBufferPool: CVPixelBufferPool?
    private var colorTexture: MTLTexture?
    private var depthTexture: MTLTexture?

    init() {
        let metalDevice = MTLCreateSystemDefaultDevice()
        self.device = metalDevice
        self.commandQueue = metalDevice?.makeCommandQueue()
    }

    func configure(config: NativeSurfaceConfig) throws {
        if let device = device {
            try setupMetalPipeline(device: device)
            createOffscreenTargets(device: device, width: config.width, height: config.height)
        }
        try setupPixelBufferPool(width: config.width, codedHeight: config.codedHeight)
    }

    func resize(width: Int, height: Int, codedHeight: Int) {
        try? setupPixelBufferPool(width: width, codedHeight: codedHeight)
        if let device = device {
            createOffscreenTargets(device: device, width: width, height: height)
        }
    }

    func reset() {
        pixelBufferPool = nil
        textureCache = nil
        colorTexture = nil
        depthTexture = nil
    }

    func nextPixelBuffer() -> CVPixelBuffer? {
        guard let pool = pixelBufferPool else { return nil }
        var bufferOpt: CVPixelBuffer?
        let status = CVPixelBufferPoolCreatePixelBuffer(kCFAllocatorDefault, pool, &bufferOpt)
        return status == kCVReturnSuccess ? bufferOpt : nil
    }

    func renderAndCommit(
        renderer: SCNRenderer,
        pixelBuffer: CVPixelBuffer,
        config: NativeSurfaceConfig,
        elapsed: CFTimeInterval,
        completion: @escaping () -> Void
    ) -> Bool {
        guard let commandQueue = commandQueue,
              let pipeline = compositePipeline,
              let textureCache = textureCache,
              let colorTex = colorTexture,
              let depthTex = depthTexture else {
            return false
        }

        var cvTextureOpt: CVMetalTexture?
        let status = CVMetalTextureCacheCreateTextureFromImage(
            kCFAllocatorDefault,
            textureCache,
            pixelBuffer,
            nil,
            .bgra8Unorm,
            config.width,
            config.codedHeight,
            0,
            &cvTextureOpt
        )
        guard status == kCVReturnSuccess,
              let cvTexture = cvTextureOpt,
              let outputTex = CVMetalTextureGetTexture(cvTexture),
              let commandBuffer = commandQueue.makeCommandBuffer() else {
            return false
        }

        let scenePass = makeScenePass(colorTex: colorTex, depthTex: depthTex)
        let viewport = CGRect(x: 0, y: 0, width: config.width, height: config.height)
        renderer.render(
            atTime: elapsed,
            viewport: viewport,
            commandBuffer: commandBuffer,
            passDescriptor: scenePass
        )

        encodeComposite(
            pipeline: pipeline,
            sourceTex: colorTex,
            outputTex: outputTex,
            config: config,
            commandBuffer: commandBuffer
        )

        commandBuffer.addCompletedHandler { _ in
            _ = cvTexture
            completion()
        }
        commandBuffer.commit()
        return true
    }

    private func makeScenePass(colorTex: MTLTexture, depthTex: MTLTexture) -> MTLRenderPassDescriptor {
        let pass = MTLRenderPassDescriptor()
        pass.colorAttachments[0].texture = colorTex
        pass.colorAttachments[0].loadAction = .clear
        pass.colorAttachments[0].storeAction = .store
        pass.colorAttachments[0].clearColor = MTLClearColor(red: 0, green: 0, blue: 0, alpha: 0)
        pass.depthAttachment.texture = depthTex
        pass.depthAttachment.loadAction = .clear
        pass.depthAttachment.storeAction = .dontCare
        pass.depthAttachment.clearDepth = 1.0
        return pass
    }

    private func encodeComposite(
        pipeline: MTLRenderPipelineState,
        sourceTex: MTLTexture,
        outputTex: MTLTexture,
        config: NativeSurfaceConfig,
        commandBuffer: MTLCommandBuffer
    ) {
        let pass = MTLRenderPassDescriptor()
        pass.colorAttachments[0].texture = outputTex
        pass.colorAttachments[0].loadAction = .clear
        pass.colorAttachments[0].storeAction = .store
        pass.colorAttachments[0].clearColor = MTLClearColor(red: 0, green: 0, blue: 0, alpha: 1)

        guard let encoder = commandBuffer.makeRenderCommandEncoder(descriptor: pass) else { return }
        var uniforms = CompositeUniforms(
            stackedAlpha: config.stackedAlpha ? 1.0 : 0.0,
            aspect: Float(config.width) / Float(max(1, config.height)),
            pad0: 0,
            pad1: 0
        )
        encoder.setRenderPipelineState(pipeline)
        encoder.setFragmentTexture(sourceTex, index: 0)
        encoder.setFragmentBytes(&uniforms, length: MemoryLayout<CompositeUniforms>.stride, index: 0)
        encoder.drawPrimitives(type: .triangle, vertexStart: 0, vertexCount: 3)
        encoder.endEncoding()
    }

    private func setupMetalPipeline(device: MTLDevice) throws {
        var cache: CVMetalTextureCache?
        let status = CVMetalTextureCacheCreate(kCFAllocatorDefault, nil, device, nil, &cache)
        guard status == kCVReturnSuccess, let cache = cache else {
            throw NSError(
                domain: "CapgoNative3D.Metal",
                code: Int(status),
                userInfo: [NSLocalizedDescriptionKey: "Failed to create CVMetalTextureCache"]
            )
        }
        self.textureCache = cache

        let library = try device.makeLibrary(source: Self.compositeShaderSource, options: nil)
        guard let vertexFn = library.makeFunction(name: "vs_quad"),
              let fragmentFn = library.makeFunction(name: "fs_composite") else {
            throw NSError(
                domain: "CapgoNative3D.Metal",
                code: -2,
                userInfo: [NSLocalizedDescriptionKey: "Missing composite shader functions"]
            )
        }

        let desc = MTLRenderPipelineDescriptor()
        desc.vertexFunction = vertexFn
        desc.fragmentFunction = fragmentFn
        desc.colorAttachments[0].pixelFormat = .bgra8Unorm
        self.compositePipeline = try device.makeRenderPipelineState(descriptor: desc)
    }

    private func createOffscreenTargets(device: MTLDevice, width: Int, height: Int) {
        let colorDesc = MTLTextureDescriptor.texture2DDescriptor(
            pixelFormat: .bgra8Unorm,
            width: width,
            height: height,
            mipmapped: false
        )
        colorDesc.usage = [.renderTarget, .shaderRead]
        colorDesc.storageMode = .private
        self.colorTexture = device.makeTexture(descriptor: colorDesc)

        let depthDesc = MTLTextureDescriptor.texture2DDescriptor(
            pixelFormat: .depth32Float,
            width: width,
            height: height,
            mipmapped: false
        )
        depthDesc.usage = [.renderTarget]
        depthDesc.storageMode = .private
        self.depthTexture = device.makeTexture(descriptor: depthDesc)
    }

    private func setupPixelBufferPool(width: Int, codedHeight: Int) throws {
        let attrs: [CFString: Any] = [
            kCVPixelBufferPixelFormatTypeKey: kCVPixelFormatType_32BGRA,
            kCVPixelBufferWidthKey: width,
            kCVPixelBufferHeightKey: codedHeight,
            kCVPixelBufferMetalCompatibilityKey: true,
            kCVPixelBufferIOSurfacePropertiesKey: [:] as CFDictionary
        ]
        var pool: CVPixelBufferPool?
        let status = CVPixelBufferPoolCreate(kCFAllocatorDefault, nil, attrs as CFDictionary, &pool)
        guard status == kCVReturnSuccess, let pool = pool else {
            throw NSError(
                domain: "CapgoNative3D.Metal",
                code: Int(status),
                userInfo: [NSLocalizedDescriptionKey: "Failed to create CVPixelBufferPool"]
            )
        }
        self.pixelBufferPool = pool
    }

    private static let compositeShaderSource = """
    #include <metal_stdlib>
    using namespace metal;

    struct CompositeUniforms {
        float stackedAlpha;
        float aspect;
        float pad0;
        float pad1;
    };

    struct VSOut {
        float4 position [[position]];
        float2 uv;
    };

    vertex VSOut vs_quad(uint vid [[vertex_id]]) {
        float2 pos[3] = { float2(-1.0, -1.0), float2(3.0, -1.0), float2(-1.0, 3.0) };
        VSOut out;
        out.position = float4(pos[vid], 0.0, 1.0);
        out.uv = float2((pos[vid].x + 1.0) * 0.5, (1.0 - pos[vid].y) * 0.5);
        return out;
    }

    fragment float4 fs_composite(
        VSOut in [[stage_in]],
        texture2d<float> sceneTex [[texture(0)]],
        constant CompositeUniforms &u [[buffer(0)]]
    ) {
        constexpr sampler linearSampler(filter::linear, address::clamp_to_edge);
        float2 uv = in.uv;

        if (u.stackedAlpha > 0.5) {
            bool isAlphaHalf = uv.y >= 0.5;
            float2 sampleUV = float2(uv.x, isAlphaHalf ? (uv.y - 0.5) * 2.0 : uv.y * 2.0);
            float4 sampleCol = sceneTex.sample(linearSampler, sampleUV);
            float alpha = clamp(sampleCol.a, 0.0, 1.0);
            if (isAlphaHalf) {
                return float4(alpha, alpha, alpha, 1.0);
            }
            float3 straightRgb = alpha > 0.001 ? clamp(sampleCol.rgb / alpha, 0.0, 1.0) : float3(0.0);
            return float4(straightRgb, 1.0);
        }

        float4 sampleCol = sceneTex.sample(linearSampler, uv);
        float2 grid = abs(fract(uv * float2(10.0 * u.aspect, 10.0) - 0.5) - 0.5) / 0.035;
        float line = 1.0 - min(min(grid.x, grid.y), 1.0);
        float3 studioBg = mix(float3(0.04, 0.06, 0.12), float3(0.08, 0.11, 0.20), uv.y)
            + float3(0.08, 0.13, 0.22) * line * 0.45;
        float3 composited = clamp(sampleCol.rgb + studioBg * (1.0 - clamp(sampleCol.a, 0.0, 1.0)), 0.0, 1.0);
        return float4(composited, 1.0);
    }
    """
}
