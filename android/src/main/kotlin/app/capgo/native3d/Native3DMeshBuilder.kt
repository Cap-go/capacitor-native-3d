package app.capgo.native3d

import android.content.Context
import java.io.File
import java.net.URI
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin
import kotlin.math.sqrt

internal data class Vec3(val x: Float, val y: Float, val z: Float)

internal data class MeshTriangle(
    val a: Int,
    val b: Int,
    val c: Int,
    val twoSided: Boolean = false,
    val accent: Boolean = false
)

internal data class Mesh3D(
    val vertices: List<Vec3>,
    val triangles: List<MeshTriangle>
)

internal object Native3DMeshBuilder {
    fun buildBuiltIn(name: String): Mesh3D = when (name) {
        "crystal-icosahedron" -> buildIcosahedron()
        "product-box" -> buildProductBox()
        "planetary-sphere" -> buildPlanetarySphere()
        else -> buildTorus()
    }

    fun loadObjFromUrl(urlString: String, context: Context? = null): Mesh3D? {
        val text = readObjSource(urlString, context) ?: return null
        return parseObj(text)
    }

    fun parseObj(source: String): Mesh3D? {
        val rawVertices = ArrayList<FloatArray>()
        val triangles = ArrayList<MeshTriangle>()

        for (rawLine in source.lineSequence()) {
            val line = rawLine.trim()
            if (line.startsWith("v ")) {
                val parts = line.split(Regex("\\s+"))
                if (parts.size >= 4) {
                    val x = parts[1].toFloatOrNull()
                    val y = parts[2].toFloatOrNull()
                    val z = parts[3].toFloatOrNull()
                    if (x != null && y != null && z != null) {
                        rawVertices.add(floatArrayOf(x, y, z))
                    }
                }
            } else if (line.startsWith("f ")) {
                val parts = line.split(Regex("\\s+"))
                val indices = ArrayList<Int>(parts.size - 1)
                for (i in 1 until parts.size) {
                    val rawIdx = parts[i].substringBefore('/').toIntOrNull() ?: continue
                    if (rawIdx == 0) continue
                    val idx = if (rawIdx > 0) rawIdx - 1 else rawVertices.size + rawIdx
                    if (idx in rawVertices.indices) {
                        indices.add(idx)
                    }
                }
                for (i in 1 until indices.size - 1) {
                    triangles.add(MeshTriangle(indices[0], indices[i], indices[i + 1], twoSided = true))
                }
            }
        }

        if (rawVertices.isEmpty() || triangles.isEmpty()) return null

        var minX = Float.POSITIVE_INFINITY
        var minY = Float.POSITIVE_INFINITY
        var minZ = Float.POSITIVE_INFINITY
        var maxX = Float.NEGATIVE_INFINITY
        var maxY = Float.NEGATIVE_INFINITY
        var maxZ = Float.NEGATIVE_INFINITY
        for (v in rawVertices) {
            minX = min(minX, v[0])
            minY = min(minY, v[1])
            minZ = min(minZ, v[2])
            maxX = max(maxX, v[0])
            maxY = max(maxY, v[1])
            maxZ = max(maxZ, v[2])
        }

        val cx = (minX + maxX) * 0.5f
        val cy = (minY + maxY) * 0.5f
        val cz = (minZ + maxZ) * 0.5f
        val span = max(maxX - minX, max(maxY - minY, max(maxZ - minZ, 0.001f)))
        val scale = 2.1f / span

        val vertices = rawVertices.map { v ->
            Vec3((v[0] - cx) * scale, (v[1] - cy) * scale, (v[2] - cz) * scale)
        }
        return Mesh3D(vertices, triangles)
    }

    private fun readObjSource(urlString: String, context: Context?): String? {
        val trimmed = urlString.trim()
        if (trimmed.isEmpty()) return null
        return try {
            when {
                trimmed.startsWith("file://") -> File(URI(trimmed)).takeIf { it.exists() }?.readText()
                trimmed.startsWith("asset://") && context != null -> {
                    val assetPath = trimmed.removePrefix("asset://").removePrefix("/")
                    context.assets.open(assetPath).bufferedReader().use { it.readText() }
                }
                else -> {
                    val file = File(trimmed)
                    if (file.exists()) {
                        file.readText()
                    } else if (context != null) {
                        context.assets.open(trimmed.removePrefix("/")).bufferedReader().use { it.readText() }
                    } else {
                        null
                    }
                }
            }
        } catch (_: Throwable) {
            null
        }
    }

    private fun buildTorus(): Mesh3D {
        val majorSegs = 36
        val minorSegs = 18
        val majorR = 1.0f
        val minorR = 0.36f
        val vertices = ArrayList<Vec3>(majorSegs * minorSegs)
        val triangles = ArrayList<MeshTriangle>(majorSegs * minorSegs * 2)

        for (i in 0 until majorSegs) {
            val u = (i.toDouble() / majorSegs) * PI * 2.0
            val cu = cos(u).toFloat()
            val su = sin(u).toFloat()
            for (j in 0 until minorSegs) {
                val v = (j.toDouble() / minorSegs) * PI * 2.0
                val cv = cos(v).toFloat()
                val sv = sin(v).toFloat()
                val ring = majorR + minorR * cv
                vertices.add(Vec3(ring * cu, minorR * sv, ring * su))
            }
        }

        for (i in 0 until majorSegs) {
            val nextI = (i + 1) % majorSegs
            for (j in 0 until minorSegs) {
                val nextJ = (j + 1) % minorSegs
                val a = i * minorSegs + j
                val b = nextI * minorSegs + j
                val c = nextI * minorSegs + nextJ
                val d = i * minorSegs + nextJ
                triangles.add(MeshTriangle(a, b, c))
                triangles.add(MeshTriangle(a, c, d))
            }
        }

        return Mesh3D(vertices, triangles)
    }

    private fun buildIcosahedron(): Mesh3D {
        val phi = ((1.0 + sqrt(5.0)) * 0.5).toFloat()
        val raw = listOf(
            Vec3(-1f, phi, 0f), Vec3(1f, phi, 0f), Vec3(-1f, -phi, 0f), Vec3(1f, -phi, 0f),
            Vec3(0f, -1f, phi), Vec3(0f, 1f, phi), Vec3(0f, -1f, -phi), Vec3(0f, 1f, -phi),
            Vec3(phi, 0f, -1f), Vec3(phi, 0f, 1f), Vec3(-phi, 0f, -1f), Vec3(-phi, 0f, 1f)
        )
        val vertices = raw.map { v ->
            val len = sqrt(v.x * v.x + v.y * v.y + v.z * v.z).coerceAtLeast(1e-5f)
            val s = 1.24f / len
            Vec3(v.x * s, v.y * s, v.z * s)
        }
        val triangles = listOf(
            MeshTriangle(0, 11, 5), MeshTriangle(0, 5, 1), MeshTriangle(0, 1, 7),
            MeshTriangle(0, 7, 10), MeshTriangle(0, 10, 11), MeshTriangle(1, 5, 9),
            MeshTriangle(5, 11, 4), MeshTriangle(11, 10, 2), MeshTriangle(10, 7, 6),
            MeshTriangle(7, 1, 8), MeshTriangle(3, 9, 4), MeshTriangle(3, 4, 2),
            MeshTriangle(3, 2, 6), MeshTriangle(3, 6, 8), MeshTriangle(3, 8, 9),
            MeshTriangle(4, 9, 5), MeshTriangle(2, 4, 11), MeshTriangle(6, 2, 10),
            MeshTriangle(8, 6, 7), MeshTriangle(9, 8, 1)
        )
        return Mesh3D(vertices, triangles)
    }

    private fun buildProductBox(): Mesh3D {
        val vertices = ArrayList<Vec3>()
        val triangles = ArrayList<MeshTriangle>()
        val half = 0.88f
        val bevel = 0.14f
        val inner = half - bevel
        val steps = 4

        fun projectChamfer(x: Float, y: Float, z: Float): Vec3 {
            val cx = x.coerceIn(-inner, inner)
            val cy = y.coerceIn(-inner, inner)
            val cz = z.coerceIn(-inner, inner)
            val dx = x - cx
            val dy = y - cy
            val dz = z - cz
            val len = sqrt(dx * dx + dy * dy + dz * dz)
            if (len < 1e-5f) return Vec3(x, y, z)
            val k = bevel / len
            return Vec3(cx + dx * k, cy + dy * k, cz + dz * k)
        }

        fun addFace(uAxis: Vec3, vAxis: Vec3, nAxis: Vec3) {
            val base = vertices.size
            for (i in 0..steps) {
                val u = (i.toFloat() / steps) * 2f - 1f
                for (j in 0..steps) {
                    val v = (j.toFloat() / steps) * 2f - 1f
                    val px = (nAxis.x + uAxis.x * u + vAxis.x * v) * half
                    val py = (nAxis.y + uAxis.y * u + vAxis.y * v) * half
                    val pz = (nAxis.z + uAxis.z * u + vAxis.z * v) * half
                    vertices.add(projectChamfer(px, py, pz))
                }
            }
            val stride = steps + 1
            for (i in 0 until steps) {
                for (j in 0 until steps) {
                    val a = base + i * stride + j
                    val b = base + (i + 1) * stride + j
                    val c = base + (i + 1) * stride + (j + 1)
                    val d = base + i * stride + (j + 1)
                    triangles.add(MeshTriangle(a, b, c))
                    triangles.add(MeshTriangle(a, c, d))
                }
            }
        }

        addFace(Vec3(1f, 0f, 0f), Vec3(0f, 1f, 0f), Vec3(0f, 0f, 1f))
        addFace(Vec3(-1f, 0f, 0f), Vec3(0f, 1f, 0f), Vec3(0f, 0f, -1f))
        addFace(Vec3(0f, 0f, -1f), Vec3(0f, 1f, 0f), Vec3(1f, 0f, 0f))
        addFace(Vec3(0f, 0f, 1f), Vec3(0f, 1f, 0f), Vec3(-1f, 0f, 0f))
        addFace(Vec3(1f, 0f, 0f), Vec3(0f, 0f, -1f), Vec3(0f, 1f, 0f))
        addFace(Vec3(1f, 0f, 0f), Vec3(0f, 0f, 1f), Vec3(0f, -1f, 0f))

        return Mesh3D(vertices, triangles)
    }

    private fun buildPlanetarySphere(): Mesh3D {
        val latSegs = 18
        val lonSegs = 28
        val radius = 0.92f
        val vertices = ArrayList<Vec3>()
        val triangles = ArrayList<MeshTriangle>()

        for (i in 0..latSegs) {
            val theta = (i.toDouble() / latSegs) * PI
            val st = sin(theta).toFloat()
            val ct = cos(theta).toFloat()
            for (j in 0 until lonSegs) {
                val phi = (j.toDouble() / lonSegs) * PI * 2.0
                vertices.add(
                    Vec3(
                        radius * st * cos(phi).toFloat(),
                        radius * ct,
                        radius * st * sin(phi).toFloat()
                    )
                )
            }
        }

        for (i in 0 until latSegs) {
            for (j in 0 until lonSegs) {
                val nextJ = (j + 1) % lonSegs
                val a = i * lonSegs + j
                val b = (i + 1) * lonSegs + j
                val c = (i + 1) * lonSegs + nextJ
                val d = i * lonSegs + nextJ
                if (i > 0) triangles.add(MeshTriangle(a, b, c))
                if (i < latSegs - 1) triangles.add(MeshTriangle(a, c, d))
            }
        }

        val ringSegs = 36
        val innerR = 1.24f
        val outerR = 1.68f
        val tilt = 0.36
        val ct = cos(tilt).toFloat()
        val st = sin(tilt).toFloat()
        val ringBase = vertices.size

        for (i in 0 until ringSegs) {
            val ang = (i.toDouble() / ringSegs) * PI * 2.0
            val ca = cos(ang).toFloat()
            val sa = sin(ang).toFloat()
            val x1 = innerR * ca
            val z1 = innerR * sa
            val x2 = outerR * ca
            val z2 = outerR * sa
            vertices.add(Vec3(x1, -z1 * st, z1 * ct))
            vertices.add(Vec3(x2, -z2 * st, z2 * ct))
        }

        for (i in 0 until ringSegs) {
            val nextI = (i + 1) % ringSegs
            val a = ringBase + i * 2
            val b = ringBase + i * 2 + 1
            val c = ringBase + nextI * 2 + 1
            val d = ringBase + nextI * 2
            triangles.add(MeshTriangle(a, b, c, twoSided = true, accent = true))
            triangles.add(MeshTriangle(a, c, d, twoSided = true, accent = true))
        }

        return Mesh3D(vertices, triangles)
    }
}
