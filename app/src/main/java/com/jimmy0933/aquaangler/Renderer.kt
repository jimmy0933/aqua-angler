package com.jimmy0933.aquaangler

import android.content.res.AssetManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.opengl.GLES30.*
import android.opengl.GLSurfaceView
import android.opengl.GLUtils
import android.util.Log
import org.json.JSONObject
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.concurrent.ConcurrentLinkedQueue
import java.util.concurrent.Executors
import javax.microedition.khronos.egl.EGLConfig
import javax.microedition.khronos.opengles.GL10
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.sin

/** OpenGL ES 3 繪圖。所有貼圖在背景解碼，用不到的會自動釋放 */
class Renderer(private val assets: AssetManager, private val cat: Catalog, private val density: Float) : GLSurfaceView.Renderer {
    // ---- 與 UI 執行緒交換的畫面資料 ----
    private val lock = Object(); private var pending = Frame(); private var front = Frame(); private var back = Frame(); private var fresh = false
    fun submit(e: Engine) { back.fill(e); synchronized(lock) { val t = pending; pending = back; back = t; fresh = true } }

    /** 跑不動的手機：平均低於 32 fps 就調低繪圖解析度，最多兩次 */
    var slow: (Float) -> Unit = {}
    private var lastNs = 0L; private var avg = .016f; private var cnt = 0; private var level = 0
    private fun pace() {
        val n = System.nanoTime(); val dt = (n - lastNs) / 1e9f; lastNs = n; if (dt > .5f) { cnt = 0; return }
        avg += (dt - avg) * .03f; if (++cnt > 150 && avg > 1 / 32f && level < 2) { level++; cnt = 0; avg = .02f; slow(if (level == 1) .72f else .55f) }
    }

    private class Plant(o: JSONObject) { val n: String = o.getString("n"); val x = o.getDouble("x").toFloat(); val dy = o.getDouble("dy").toFloat(); val w = o.getDouble("w").toFloat(); val h = o.getDouble("h").toFloat(); val amp = o.getDouble("amp").toFloat(); val front = o.getInt("f") == 1; val ph = o.getDouble("ph").toFloat() }
    private class Deco(val id: String, val x: Float, val dy: Float, val w: Float, val h: Float)
    private val plants: Map<String, List<Plant>>; private val decos: List<Deco>

    init {
        val o = JSONObject(text("scene.json")); val p = o.getJSONObject("plants")
        plants = p.keys().asSequence().associateWith { k -> p.getJSONArray(k).let { a -> List(a.length()) { Plant(a.getJSONObject(it)) } } }
        decos = o.getJSONArray("decor").let { a -> (0 until a.length()).map { a.getJSONObject(it) }.filter { it.has("w") }.map { Deco(it.getString("id"), it.getDouble("x").toFloat(), it.getDouble("dy").toFloat(), it.getDouble("w").toFloat(), it.getDouble("h").toFloat()) } }
    }
    private fun text(f: String) = assets.open(f).bufferedReader().use { it.readText() }

    // ---- shader ----
    private inner class Prog(v: String, f: String) {
        val id = glCreateProgram(); private val loc = HashMap<String, Int>()
        init {
            for ((t, n) in listOf(GL_VERTEX_SHADER to v, GL_FRAGMENT_SHADER to f)) {
                val s = glCreateShader(t); glShaderSource(s, text("shaders/$n")); glCompileShader(s); val r = IntArray(1); glGetShaderiv(s, GL_COMPILE_STATUS, r, 0)
                if (r[0] == 0) throw RuntimeException("$n: " + glGetShaderInfoLog(s)); glAttachShader(id, s)
            }
            glBindAttribLocation(id, 0, if (v == "dot.vert") "aA" else "aP"); glBindAttribLocation(id, 1, "aB"); glBindAttribLocation(id, 2, "aC"); glLinkProgram(id)
            val r = IntArray(1); glGetProgramiv(id, GL_LINK_STATUS, r, 0); if (r[0] == 0) throw RuntimeException("$v+$f: " + glGetProgramInfoLog(id))
        }
        fun u(n: String) = loc.getOrPut(n) { glGetUniformLocation(id, n) }
        fun f(n: String, a: Float) = glUniform1f(u(n), a)
        fun f(n: String, a: Float, b: Float) = glUniform2f(u(n), a, b)
        fun f(n: String, a: Float, b: Float, c: Float) = glUniform3f(u(n), a, b, c)
        fun f(n: String, a: Float, b: Float, c: Float, d: Float) = glUniform4f(u(n), a, b, c, d)
        fun v3(n: String, a: FloatArray) = glUniform3fv(u(n), a.size / 3, a, 0)
        fun v4(n: String, a: FloatArray) = glUniform4fv(u(n), 1, a, 0)
        fun i(n: String, a: Int) = glUniform1i(u(n), a)
        fun use(): Prog { glUseProgram(id); f("uRes", fr.W, fr.H); f("uT", fr.T % 3600); i("uTex", 0); i("uNrm", 1); i("uCau", 2); i("uRidge", 3); i("uSky2", 4); return this }
    }
    private lateinit var pFish: Prog; private lateinit var pSpr: Prog; private lateinit var pTank: Prog; private lateinit var pSea: Prog; private lateinit var pOver: Prog; private lateinit var pCau: Prog; private lateinit var pDot: Prog; private lateinit var pCloud: Prog

    // ---- 貼圖 ----
    private class Tex(val path: String) { var id = 0; var bytes = 0; var used = 0L; var mirror = false; var asked = false }
    private val tex = HashMap<String, Tex>(); private val io = Executors.newFixedThreadPool(2); private val ready = ConcurrentLinkedQueue<Triple<Int, Tex, Bitmap?>>()
    @Volatile private var gen = 0; private var tick = 0L; private var total = 0

    private fun get(path: String, sample: Int = 1, mirror: Boolean = false): Tex {
        val t = tex.getOrPut(path) { Tex(path) }; t.used = tick; t.mirror = mirror
        if (!t.asked) {
            t.asked = true; val g = gen
            io.execute {
                val b = try { assets.open(path).use { BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = sample }) } } catch (e: Throwable) { Log.w("aqua", "$path $e"); null }
                ready.add(Triple(g, t, b))
            }
        }
        return t
    }
    private fun upload(max: Int) {
        var n = 0
        while (n < max) {
            val (g, t, b) = ready.poll() ?: break; if (b == null) continue; if (g != gen || tex[t.path] !== t) { b.recycle(); continue }
            val id = IntArray(1); glGenTextures(1, id, 0); glActiveTexture(GL_TEXTURE0); glBindTexture(GL_TEXTURE_2D, id[0]); GLUtils.texImage2D(GL_TEXTURE_2D, 0, b, 0); glGenerateMipmap(GL_TEXTURE_2D)
            glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR_MIPMAP_LINEAR); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR)
            glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, if (t.mirror) GL_MIRRORED_REPEAT else GL_CLAMP_TO_EDGE); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE)
            t.id = id[0]; t.bytes = b.width * b.height * 16 / 3; total += t.bytes; b.recycle(); n++
        }
        if (total > 170_000_000) tex.values.filter { it.id != 0 && tick - it.used > 90 }.sortedBy { it.used }.forEach { if (total > 120_000_000) { glDeleteTextures(1, intArrayOf(it.id), 0); total -= it.bytes; tex.remove(it.path) } }
    }
    private fun bind(unit: Int, id: Int) { glActiveTexture(GL_TEXTURE0 + unit); glBindTexture(GL_TEXTURE_2D, id) }

    // ---- 網格 ----
    private var vboSpr = 0; private var vboDot = 0; private var vboQuad = 0; private val nSpr = 2 * 16 * 6
    private fun grid(nx: Int, ny: Int): FloatArray { val v = FloatArray(nx * ny * 12); var q = 0; for (i in 0 until nx) for (j in 0 until ny) { val a = i / nx.toFloat(); val b = (i + 1f) / nx; val c = j / ny.toFloat(); val d = (j + 1f) / ny; for (f in floatArrayOf(a, c, b, c, b, d, a, c, b, d, a, d)) v[q++] = f }; return v }
    private fun buf(a: FloatArray, n: Int = a.size) = ByteBuffer.allocateDirect(n * 4).order(ByteOrder.nativeOrder()).asFloatBuffer().apply { put(a, 0, n); position(0) }
    private fun vbo(a: FloatArray): Int { val i = IntArray(1); glGenBuffers(1, i, 0); glBindBuffer(GL_ARRAY_BUFFER, i[0]); glBufferData(GL_ARRAY_BUFFER, a.size * 4, buf(a), GL_STATIC_DRAW); return i[0] }
    private fun useGrid(b: Int) { glBindBuffer(GL_ARRAY_BUFFER, b); glEnableVertexAttribArray(0); glDisableVertexAttribArray(1); glDisableVertexAttribArray(2); glVertexAttribPointer(0, 2, GL_FLOAT, false, 0, 0) }

    private var vw = 1; private var vh = 1; private var fbo = 0; private var cau = 0; private var sky = 0; private var fboSky = 0; private var skyAt = -1f; private var skyWx = Wx.CLEAR; private var fr = front

    override fun onSurfaceCreated(gl: GL10?, c: EGLConfig?) {
        gen++; tex.clear(); total = 0; ready.clear()
        pFish = Prog("fish.vert", "fish.frag"); pSpr = Prog("sprite.vert", "sprite.frag"); pTank = Prog("quad.vert", "tank.frag"); pSea = Prog("quad.vert", "sea.frag"); pOver = Prog("quad.vert", "over.frag"); pCau = Prog("quad.vert", "caustic.frag"); pDot = Prog("dot.vert", "dot.frag"); pCloud = Prog("quad.vert", "cloud.frag")
        meshes.clear(); ixBig = elements(cells(56, 32)); ixSmall = elements(cells(28, 16)); glBindBuffer(GL_ELEMENT_ARRAY_BUFFER, 0); vboSpr = vbo(grid(2, 16)); vboQuad = vbo(floatArrayOf(0f, 0f, 1f, 0f, 0f, 1f, 1f, 1f)); val i = IntArray(1); glGenBuffers(1, i, 0); vboDot = i[0]
        target(256, 256, GL_REPEAT).let { cau = it[0]; fbo = it[1] }; target(512, 256, GL_CLAMP_TO_EDGE).let { sky = it[0]; fboSky = it[1] }; skyAt = -1f
        glDisable(GL_DEPTH_TEST); glDepthFunc(GL_LEQUAL); glEnable(GL_BLEND); glBlendFunc(GL_ONE, GL_ONE_MINUS_SRC_ALPHA)
    }
    private fun target(w: Int, h: Int, wrap: Int): IntArray {
        val t = IntArray(1); val f = IntArray(1); glGenTextures(1, t, 0); glActiveTexture(GL_TEXTURE0); glBindTexture(GL_TEXTURE_2D, t[0]); glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA8, w, h, 0, GL_RGBA, GL_UNSIGNED_BYTE, null)
        for (p in intArrayOf(GL_TEXTURE_MIN_FILTER, GL_TEXTURE_MAG_FILTER)) glTexParameteri(GL_TEXTURE_2D, p, GL_LINEAR); for (p in intArrayOf(GL_TEXTURE_WRAP_S, GL_TEXTURE_WRAP_T)) glTexParameteri(GL_TEXTURE_2D, p, wrap)
        glGenFramebuffers(1, f, 0); glBindFramebuffer(GL_FRAMEBUFFER, f[0]); glFramebufferTexture2D(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_TEXTURE_2D, t[0], 0); glBindFramebuffer(GL_FRAMEBUFFER, 0); return intArrayOf(t[0], f[0])
    }
    override fun onSurfaceChanged(gl: GL10?, w: Int, h: Int) { vw = w; vh = h }

    // ---- 環境光 ----
    private class Light(val sun: FloatArray, val ambT: FloatArray, val ambB: FloatArray, val fog: FloatArray, val ca: Float)
    private val tankL = Light(floatArrayOf(.66f, .64f, .54f), floatArrayOf(.68f, .76f, .74f), floatArrayOf(.38f, .46f, .5f), rgb("#3a8f96"), 1f)
    private val nurseL = Light(floatArrayOf(.6f, .54f, .5f), floatArrayOf(.8f, .76f, .8f), floatArrayOf(.56f, .5f, .62f), rgb("#c9b0d8"), .7f)
    private class Sky(val sky: FloatArray, val sun: FloatArray, val sunY: Float, val moon: Float, val glow: FloatArray, val cloud: FloatArray, val shade: FloatArray, val w: FloatArray, val isle: FloatArray, val amb: FloatArray, val ray: Float, val l: Light)
    private fun rgb(vararg s: String) = FloatArray(s.size * 3) { i -> val c = hex(s[i / 3]); (c shr (16 - i % 3 * 8) and 255) / 255f }
    private val skies = mapOf(
        Tod.DAWN to Sky(rgb("#7f9be0", "#f4b8b0", "#ffe9bf"), rgb("#fff0cf"), .72f, 0f, rgb("#ffd6aa"), rgb("#ffe9e0"), rgb("#b59ac0"), rgb("#6fc7cf", "#2f8fb0", "#1b5a8c", "#0d2f5c"), rgb("#7d86a8"), floatArrayOf(.72f, .74f, .84f), .16f, Light(floatArrayOf(.6f, .5f, .42f), floatArrayOf(.62f, .68f, .76f), floatArrayOf(.3f, .38f, .52f), rgb("#1f6a98"), .8f)),
        Tod.DAY to Sky(rgb("#3f97e4", "#8fd0f4", "#e2f6f6"), rgb("#fffbe0"), .5f, 0f, rgb("#fffad2"), rgb("#ffffff"), rgb("#a9c4dc"), rgb("#4fd0d4", "#1f9cc4", "#1464a0", "#0a3468"), rgb("#5f9a8c"), floatArrayOf(.82f, .92f, .98f), .22f, Light(floatArrayOf(.62f, .62f, .54f), floatArrayOf(.62f, .76f, .84f), floatArrayOf(.28f, .42f, .56f), rgb("#1870a8"), 1f)),
        Tod.DUSK to Sky(rgb("#46489a", "#e2758a", "#ffc27a"), rgb("#ffd98a"), .76f, 0f, rgb("#ffa05a"), rgb("#ffc2a8"), rgb("#9a5a8c"), rgb("#5a9fb8", "#2a6f9c", "#1c457c", "#0c2350"), rgb("#5c4f7c"), floatArrayOf(.7f, .62f, .76f), .14f, Light(floatArrayOf(.6f, .42f, .34f), floatArrayOf(.6f, .58f, .72f), floatArrayOf(.28f, .32f, .5f), rgb("#1f4f86"), .7f)),
        Tod.NIGHT to Sky(rgb("#0b1440", "#1d3272", "#41639c"), rgb("#fff8da"), .5f, 1f, rgb("#b4c8ff"), rgb("#6a7db4"), rgb("#25356a"), rgb("#2f6f9a", "#17477c", "#0d2a5c", "#071536"), rgb("#24356a"), floatArrayOf(.4f, .5f, .72f), .1f, Light(floatArrayOf(.34f, .42f, .58f), floatArrayOf(.46f, .58f, .8f), floatArrayOf(.24f, .32f, .54f), rgb("#0f3066"), .45f)),
    )

    override fun onDrawFrame(gl: GL10?) {
        synchronized(lock) { if (fresh) { val t = front; front = pending; pending = t; fresh = false } }
        fr = front; tick++; upload(3); glClearColor(.11f, .35f, .38f, 1f)
        if (fr.W <= 1) { glClear(GL_COLOR_BUFFER_BIT); return }
        glDisable(GL_BLEND); glBindFramebuffer(GL_FRAMEBUFFER, fbo); glViewport(0, 0, 256, 256); pCau.use(); pCau.f("uRes", 1f, 1f); useGrid(vboQuad); glDrawArrays(GL_TRIANGLE_STRIP, 0, 4)
        if (fr.sea && (skyAt < 0 || fr.wx != skyWx || fr.T < skyAt || fr.T - skyAt > .1f)) {
            skyAt = fr.T; skyWx = fr.wx; glBindFramebuffer(GL_FRAMEBUFFER, fboSky); glViewport(0, 0, 512, 256); pCloud.use(); pCloud.f("uRes", 1f, 1f); pCloud.f("uAsp", fr.W / fr.fs); pCloud.f("uCov", when (fr.wx) { Wx.CLEAR -> .35f; Wx.CLOUD -> .7f; else -> 1f }); glDrawArrays(GL_TRIANGLE_STRIP, 0, 4)
        }
        glBindFramebuffer(GL_FRAMEBUFFER, 0); glViewport(0, 0, vw, vh); glClear(GL_COLOR_BUFFER_BIT or GL_DEPTH_BUFFER_BIT); bind(2, cau)
        if (fr.sea) sea() else tank(); pace()
    }

    private val lowRes get() = fr.W * density < 800
    private fun fogged(c: FloatArray, a: Float) = floatArrayOf(c[0], c[1], c[2], a)

    private fun tank() {
        val L = if (fr.nursery) nurseL else tankL; val bg = get(if (fr.nursery) "scene/nurse.webp" else "scene/tank.webp", if (lowRes) 2 else 1, true); val par = sin(fr.T * .11f) * 3
        if (bg.id == 0) return
        glDisable(GL_BLEND); pTank.use(); bind(0, bg.id); pTank.f("uL", fr.floor, fr.u, par, if (fr.nursery) 1f else 0f); useGrid(vboQuad); glDrawArrays(GL_TRIANGLE_STRIP, 0, 4); glEnable(GL_BLEND)
        val set = plants.getValue(if (fr.nursery) "nurse" else "tank") + if (!fr.nursery && "plant" in fr.decor) plants.getValue("decor") else emptyList()
        plants(set, false, -par * 1.5f, L)
        if (!fr.nursery) for (d in decos) if (d.id in fr.decor) {
            val s = fr.k * 1.12f; val y = fr.floor + (fr.H - fr.floor) * d.dy + 8; val x = sx(d.x) - par * 1.5f
            one(floatArrayOf(x, y - 2, d.w * s * .5f, 8 * fr.k, 3f, .03f, .1f, .07f, .6f)); sprite("scene/d_${d.id}.webp", x - d.w * s / 2, y - d.h * s, d.w * s, d.h * s, fog = fogged(L.fog, .1f), ca = .5f)
        }
        val e = fr.eggs; for (i in 0 until e.n) { val q = i * 6; val c = e.d[q + 5].toRawBits(); val r = e.d[q + 2]; sprite("scene/egg${e.d[q + 3].toInt()}.webp", e.d[q] - r, e.d[q + 1] - r * 1.15f, r * 2, r * 2.25f, rot = e.d[q + 4], tint = floatArrayOf((c shr 16 and 255) / 255f, (c shr 8 and 255) / 255f, (c and 255) / 255f, 1f)) }
        dots(fr.under); for (i in 0 until fr.fish.n) fish(i, L); dots(fr.over)
        val h = fr.hearts; for (i in 0 until h.n) { val s = h.d[i * 3 + 2]; sprite("scene/heart.webp", h.d[i * 3] - s, h.d[i * 3 + 1] - s, s * 2, s * 2) }
        plants(set, true, -par * 4, L)
        pOver.use(); pOver.f("uA", 0f, if (fr.nursery) .13f else .24f, 0f, 0f); pOver.f("uCol", 1f, .98f, .86f); pOver.f("uLh", 0f, 0f, 0f, 0f); useGrid(vboQuad); glDrawArrays(GL_TRIANGLE_STRIP, 0, 4)
    }

    private fun sea() {
        val S = skies.getValue(fr.tod); val L = S.l; val hz = fr.fs * .76f; val reef = get("scene/reef.webp", if (lowRes) 2 else 1, true); val ridge = get("scene/ridge.webp", 1, true)
        if (reef.id == 0 || ridge.id == 0) return
        val sunX = fr.W * .6f; val sunY = hz * S.sunY; val rain = if (fr.wx == Wx.RAIN) 1f else 0f
        glDisable(GL_BLEND); pSea.use(); bind(4, sky); bind(3, ridge.id); bind(0, reef.id); pSea.f("uL", fr.floor, fr.u, fr.fs, hz); pSea.v3("uSky", S.sky); pSea.v3("uWa", S.w); pSea.v3("uSun", S.sun); pSea.v3("uGlow", S.glow); pSea.v3("uCloud", S.cloud); pSea.v3("uShade", S.shade); pSea.v3("uAmb", S.amb)
        pSea.f("uS", sunX, sunY, S.moon, when (fr.wx) { Wx.CLEAR -> .35f; Wx.CLOUD -> .7f; else -> 1f }); pSea.f("uRain", rain); pSea.f("uCa", L.ca); useGrid(vboQuad); glDrawArrays(GL_TRIANGLE_STRIP, 0, 4); glEnable(GL_BLEND)
        val far = fogged(S.sky.copyOfRange(6, 9), .28f); val ih = fr.fs * .36f; sprite("scene/isle.webp", 0f, hz - ih + 1, fr.W, ih, tint = floatArrayOf(S.isle[0] * 1.25f, S.isle[1] * 1.25f, S.isle[2] * 1.25f, .95f), fog = far)
        val lh = fr.fs * .46f; val lw = lh * .75f; val lx = fr.W * .9f; val night = fr.tod == Tod.NIGHT || fr.tod == Tod.DUSK; val b = if (fr.tod == Tod.NIGHT) .5f else .95f; sprite("scene/house.webp", lx - lw * .55f, hz - lh * .93f, lw, lh, tint = floatArrayOf(b, b, b * 1.1f, 1f), fog = fogged(far, .12f))
        plants(plants.getValue("sea"), false, 0f, L, S.amb)
        val j = fr.jelly; for (i in 0 until j.n) { val q = i * 6; val c = j.d[q + 5].toRawBits(); val w = j.d[q + 2]; val s = j.d[q + 3]; sprite("scene/jelly.webp", j.d[q] - w * s / 2, j.d[q + 1] - w * .5f, w * s, w * 1.9f * (2 - s), amp = -7 * fr.scale, ph = j.d[q + 4], tint = floatArrayOf((c shr 16 and 255) / 255f, (c shr 8 and 255) / 255f, (c and 255) / 255f, .85f)) }
        dots(fr.under); for (i in 0 until fr.fish.n) if (i != fr.hooked) fish(i, L); dots(fr.over); if (fr.hooked >= 0) fish(fr.hooked, L)
        val k = fr.k; sprite("scene/boat.webp", fr.boatX - 78 * k, fr.boatY - 14 * k - 112 * k, 170 * k, 150 * k, rot = fr.boatA, px = fr.boatX, py = fr.boatY - 14 * k, tint = floatArrayOf(min(1f, S.amb[0] * 1.15f), min(1f, S.amb[1] * 1.08f), min(1f, S.amb[2] * 1.02f), 1f))
        pOver.use(); pOver.f("uA", fr.fs, S.ray * (1 - rain * .6f), 1f, rain); pOver.v3("uCol", S.glow); pOver.v3("uW0", S.w.copyOfRange(0, 3)); pOver.v3("uW1", S.w.copyOfRange(3, 6)); pOver.f("uLh", lx, hz - lh * .93f + lh * .2f, if (night) 1f else 0f, 0f); useGrid(vboQuad); glDrawArrays(GL_TRIANGLE_STRIP, 0, 4)
        plants(plants.getValue("sea"), true, 0f, L, S.amb)
    }

    private fun sx(f: Float) = fr.W / 2 + (f - .5f) * 480 * fr.u
    private fun plants(l: List<Plant>, front: Boolean, dx: Float, L: Light, amb: FloatArray? = null) {
        // 寬螢幕時背景左右鏡射，水草也跟著種過去
        for (p in l) if (p.front == front) for (x in floatArrayOf(p.x, -p.x, 2 - p.x)) {
            val q = if (fr.sea) min(1f, (fr.floor - fr.fs) * .86f / (p.h * fr.u)) else 1f; val w = p.w * fr.u * q; val h = p.h * fr.u * q; val cx = sx(x) + dx; if (x != p.x && (cx + w / 2 < 0 || cx - w / 2 > fr.W || fr.u * 480 >= fr.W - 2)) continue
            val t = amb ?: floatArrayOf(1f, 1f, 1f); sprite("scene/${p.n}.webp", cx - w / 2, fr.floor + p.dy * fr.u - h, w, h, p.amp * fr.u * q, p.ph + x, tint = floatArrayOf(t[0], t[1], t[2], 1f), fog = fogged(L.fog, if (front) 0f else .14f), ca = .5f * L.ca)
        }
    }
    private val white = floatArrayOf(1f, 1f, 1f, 1f); private val clear = floatArrayOf(0f, 0f, 0f, 0f)
    private fun sprite(n: String, x: Float, y: Float, w: Float, h: Float, amp: Float = 0f, ph: Float = 0f, rot: Float = 0f, px: Float = x + w / 2, py: Float = y + h / 2, tint: FloatArray = white, fog: FloatArray = clear, ca: Float = 0f) {
        val t = get(n, if (lowRes) 2 else 1); if (t.id == 0) return
        pSpr.use(); bind(0, t.id); pSpr.f("uRect", x, y, w, h); pSpr.f("uSw", amp, ph, rot, fr.T); pSpr.f("uPiv", px, py); pSpr.v4("uTint", tint); pSpr.v4("uFog", fog); pSpr.f("uC", ca, fr.scale); useGrid(vboSpr); glDrawArrays(GL_TRIANGLES, 0, nSpr)
    }

    private fun sampleFor(src: Float, need: Float): Int { var s = 1; while (src / (s * 2) >= need) s *= 2; return s }
    private fun fish(i: Int, L: Light) {
        val d = fr.fish.d; val q = i * Frame.STRIDE; val sp = cat.all[d[q + 12].toInt()]; val px = sp.adult * fr.scale * 1.1f * density; val src = if (sp.turtle) 869f else 700f
        val a = get("fish/${sp.id}.webp", sampleFor(src, px)); val b = get("fish/${sp.id}_n.webp", sampleFor(src * .6f, px * .6f)); val ms = mesh(sp); if (a.id == 0 || b.id == 0) return
        val m = sp.sprite; val p = pFish.use(); bind(0, a.id); bind(1, b.id); glEnable(GL_DEPTH_TEST)
        p.v3("uSun", L.sun); p.v3("uAmbT", L.ambT); p.v3("uAmbB", L.ambB); p.f("uScl", fr.scale); p.f("uOpt", d[q + 10] * L.ca, d[q + 11], 1f, d[q + 9]); p.f("uPos", d[q], d[q + 1], d[q + 2], d[q + 4]); p.f("uYaw", d[q + 3])
        // 每條魚佔深度緩衝的一小段，後畫的在前面；上鉤那條最後畫
        val n = fr.fish.n + 1; val slot = if (i == fr.hooked) n - 1 else i; p.f("uD", 1f - (2 * slot + 1f) / n, .7f / n)
        val ph = d[q + 5]; val sw = d[q + 6]; val fog = d[q + 8]; val nr = if (cos(d[q + 3]) < 0) -1f else 1f // 哪一側朝向鏡頭
        p.f("uWave", ph, if (m.turtle) 0f else .13f * sw * m.amp, if (m.turtle) 0f else .55f + sw * .5f, d[q + 7])
        p.f("uFace", d[q + 13], d[q + 14], d[q + 15], d[q + 16]); p.f("uFace2", d[q + 17], d[q + 18], d[q + 19]); val pec = d[q + 20]; val hover = d[q + 21]; val duck = d[q + 22]
        fun part(name: String, r: Float, sy: Float = 1f, side: Float = 0f, splay: Float = 0f, dark: Float = 0f, dx: Float = 0f) {
            val k = m.parts.indexOfFirst { it.name == name }; if (k < 0) return; val t = m.parts[k]; val g = ms[k]
            val c = cos(r); val s = sin(r); p.v4("uRect", t.rect); p.v4("uUV", t.uv); p.f("uM", c, s, -s * sy, c * sy); p.f("uO", t.ox + dx, t.oy)
            val e0 = t.eyes.getOrNull(0); val e1 = t.eyes.getOrNull(1); if (e0 != null) p.v3("uEyeA", e0) else p.f("uEyeA", 0f, 0f, 0f); if (e1 != null) p.v3("uEyeB", e1) else p.f("uEyeB", 0f, 0f, 0f)
            if (t.mouth != null) p.v4("uMouth", t.mouth) else p.f("uMouth", 0f, 0f, 0f, 0f)
            if (dark > 0) p.f("uFog", L.fog[0] * .25f, L.fog[1] * .25f, L.fog[2] * .3f, dark) else p.f("uFog", L.fog[0], L.fog[1], L.fog[2], fog)
            glBindBuffer(GL_ARRAY_BUFFER, g.vbo); glEnableVertexAttribArray(0); glDisableVertexAttribArray(1); glDisableVertexAttribArray(2); glVertexAttribPointer(0, 3, GL_FLOAT, false, 0, 0)
            if (g.nFar > 0) { p.f("uFar", 1f); p.f("uZ", side * t.oz, side * splay, -nr); glBindBuffer(GL_ELEMENT_ARRAY_BUFFER, g.far); glDrawElements(GL_TRIANGLES, g.nFar, GL_UNSIGNED_SHORT, 0) }
            p.f("uFar", 0f); p.f("uZ", side * t.oz, side * splay, nr); glBindBuffer(GL_ELEMENT_ARRAY_BUFFER, if (t.nx == 56) ixBig else ixSmall); glDrawElements(GL_TRIANGLES, t.nx * t.ny * 6, GL_UNSIGNED_SHORT, 0)
        }
        // 順序與角度和 art/bake.js 的 poseParts 相同：先遠側，再身體，最後近側
        if (m.turtle) {
            val t = ph; val f = sin(t * 2); val f2 = sin(t * 2 + 1.7f); val g = if (m.sea) f else sin(t * 2 + .5f); val g2 = if (m.sea) f2 else sin(t * 2 + 2.4f); val fa = if (m.sea) 1.9f else 1.75f; val fb = if (m.sea) .42f else .36f
            val sf = m.part("front")?.splay ?: 0f; val sr = m.part("rear")?.splay ?: 0f
            part("front", -(fa + g * fb), side = -nr, splay = sf + g * .1f, dark = .25f); part("rear", -(2.45f + g2 * .28f), side = -nr, splay = sr + g2 * .06f, dark = .25f)
            part("tail", f * .05f); part("head", .08f - sin(t * 1.1f) * .05f + d[q + 16] * .2f * (1 - duck), dx = -.17f * duck); part("shell", 0f)
            part("front", -(fa + f * fb), side = nr, splay = sf + f * .1f); part("rear", -(2.45f + f2 * .28f), side = nr, splay = sr + f2 * .06f)
        } else {
            val f = sin(pec); val pr = .42f - f * (.1f + .22f * hover); val ps = .28f + .25f * hover + f * (.08f + .3f * hover) // 游快時胸鰭貼著身體，停著時張開撥水
            part("pec", pr, side = -nr, splay = ps, dark = .2f)
            part("body", 0f, if (m.flap) .84f + .16f * sin(ph * .6f) else 1f); part("pec", pr, side = nr, splay = ps)
        }
        glDisable(GL_DEPTH_TEST); glBindBuffer(GL_ELEMENT_ARRAY_BUFFER, 0)
    }

    // ---- 魚的立體網格 ----
    private class Mesh(val vbo: Int, val far: Int, val nFar: Int)
    private val meshes = HashMap<String, List<Mesh>>(); private var ixBig = 0; private var ixSmall = 0
    private fun elements(a: ShortArray, n: Int = a.size): Int {
        val i = IntArray(1); glGenBuffers(1, i, 0); glBindBuffer(GL_ELEMENT_ARRAY_BUFFER, i[0])
        glBufferData(GL_ELEMENT_ARRAY_BUFFER, n * 2, ByteBuffer.allocateDirect(n * 2).order(ByteOrder.nativeOrder()).asShortBuffer().apply { put(a, 0, n); position(0) }, GL_STATIC_DRAW); return i[0]
    }
    /** 網格的三角形；給了厚度就只留有厚度的格子（遠側那一面用） */
    private fun cells(nx: Int, ny: Int, thick: FloatArray? = null): ShortArray {
        val o = ShortArray(nx * ny * 6); var n = 0
        for (j in 0 until ny) for (i in 0 until nx) {
            val a = j * (nx + 1) + i; val b = a + nx + 1
            if (thick != null && thick[a * 3 + 2] + thick[a * 3 + 5] + thick[b * 3 + 2] + thick[b * 3 + 5] <= 0f) continue
            for (v in intArrayOf(a, a + 1, b + 1, a, b + 1, b)) o[n++] = v.toShort()
        }
        return o.copyOf(n)
    }
    private fun mesh(sp: Species) = meshes.getOrPut(sp.id) {
        val b = assets.open("fish/${sp.id}.dim").use { it.readBytes() }; var q = 0; fun u() = b[q++].toInt() and 255
        sp.sprite.parts.map { t ->
            val nx = t.nx; val ny = t.ny; val v = FloatArray((nx + 1) * (ny + 1) * 3); val mx = (u() * 256 + u()) / 65535f
            for (n in 0 until (nx + 1) * (ny + 1)) {
                val h = if (mx > 0) u() / 255f * mx else 0f; val dx = if (mx > 0) (u() - 128) / 100f else 0f; val dy = if (mx > 0) (u() - 128) / 100f else 0f
                v[n * 3] = (n % (nx + 1) + dx) / nx; v[n * 3 + 1] = (n / (nx + 1) + dy) / ny; v[n * 3 + 2] = h
            }
            val far = if (mx > 0) cells(nx, ny, v) else ShortArray(0); Mesh(vbo(v), if (far.isEmpty()) 0 else elements(far), far.size)
        }
    }

    private var dv = FloatArray(0)
    private val tmp = Frame.Floats(9)
    private fun one(a: FloatArray) { tmp.n = 0; tmp.add(*a); dots(tmp) }
    private val cx = floatArrayOf(-1f, 1f, 1f, -1f, 1f, -1f); private val cy = floatArrayOf(-1f, -1f, 1f, -1f, 1f, 1f)
    private fun dots(l: Frame.Floats) {
        if (l.n == 0) return; val n = l.n * 72; if (dv.size < n) dv = FloatArray(n * 2); var w = 0
        for (i in 0 until l.n) { val q = i * 9; for (v in 0..5) { dv[w++] = l.d[q]; dv[w++] = l.d[q + 1]; dv[w++] = cx[v]; dv[w++] = cy[v]; dv[w++] = l.d[q + 2]; dv[w++] = l.d[q + 3]; dv[w++] = l.d[q + 4]; dv[w++] = 0f; dv[w++] = l.d[q + 5]; dv[w++] = l.d[q + 6]; dv[w++] = l.d[q + 7]; dv[w++] = l.d[q + 8] } }
        pDot.use(); glBindBuffer(GL_ARRAY_BUFFER, vboDot); glBufferData(GL_ARRAY_BUFFER, n * 4, buf(dv, n), GL_STREAM_DRAW)
        for (a in 0..2) { glEnableVertexAttribArray(a); glVertexAttribPointer(a, 4, GL_FLOAT, false, 48, a * 16) }; glDrawArrays(GL_TRIANGLES, 0, l.n * 6)
    }
}
