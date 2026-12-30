import Foundation
import UIKit

public struct Native3DMaterialConfig: Sendable {
    public var metalness: Float
    public var roughness: Float
    public var colorHex: String

    public init(metalness: Float = 0.85, roughness: Float = 0.18, colorHex: String = "#38bdf8") {
        self.metalness = min(1.0, max(0.0, metalness))
        self.roughness = min(1.0, max(0.04, roughness))
        self.colorHex = colorHex
    }
}

@objc public class Native3D: NSObject {
    public static let pluginVersion = "9.0.0"
    public static let builtInModels: [String] = [
        "metallic-torus",
        "crystal-icosahedron",
        "product-box",
        "planetary-sphere"
    ]

    @objc public func getPluginVersion() -> String {
        return Self.pluginVersion
    }

    @objc public func listModels() -> [String] {
        return Self.builtInModels
    }

    public static func parseColor(hex: String) -> UIColor {
        let trimmed = hex.trimmingCharacters(in: .whitespacesAndNewlines)
        let stripped = trimmed.hasPrefix("#") ? String(trimmed.dropFirst()) : trimmed
        let normalized: String
        if stripped.count == 3 {
            normalized = stripped.map { "\($0)\($0)" }.joined()
        } else if stripped.count >= 6 {
            normalized = String(stripped.prefix(6))
        } else {
            return UIColor(red: 0.22, green: 0.74, blue: 0.97, alpha: 1.0)
        }

        var rgbValue: UInt64 = 0
        guard Scanner(string: normalized).scanHexInt64(&rgbValue) else {
            return UIColor(red: 0.22, green: 0.74, blue: 0.97, alpha: 1.0)
        }

        let red = CGFloat((rgbValue >> 16) & 0xFF) / 255.0
        let green = CGFloat((rgbValue >> 8) & 0xFF) / 255.0
        let blue = CGFloat(rgbValue & 0xFF) / 255.0
        return UIColor(red: red, green: green, blue: blue, alpha: 1.0)
    }
}
