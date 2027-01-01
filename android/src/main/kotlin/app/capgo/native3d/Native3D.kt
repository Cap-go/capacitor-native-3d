package app.capgo.native3d

class Native3D {
    companion object {
        const val PLUGIN_VERSION = "9.0.2"
        val BUILT_IN_MODELS: List<String> = listOf(
            "metallic-torus",
            "crystal-icosahedron",
            "product-box",
            "planetary-sphere"
        )

        fun parseHexRgb(hex: String): FloatArray {
            val cleaned = hex.trim().removePrefix("#")
            val normalized = when {
                cleaned.length == 3 -> buildString(6) {
                    for (ch in cleaned) {
                        append(ch)
                        append(ch)
                    }
                }
                cleaned.length >= 6 -> cleaned.substring(0, 6)
                else -> return floatArrayOf(0.22f, 0.74f, 0.97f)
            }
            val rgb = normalized.toIntOrNull(16) ?: return floatArrayOf(0.22f, 0.74f, 0.97f)
            val r = ((rgb shr 16) and 0xFF) / 255f
            val g = ((rgb shr 8) and 0xFF) / 255f
            val b = (rgb and 0xFF) / 255f
            return floatArrayOf(r, g, b)
        }
    }

    fun getPluginVersion(): String = PLUGIN_VERSION

    fun listModels(): List<String> = BUILT_IN_MODELS
}
