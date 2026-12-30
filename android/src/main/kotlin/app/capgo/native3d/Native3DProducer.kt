package app.capgo.native3d

import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Shader
import android.os.Build
import android.os.SystemClock
import android.view.Surface
import app.capgo.nativesurface.core.NativeSurfaceConfig
import app.capgo.nativesurface.core.NativeSurfaceManager
import app.capgo.nativesurface.core.NativeSurfaceProducer
import app.capgo.nativesurface.core.SurfaceInputEvent
import app.capgo.nativesurface.core.SurfaceWire
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * Android hardware-Surface 3D PBR producer (`native-3d`).
 * Renders depth-sorted 3D meshes with PBR/Blinn-Phong shading, studio reflections,
 * interactive orbit drag & pinch-to-zoom, and stacked RGB+Alpha transparency
 * directly onto the MediaCodec hardware input Surface.
 */
class Native3DProducer : NativeSurfaceProducer {
    override val producerType: String = "native-3d"

    private data class ProjectedTri(
        val ax: Float,
        val ay: Float,
        val bx: Float,
        val by: Float,
        val cx: Float,
        val cy: Float,
        val depthZ: Float,
        val color: Int
    )

    private val running = AtomicBoolean(false)
    private val stateLock = Any()
    private var renderThread: Thread? = null

    private var activeMesh: Mesh3D = Native3DMeshBuilder.buildBuiltIn("metallic-torus")
    private var yaw = 0.45f
    private var pitch = 0.28f
    private var distance = 3.8f
    private var autoRotate = true
    private var metalness = 0.85f
    private var roughness = 0.18f
    private var baseColorRgb = floatArrayOf(0.22f, 0.74f, 0.97f)

    private var isDragging = false
    private var lastPointerX = 0.5f
    private var lastPointerY = 0.5f
    private var isPinching = false
    private var pinchBaseDistance = 3.8f

    override fun start(config: NativeSurfaceConfig, inputSurface: Surface, onFrameSubmitted: () -> Unit) {
        stop()
        applyInitialOptions(config.options)
        running.set(true)
        val frameIntervalNs = 1_000_000_000L / config.fps.coerceIn(1, 120)

        renderThread = Thread({
            val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.FILL
            }
            val seamPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE
                strokeWidth = 0.8f
                strokeJoin = Paint.Join.ROUND
            }
            val alphaFillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.FILL
                color = Color.WHITE
            }
            val alphaStrokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE
                strokeWidth = 1.0f
                strokeJoin = Paint.Join.ROUND
                color = Color.WHITE
            }
            val gridPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.argb(38, 148, 163, 184)
                strokeWidth = 1.5f
            }
            val bgPaint = Paint()
            val triPath = Path()

            var lastFrameMs = SystemClock.elapsedRealtime()
            var deadline = System.nanoTime()

            while (running.get() && inputSurface.isValid) {
                val remaining = deadline - System.nanoTime()
                if (remaining > 0) {
                    try {
                        Thread.sleep(remaining / 1_000_000L, (remaining % 1_000_000L).toInt())
                    } catch (_: InterruptedException) {
                        break
                    }
                }
                if (!running.get()) break
                val frameStart = System.nanoTime()
                deadline += frameIntervalNs
                if (deadline <= frameStart) deadline = frameStart + frameIntervalNs

                val nowMs = SystemClock.elapsedRealtime()
                val dt = ((nowMs - lastFrameMs) / 1000f).coerceIn(0.001f, 0.05f)
                lastFrameMs = nowMs

                val canvas = try {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                        inputSurface.lockHardwareCanvas()
                    } else {
                        inputSurface.lockCanvas(null)
                    }
                } catch (_: Throwable) {
                    break
                }

                try {
                    drawSceneFrame(
                        canvas = canvas,
                        config = config,
                        dt = dt,
                        bgPaint = bgPaint,
                        gridPaint = gridPaint,
                        fillPaint = fillPaint,
                        seamPaint = seamPaint,
                        alphaFillPaint = alphaFillPaint,
                        alphaStrokePaint = alphaStrokePaint,
                        triPath = triPath
                    )
                } finally {
                    try {
                        inputSurface.unlockCanvasAndPost(canvas)
                        onFrameSubmitted()
                    } catch (_: Throwable) {
                    }
                }
            }
        }, "CapgoNative3D-Renderer").apply {
            isDaemon = true
            start()
        }
    }

    override fun stop() {
        running.set(false)
        try {
            renderThread?.interrupt()
            renderThread?.join(400)
        } catch (_: Throwable) {
        }
        renderThread = null
    }

    override fun handleInput(event: SurfaceInputEvent) {
        synchronized(stateLock) {
            when (event.type) {
                SurfaceWire.INPUT_POINTER_DOWN -> {
                    isDragging = true
                    isPinching = false
                    lastPointerX = event.x
                    lastPointerY = event.y
                }
                SurfaceWire.INPUT_POINTER_MOVE -> {
                    if (isDragging) {
                        val dx = event.x - lastPointerX
                        val dy = event.y - lastPointerY
                        lastPointerX = event.x
                        lastPointerY = event.y
                        yaw += dx * PI.toFloat() * 2.2f
                        pitch = (pitch + dy * PI.toFloat() * 1.4f).coerceIn(-1.35f, 1.35f)
                    }
                }
                SurfaceWire.INPUT_POINTER_UP, SurfaceWire.INPUT_POINTER_CANCEL -> {
                    isDragging = false
                    isPinching = false
                }
                SurfaceWire.INPUT_PINCH -> {
                    if (!isPinching) {
                        isPinching = true
                        pinchBaseDistance = distance
                    }
                    val scale = event.param1.coerceAtLeast(0.25f)
                    distance = (pinchBaseDistance / scale).coerceIn(1.6f, 9.0f)
                }
            }
        }
    }

    override fun handleCommand(command: String, payload: Map<String, String>): Map<String, Any>? {
        return when (command) {
            "loadModel" -> {
                val url = payload["url"]
                val builtIn = payload["builtIn"]
                val autoRotateStr = payload["autoRotate"]
                val nextMesh: Mesh3D? = when {
                    !url.isNullOrBlank() -> {
                        Native3DMeshBuilder.loadObjFromUrl(url, NativeSurfaceManager.getApplicationContext())
                            ?: builtIn?.let { Native3DMeshBuilder.buildBuiltIn(it) }
                    }
                    !builtIn.isNullOrBlank() -> Native3DMeshBuilder.buildBuiltIn(builtIn)
                    else -> null
                }
                synchronized(stateLock) {
                    if (autoRotateStr != null) {
                        autoRotate = autoRotateStr != "false" && autoRotateStr != "0"
                    }
                    if (nextMesh != null) {
                        activeMesh = nextMesh
                    }
                }
                mapOf("ok" to true)
            }
            "setCamera" -> {
                synchronized(stateLock) {
                    payload["yaw"]?.toFloatOrNull()?.let { yaw = it }
                    payload["pitch"]?.toFloatOrNull()?.let { pitch = it.coerceIn(-1.35f, 1.35f) }
                    payload["distance"]?.toFloatOrNull()?.let { distance = it.coerceIn(1.6f, 9.0f) }
                }
                mapOf("ok" to true)
            }
            "setMaterial" -> {
                synchronized(stateLock) {
                    payload["metalness"]?.toFloatOrNull()?.let { metalness = it.coerceIn(0f, 1f) }
                    payload["roughness"]?.toFloatOrNull()?.let { roughness = it.coerceIn(0.04f, 1f) }
                    payload["colorHex"]?.takeIf { it.isNotBlank() }?.let {
                        baseColorRgb = Native3D.parseHexRgb(it)
                    }
                }
                mapOf("ok" to true)
            }
            else -> null
        }
    }

    private fun applyInitialOptions(options: Map<String, String>) {
        val initialUrl = options["url"]
        val initialBuiltIn = options["builtIn"] ?: "metallic-torus"
        val loaded = if (!initialUrl.isNullOrBlank()) {
            Native3DMeshBuilder.loadObjFromUrl(initialUrl, NativeSurfaceManager.getApplicationContext())
                ?: Native3DMeshBuilder.buildBuiltIn(initialBuiltIn)
        } else {
            Native3DMeshBuilder.buildBuiltIn(initialBuiltIn)
        }
        synchronized(stateLock) {
            activeMesh = loaded
            options["autoRotate"]?.let { autoRotate = it != "false" && it != "0" }
            options["yaw"]?.toFloatOrNull()?.let { yaw = it }
            options["pitch"]?.toFloatOrNull()?.let { pitch = it.coerceIn(-1.35f, 1.35f) }
            options["distance"]?.toFloatOrNull()?.let { distance = it.coerceIn(1.6f, 9.0f) }
            options["metalness"]?.toFloatOrNull()?.let { metalness = it.coerceIn(0f, 1f) }
            options["roughness"]?.toFloatOrNull()?.let { roughness = it.coerceIn(0.04f, 1f) }
            options["colorHex"]?.takeIf { it.isNotBlank() }?.let {
                baseColorRgb = Native3D.parseHexRgb(it)
            }
        }
    }

    private fun drawSceneFrame(
        canvas: Canvas,
        config: NativeSurfaceConfig,
        dt: Float,
        bgPaint: Paint,
        gridPaint: Paint,
        fillPaint: Paint,
        seamPaint: Paint,
        alphaFillPaint: Paint,
        alphaStrokePaint: Paint,
        triPath: Path
    ) {
        val mesh: Mesh3D
        val curYaw: Float
        val curPitch: Float
        val curDist: Float
        val curMetal: Float
        val curRough: Float
        val curRgb: FloatArray

        synchronized(stateLock) {
            if (autoRotate && !isDragging) {
                yaw += dt * 0.72f
            }
            mesh = activeMesh
            curYaw = yaw
            curPitch = pitch
            curDist = distance
            curMetal = metalness
            curRough = roughness
            curRgb = baseColorRgb.copyOf()
        }

        val w = config.alignedWidth.toFloat()
        val h = config.alignedHeight.toFloat()

        if (!config.stackedAlpha) {
            bgPaint.shader = LinearGradient(
                0f, 0f, 0f, h,
                Color.rgb(10, 16, 32),
                Color.rgb(17, 26, 46),
                Shader.TileMode.CLAMP
            )
            canvas.drawRect(0f, 0f, w, h, bgPaint)
            val step = max(24f, min(w, h) / 10f)
            var gx = step
            while (gx < w) {
                canvas.drawLine(gx, 0f, gx, h, gridPaint)
                gx += step
            }
            var gy = step
            while (gy < h) {
                canvas.drawLine(0f, gy, w, gy, gridPaint)
                gy += step
            }
        } else {
            canvas.drawColor(Color.BLACK)
        }

        val projected = projectAndShadeMesh(
            mesh = mesh,
            width = w,
            height = h,
            yaw = curYaw,
            pitch = curPitch,
            distance = curDist,
            metalness = curMetal,
            roughness = curRough,
            baseRgb = curRgb
        )

        // Top half: straight PBR-shaded RGB triangles
        for (tri in projected) {
            triPath.reset()
            triPath.moveTo(tri.ax, tri.ay)
            triPath.lineTo(tri.bx, tri.by)
            triPath.lineTo(tri.cx, tri.cy)
            triPath.close()
            fillPaint.color = tri.color
            seamPaint.color = tri.color
            canvas.drawPath(triPath, fillPaint)
            canvas.drawPath(triPath, seamPaint)
        }

        // Bottom half (y: h..2h): crisp grayscale alpha silhouette mask
        if (config.stackedAlpha) {
            canvas.save()
            canvas.translate(0f, h)
            for (tri in projected) {
                triPath.reset()
                triPath.moveTo(tri.ax, tri.ay)
                triPath.lineTo(tri.bx, tri.by)
                triPath.lineTo(tri.cx, tri.cy)
                triPath.close()
                canvas.drawPath(triPath, alphaFillPaint)
                canvas.drawPath(triPath, alphaStrokePaint)
            }
            canvas.restore()
        }
    }

    private fun projectAndShadeMesh(
        mesh: Mesh3D,
        width: Float,
        height: Float,
        yaw: Float,
        pitch: Float,
        distance: Float,
        metalness: Float,
        roughness: Float,
        baseRgb: FloatArray
    ): List<ProjectedTri> {
        val cy = cos(yaw)
        val sy = sin(yaw)
        val cp = cos(pitch)
        val sp = sin(pitch)
        val fov = min(width, height) * 1.08f
        val halfW = width * 0.5f
        val halfH = height * 0.5f

        val count = mesh.vertices.size
        val tx = FloatArray(count)
        val ty = FloatArray(count)
        val tz = FloatArray(count)
        val px = FloatArray(count)
        val py = FloatArray(count)

        for (i in 0 until count) {
            val v = mesh.vertices[i]
            val rx = v.x * cy + v.z * sy
            val rz1 = -v.x * sy + v.z * cy
            val ry = v.y * cp - rz1 * sp
            val rz = v.y * sp + rz1 * cp
            tx[i] = rx
            ty[i] = ry
            tz[i] = rz
            val depth = max(0.2f, distance - rz)
            val inv = fov / depth
            px[i] = halfW + rx * inv
            py[i] = halfH - ry * inv
        }

        val safeRough = roughness.coerceIn(0.05f, 1.0f)
        val shininess = 6f + (1f - safeRough) * (1f - safeRough) * 90f

        // Normalized studio 3-point lighting vectors
        val keyX = 0.491f
        val keyY = 0.643f
        val keyZ = 0.581f
        val halfKeyX = 0.289f
        val halfKeyY = 0.379f
        val halfKeyZ = 0.879f
        val fillX = -0.382f
        val fillY = -0.655f
        val fillZ = 0.655f
        val rimX = -0.824f
        val rimY = 0.275f
        val rimZ = -0.495f

        val out = ArrayList<ProjectedTri>(mesh.triangles.size)
        for (tri in mesh.triangles) {
            val a = tri.a
            val b = tri.b
            val c = tri.c
            val ux = tx[b] - tx[a]
            val uy = ty[b] - ty[a]
            val uz = tz[b] - tz[a]
            val vx = tx[c] - tx[a]
            val vy = ty[c] - ty[a]
            val vz = tz[c] - tz[a]
            var nx = uy * vz - uz * vy
            var ny = uz * vx - ux * vz
            var nz = ux * vy - uy * vx
            val nLen = sqrt(nx * nx + ny * ny + nz * nz)
            if (nLen < 1e-6f) continue
            nx /= nLen
            ny /= nLen
            nz /= nLen

            if (tri.twoSided && nz < 0f) {
                nx = -nx
                ny = -ny
                nz = -nz
            } else if (!tri.twoSided && nz <= -0.02f) {
                continue
            }

            val ndotl1 = max(0f, nx * keyX + ny * keyY + nz * keyZ)
            val ndotl2 = max(0f, nx * fillX + ny * fillY + nz * fillZ)
            val ndotl3 = max(0f, nx * rimX + ny * rimY + nz * rimZ)
            val ndoth = max(0f, nx * halfKeyX + ny * halfKeyY + nz * halfKeyZ)
            val spec = ndoth.pow(shininess) * (0.35f + (1f - safeRough) * 1.15f)
            val fresnel = (1f - max(0f, nz)).pow(3f) * (0.25f + metalness * 0.65f)

            val reflY = 2f * nz * ny
            val envBand = (0.5f + 0.5f * sin(reflY * 3.8f + nx * 2.2f)).coerceIn(0f, 1f)
            val envBoost = metalness * (0.35f + envBand * 0.65f) * (1f - safeRough * 0.65f)

            val accent = if (tri.accent) 1.15f else 1.0f
            val ar = min(1f, baseRgb[0] * accent)
            val ag = min(1f, baseRgb[1] * accent)
            val ab = min(1f, baseRgb[2] * accent)

            val diff = (1f - metalness * 0.68f) * (0.22f + ndotl1 * 0.85f + ndotl2 * 0.30f)
            val specR = (1f - metalness) + metalness * ar
            val specG = (1f - metalness) + metalness * ag
            val specB = (1f - metalness) + metalness * ab

            val r = (ar * (diff + envBoost * 0.72f) + specR * spec + 0.35f * ndotl3 + 0.55f * fresnel).coerceIn(0f, 1f)
            val g = (ag * (diff + envBoost * 0.78f) + specG * spec + 0.65f * ndotl3 + 0.75f * fresnel).coerceIn(0f, 1f)
            val bl = (ab * (diff + envBoost * 0.88f) + specB * spec + 0.95f * ndotl3 + 0.95f * fresnel).coerceIn(0f, 1f)

            out.add(
                ProjectedTri(
                    ax = px[a],
                    ay = py[a],
                    bx = px[b],
                    by = py[b],
                    cx = px[c],
                    cy = py[c],
                    depthZ = (tz[a] + tz[b] + tz[c]) / 3f,
                    color = Color.rgb((r * 255f).toInt(), (g * 255f).toInt(), (bl * 255f).toInt())
                )
            )
        }

        out.sortBy { it.depthZ }
        return out
    }
}
