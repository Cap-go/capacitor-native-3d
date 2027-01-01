package app.capgo.native3d

import app.capgo.nativesurface.core.NativeSurfaceManager
import app.capgo.nativesurface.core.NativeSurfaceRegistry
import app.capgo.nativesurface.plugin.CapacitorNativeSurfacePlugin
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "Native3D")
class Native3DPlugin : Plugin() {

    private val implementation = Native3D()

    override fun load() {
        super.load()
        // Apps never install Native Surface: register its bridge when the app does not list it.
        CapacitorNativeSurfacePlugin.ensureRegistered(bridge)
        NativeSurfaceRegistry.registerProducer("native-3d") { Native3DProducer() }
    }

    @PluginMethod
    fun getPluginVersion(call: PluginCall) {
        val ret = JSObject().apply {
            put("version", implementation.getPluginVersion())
        }
        call.resolve(ret)
    }

    @PluginMethod
    fun listModels(call: PluginCall) {
        val models = JSArray()
        for (model in implementation.listModels()) {
            models.put(model)
        }
        val ret = JSObject().apply {
            put("builtInModels", models)
        }
        call.resolve(ret)
    }

    @PluginMethod
    fun loadModel(call: PluginCall) {
        val surfaceId = call.getString("surfaceId")?.takeIf { it.isNotBlank() }
            ?: return call.reject("Missing required parameter: surfaceId")

        val payload = HashMap<String, String>()
        call.getString("url")?.let { payload["url"] = it }
        call.getString("builtIn")?.let { payload["builtIn"] = it }
        call.getBoolean("autoRotate")?.let { payload["autoRotate"] = it.toString() }

        try {
            NativeSurfaceManager.sendCommand(surfaceId, "loadModel", payload)
            call.resolve()
        } catch (t: Throwable) {
            call.reject(t.message ?: "Failed to load 3D model")
        }
    }

    @PluginMethod
    fun setCamera(call: PluginCall) {
        val surfaceId = call.getString("surfaceId")?.takeIf { it.isNotBlank() }
            ?: return call.reject("Missing required parameter: surfaceId")

        val payload = HashMap<String, String>()
        call.getDouble("yaw")?.let { payload["yaw"] = it.toString() }
        call.getDouble("pitch")?.let { payload["pitch"] = it.toString() }
        call.getDouble("distance")?.let { payload["distance"] = it.toString() }

        try {
            NativeSurfaceManager.sendCommand(surfaceId, "setCamera", payload)
            call.resolve()
        } catch (t: Throwable) {
            call.reject(t.message ?: "Failed to update camera")
        }
    }

    @PluginMethod
    fun setMaterial(call: PluginCall) {
        val surfaceId = call.getString("surfaceId")?.takeIf { it.isNotBlank() }
            ?: return call.reject("Missing required parameter: surfaceId")

        val payload = HashMap<String, String>()
        call.getDouble("metalness")?.let { payload["metalness"] = it.toString() }
        call.getDouble("roughness")?.let { payload["roughness"] = it.toString() }
        call.getString("colorHex")?.let { payload["colorHex"] = it }

        try {
            NativeSurfaceManager.sendCommand(surfaceId, "setMaterial", payload)
            call.resolve()
        } catch (t: Throwable) {
            call.reject(t.message ?: "Failed to update material")
        }
    }
}
