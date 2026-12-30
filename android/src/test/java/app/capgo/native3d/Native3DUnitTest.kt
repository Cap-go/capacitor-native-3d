package app.capgo.native3d

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class Native3DUnitTest {
    @Test
    fun pluginVersionAndBuiltInModels() {
        val impl = Native3D()
        assertEquals("9.0.0", impl.getPluginVersion())
        assertEquals(
            listOf("metallic-torus", "crystal-icosahedron", "product-box", "planetary-sphere"),
            impl.listModels()
        )
    }

    @Test
    fun parseHexColor() {
        val rgb = Native3D.parseHexRgb("#ff8000")
        assertEquals(1.0f, rgb[0], 0.01f)
        assertEquals(128f / 255f, rgb[1], 0.01f)
        assertEquals(0.0f, rgb[2], 0.01f)
    }

    @Test
    fun buildAllProceduralMeshes() {
        for (model in Native3D.BUILT_IN_MODELS) {
            val mesh = Native3DMeshBuilder.buildBuiltIn(model)
            assertTrue("Vertices empty for $model", mesh.vertices.isNotEmpty())
            assertTrue("Triangles empty for $model", mesh.triangles.isNotEmpty())
        }
    }

    @Test
    fun parseSimpleObjMesh() {
        val obj = """
            v 0 0 0
            v 2 0 0
            v 0 2 0
            v 0 0 2
            f 1 2 3
            f 1 2 4
        """.trimIndent()
        val mesh = Native3DMeshBuilder.parseObj(obj)
        assertNotNull(mesh)
        assertEquals(4, mesh!!.vertices.size)
        assertEquals(2, mesh.triangles.size)
    }

    @Test
    fun producerCommandHandling() {
        val producer = Native3DProducer()
        assertEquals("native-3d", producer.producerType)
        assertNotNull(producer.handleCommand("setCamera", mapOf("yaw" to "1.0", "pitch" to "0.2", "distance" to "4.2")))
        assertNotNull(producer.handleCommand("setMaterial", mapOf("metalness" to "0.9", "roughness" to "0.15", "colorHex" to "#38bdf8")))
        assertNotNull(producer.handleCommand("loadModel", mapOf("builtIn" to "planetary-sphere", "autoRotate" to "false")))
        assertNull(producer.handleCommand("unknown", emptyMap()))
    }
}
