import Capacitor
import Foundation

#if canImport(CapgoNativeSurfaceCore)
import CapgoNativeSurfaceCore
#elseif canImport(CapgoCapacitorNativeSurface)
import CapgoCapacitorNativeSurface
#endif
#if canImport(CapacitorNativeSurfacePlugin)
import CapacitorNativeSurfacePlugin
#endif

@objc(Native3DPlugin)
public class Native3DPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "Native3DPlugin"
    public let jsName = "Native3D"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getPluginVersion", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "listModels", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "loadModel", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setCamera", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setMaterial", returnType: CAPPluginReturnPromise)
    ]

    private let implementation = Native3D()

    override public func load() {
        super.load()
        // Apps never install Native Surface: register its bridge when the app does not list it.
        CapacitorNativeSurfacePlugin.ensureRegistered(on: bridge)
        NativeSurfaceRegistry.shared.registerProducer(type: "native-3d") {
            Native3DProducer()
        }
    }

    @objc func getPluginVersion(_ call: CAPPluginCall) {
        call.resolve([
            "version": implementation.getPluginVersion()
        ])
    }

    @objc func listModels(_ call: CAPPluginCall) {
        call.resolve([
            "builtInModels": implementation.listModels()
        ])
    }

    @objc func loadModel(_ call: CAPPluginCall) {
        guard let surfaceId = call.getString("surfaceId"), !surfaceId.isEmpty else {
            call.reject("Missing required parameter: surfaceId")
            return
        }

        var payload: [String: String] = [:]
        if let url = call.getString("url") {
            payload["url"] = url
        }
        if let builtIn = call.getString("builtIn") {
            payload["builtIn"] = builtIn
        }
        if let autoRotate = call.getBool("autoRotate") {
            payload["autoRotate"] = autoRotate ? "true" : "false"
        }

        do {
            _ = try NativeSurfaceManager.shared.sendCommand(
                surfaceId: surfaceId,
                command: "loadModel",
                payload: payload
            )
            call.resolve()
        } catch {
            call.reject(error.localizedDescription)
        }
    }

    @objc func setCamera(_ call: CAPPluginCall) {
        guard let surfaceId = call.getString("surfaceId"), !surfaceId.isEmpty else {
            call.reject("Missing required parameter: surfaceId")
            return
        }

        var payload: [String: String] = [:]
        if let yaw = call.getDouble("yaw") {
            payload["yaw"] = String(yaw)
        }
        if let pitch = call.getDouble("pitch") {
            payload["pitch"] = String(pitch)
        }
        if let distance = call.getDouble("distance") {
            payload["distance"] = String(distance)
        }

        do {
            _ = try NativeSurfaceManager.shared.sendCommand(
                surfaceId: surfaceId,
                command: "setCamera",
                payload: payload
            )
            call.resolve()
        } catch {
            call.reject(error.localizedDescription)
        }
    }

    @objc func setMaterial(_ call: CAPPluginCall) {
        guard let surfaceId = call.getString("surfaceId"), !surfaceId.isEmpty else {
            call.reject("Missing required parameter: surfaceId")
            return
        }

        var payload: [String: String] = [:]
        if let metalness = call.getDouble("metalness") {
            payload["metalness"] = String(metalness)
        }
        if let roughness = call.getDouble("roughness") {
            payload["roughness"] = String(roughness)
        }
        if let colorHex = call.getString("colorHex") {
            payload["colorHex"] = colorHex
        }

        do {
            _ = try NativeSurfaceManager.shared.sendCommand(
                surfaceId: surfaceId,
                command: "setMaterial",
                payload: payload
            )
            call.resolve()
        } catch {
            call.reject(error.localizedDescription)
        }
    }
}
