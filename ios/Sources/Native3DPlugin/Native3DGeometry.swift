import Foundation
import SceneKit
import UIKit

struct BuiltSceneComponents {
    let scene: SCNScene
    let cameraNode: SCNNode
    let contentRoot: SCNNode
}

private struct FaceTriplet {
    let first: Int
    let second: Int
    let third: Int
}

enum Native3DGeometryBuilder {
    static func makeScene() -> BuiltSceneComponents {
        let scene = SCNScene()
        scene.background.contents = UIColor.clear
        scene.lightingEnvironment.contents = makeStudioEnvironmentImage()
        scene.lightingEnvironment.intensity = 1.35

        setupStudioLights(in: scene.rootNode)

        let camera = SCNCamera()
        camera.fieldOfView = 42
        camera.zNear = 0.1
        camera.zFar = 100.0
        let cameraNode = SCNNode()
        cameraNode.camera = camera
        cameraNode.position = SCNVector3(0, 0, 3.8)
        scene.rootNode.addChildNode(cameraNode)

        let contentRoot = SCNNode()
        scene.rootNode.addChildNode(contentRoot)
        return BuiltSceneComponents(scene: scene, cameraNode: cameraNode, contentRoot: contentRoot)
    }

    static func makeBuiltInNode(name: String, materialConfig: Native3DMaterialConfig) -> SCNNode {
        let material = makePBRMaterial(config: materialConfig)
        switch name {
        case "crystal-icosahedron":
            let geometry = makeCrystalIcosahedronGeometry()
            geometry.materials = [material]
            return SCNNode(geometry: geometry)
        case "product-box":
            let box = SCNBox(width: 1.48, height: 1.48, length: 1.48, chamferRadius: 0.18)
            box.chamferSegmentCount = 10
            box.materials = [material]
            return SCNNode(geometry: box)
        case "planetary-sphere":
            return makePlanetarySphereNode(materialConfig: materialConfig)
        default:
            let torus = SCNTorus(ringRadius: 1.0, pipeRadius: 0.36)
            torus.ringSegmentCount = 72
            torus.pipeSegmentCount = 36
            torus.materials = [material]
            let node = SCNNode(geometry: torus)
            node.eulerAngles = SCNVector3(Float.pi * 0.22, 0, 0)
            return node
        }
    }

    static func loadExternalNode(urlString: String, materialConfig: Native3DMaterialConfig?) -> SCNNode? {
        guard let resolvedURL = resolveLocalURL(from: urlString) else { return nil }
        guard let loadedScene = try? SCNScene(
            url: resolvedURL,
            options: [.checkConsistency: true]
        ) else {
            return nil
        }

        let container = SCNNode()
        for child in loadedScene.rootNode.childNodes {
            container.addChildNode(child.clone())
        }
        guard !container.childNodes.isEmpty else { return nil }

        normalizeNodeScale(container)
        if let config = materialConfig {
            applyMaterial(config: config, to: container)
        }
        return container
    }

    static func applyMaterial(config: Native3DMaterialConfig, to rootNode: SCNNode) {
        let primaryMaterial = makePBRMaterial(config: config)
        rootNode.enumerateHierarchy { node, _ in
            guard let geometry = node.geometry else { return }
            if node.name == "planetary-ring" {
                let ringMaterial = makePBRMaterial(
                    config: Native3DMaterialConfig(
                        metalness: max(0.35, config.metalness * 0.9),
                        roughness: min(0.85, config.roughness + 0.12),
                        colorHex: config.colorHex
                    )
                )
                ringMaterial.isDoubleSided = true
                geometry.materials = [ringMaterial]
            } else {
                geometry.materials = [primaryMaterial]
            }
        }
    }

    static func makePBRMaterial(config: Native3DMaterialConfig) -> SCNMaterial {
        let material = SCNMaterial()
        material.lightingModel = .physicallyBased
        material.diffuse.contents = Native3D.parseColor(hex: config.colorHex)
        material.metalness.contents = NSNumber(value: config.metalness)
        material.roughness.contents = NSNumber(value: config.roughness)
        material.clearCoat.contents = NSNumber(value: max(0.0, 1.0 - config.roughness) * 0.35)
        material.clearCoatRoughness.contents = NSNumber(value: 0.12)
        return material
    }

    private static func makePlanetarySphereNode(materialConfig: Native3DMaterialConfig) -> SCNNode {
        let group = SCNNode()
        let sphere = SCNSphere(radius: 0.94)
        sphere.segmentCount = 64
        sphere.materials = [makePBRMaterial(config: materialConfig)]
        group.addChildNode(SCNNode(geometry: sphere))

        let ring = SCNTorus(ringRadius: 1.48, pipeRadius: 0.14)
        ring.ringSegmentCount = 72
        ring.pipeSegmentCount = 16
        let ringMaterial = makePBRMaterial(config: materialConfig)
        ringMaterial.isDoubleSided = true
        ring.materials = [ringMaterial]

        let ringNode = SCNNode(geometry: ring)
        ringNode.name = "planetary-ring"
        ringNode.scale = SCNVector3(1.0, 0.12, 1.0)
        ringNode.eulerAngles = SCNVector3(0.36, 0.0, 0.18)
        group.addChildNode(ringNode)
        return group
    }

    private static func makeCrystalIcosahedronGeometry() -> SCNGeometry {
        let golden = Float((1.0 + sqrt(5.0)) * 0.5)
        let rawVertices: [SIMD3<Float>] = [
            SIMD3(-1, golden, 0), SIMD3(1, golden, 0), SIMD3(-1, -golden, 0), SIMD3(1, -golden, 0),
            SIMD3(0, -1, golden), SIMD3(0, 1, golden), SIMD3(0, -1, -golden), SIMD3(0, 1, -golden),
            SIMD3(golden, 0, -1), SIMD3(golden, 0, 1), SIMD3(-golden, 0, -1), SIMD3(-golden, 0, 1)
        ].map { simd_normalize($0) * 1.24 }

        let faces: [FaceTriplet] = [
            FaceTriplet(first: 0, second: 11, third: 5), FaceTriplet(first: 0, second: 5, third: 1),
            FaceTriplet(first: 0, second: 1, third: 7), FaceTriplet(first: 0, second: 7, third: 10),
            FaceTriplet(first: 0, second: 10, third: 11), FaceTriplet(first: 1, second: 5, third: 9),
            FaceTriplet(first: 5, second: 11, third: 4), FaceTriplet(first: 11, second: 10, third: 2),
            FaceTriplet(first: 10, second: 7, third: 6), FaceTriplet(first: 7, second: 1, third: 8),
            FaceTriplet(first: 3, second: 9, third: 4), FaceTriplet(first: 3, second: 4, third: 2),
            FaceTriplet(first: 3, second: 2, third: 6), FaceTriplet(first: 3, second: 6, third: 8),
            FaceTriplet(first: 3, second: 8, third: 9), FaceTriplet(first: 4, second: 9, third: 5),
            FaceTriplet(first: 2, second: 4, third: 11), FaceTriplet(first: 6, second: 2, third: 10),
            FaceTriplet(first: 8, second: 6, third: 7), FaceTriplet(first: 9, second: 8, third: 1)
        ]

        var vertices: [SCNVector3] = []
        var normals: [SCNVector3] = []
        var indices: [Int32] = []

        for face in faces {
            let posA = rawVertices[face.first]
            let posB = rawVertices[face.second]
            let posC = rawVertices[face.third]
            let faceNorm = simd_normalize(simd_cross(posB - posA, posC - posA))
            let baseIndex = Int32(vertices.count)
            vertices.append(SCNVector3(posA.x, posA.y, posA.z))
            vertices.append(SCNVector3(posB.x, posB.y, posB.z))
            vertices.append(SCNVector3(posC.x, posC.y, posC.z))
            let scnNorm = SCNVector3(faceNorm.x, faceNorm.y, faceNorm.z)
            normals.append(contentsOf: [scnNorm, scnNorm, scnNorm])
            indices.append(contentsOf: [baseIndex, baseIndex + 1, baseIndex + 2])
        }

        let vertexSource = SCNGeometrySource(vertices: vertices)
        let normalSource = SCNGeometrySource(normals: normals)
        let element = SCNGeometryElement(indices: indices, primitiveType: .triangles)
        return SCNGeometry(sources: [vertexSource, normalSource], elements: [element])
    }

    private static func setupStudioLights(in rootNode: SCNNode) {
        let keyLight = SCNLight()
        keyLight.type = .directional
        keyLight.intensity = 1200
        keyLight.color = UIColor(red: 1.0, green: 0.98, blue: 0.95, alpha: 1.0)
        let keyNode = SCNNode()
        keyNode.light = keyLight
        keyNode.eulerAngles = SCNVector3(-0.65, 0.55, 0)
        rootNode.addChildNode(keyNode)

        let rimLight = SCNLight()
        rimLight.type = .directional
        rimLight.intensity = 850
        rimLight.color = UIColor(red: 0.42, green: 0.82, blue: 1.0, alpha: 1.0)
        let rimNode = SCNNode()
        rimNode.light = rimLight
        rimNode.eulerAngles = SCNVector3(0.45, -2.4, 0)
        rootNode.addChildNode(rimNode)

        let fillLight = SCNLight()
        fillLight.type = .ambient
        fillLight.intensity = 280
        fillLight.color = UIColor(red: 0.72, green: 0.78, blue: 0.92, alpha: 1.0)
        let fillNode = SCNNode()
        fillNode.light = fillLight
        rootNode.addChildNode(fillNode)
    }

    private static func makeStudioEnvironmentImage() -> UIImage {
        let size = CGSize(width: 256, height: 128)
        let renderer = UIGraphicsImageRenderer(size: size)
        return renderer.image { ctx in
            let cgCtx = ctx.cgContext
            let colors = [
                UIColor(red: 0.94, green: 0.97, blue: 1.0, alpha: 1.0).cgColor,
                UIColor(red: 0.28, green: 0.48, blue: 0.74, alpha: 1.0).cgColor,
                UIColor(red: 0.08, green: 0.11, blue: 0.18, alpha: 1.0).cgColor,
                UIColor(red: 0.18, green: 0.22, blue: 0.30, alpha: 1.0).cgColor
            ] as CFArray
            let locations: [CGFloat] = [0.0, 0.32, 0.62, 1.0]
            if let gradient = CGGradient(
                colorsSpace: CGColorSpaceCreateDeviceRGB(),
                colors: colors,
                locations: locations
            ) {
                cgCtx.drawLinearGradient(
                    gradient,
                    start: .zero,
                    end: CGPoint(x: 0, y: size.height),
                    options: []
                )
            }
            cgCtx.setFillColor(UIColor(red: 1.0, green: 0.99, blue: 0.96, alpha: 0.85).cgColor)
            cgCtx.fillEllipse(in: CGRect(x: 34, y: 14, width: 76, height: 24))
            cgCtx.setFillColor(UIColor(red: 0.42, green: 0.88, blue: 1.0, alpha: 0.75).cgColor)
            cgCtx.fillEllipse(in: CGRect(x: 156, y: 24, width: 68, height: 22))
        }
    }

    private static func resolveLocalURL(from urlString: String) -> URL? {
        let trimmed = urlString.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return nil }
        if trimmed.hasPrefix("file://"), let parsed = URL(string: trimmed) {
            return parsed
        }
        if FileManager.default.fileExists(atPath: trimmed) {
            return URL(fileURLWithPath: trimmed)
        }
        if let bundleURL = Bundle.main.url(forResource: trimmed, withExtension: nil) {
            return bundleURL
        }
        return nil
    }

    private static func normalizeNodeScale(_ node: SCNNode) {
        let (minBound, maxBound) = node.boundingBox
        let spanX = maxBound.x - minBound.x
        let spanY = maxBound.y - minBound.y
        let spanZ = maxBound.z - minBound.z
        let maxSpan = max(spanX, max(spanY, spanZ))
        guard maxSpan > 0.0001 else { return }

        let scaleFactor = 2.15 / maxSpan
        let centerX = (minBound.x + maxBound.x) * 0.5
        let centerY = (minBound.y + maxBound.y) * 0.5
        let centerZ = (minBound.z + maxBound.z) * 0.5

        node.scale = SCNVector3(scaleFactor, scaleFactor, scaleFactor)
        node.position = SCNVector3(
            -centerX * scaleFactor,
            -centerY * scaleFactor,
            -centerZ * scaleFactor
        )
    }
}
