package com.jimmy0933.aquaangler

import kotlin.math.abs
import kotlin.math.exp
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin

/** 心情決定眼皮、笑眼、眉毛斜度、眼睛大小和嘴巴 */
enum class Mood(val lid: Float, val smile: Float, val tilt: Float, val size: Float, val mouth: Float) {
    CALM(0f, 0f, 0f, 1f, 0f), HAPPY(0f, 1f, 0f, 1.04f, .3f), EXCITED(0f, 0f, 0f, 1.14f, .3f), SLEEPY(.52f, 0f, 0f, 1f, 0f),
    GRUMPY(.4f, 0f, -.4f, 1f, 0f), SAD(.35f, 0f, .4f, 1f, 0f), SURPRISED(0f, 0f, 0f, 1.24f, .9f)
}

/** 一張臉：會眨眼、轉眼睛、嚼東西、說話、打哈欠。數值都慢慢靠過去，不會跳 */
class Face {
    var lid = 0f; var smile = 0f; var tilt = 0f; var size = 1f; var mouth = 0f; var gx = 0f; var gy = 0f
    var mood = Mood.CALM; private set
    private var moodT = 0f; private var next: Mood? = null; private var nextT = 0f
    private var blinkIn = rnd(.5f, 5f); private var blinkT = 0f; private var t = rnd(0f, 50f); private var open = 0f
    private var lookX = 0f; private var lookY = 0f; private var lookT = 0f
    var chew = 0f; var talk = 0f; private var yawnT = 0f
    val yawning get() = yawnT > 0

    fun feel(m: Mood, sec: Float, then: Mood? = null, thenSec: Float = 0f) { mood = m; moodT = sec; next = then; nextT = thenSec }
    fun yawn() { yawnT = 2.2f }
    fun blink() { if (blinkT <= 0) blinkT = BLINK }

    /** tx、ty 是想看的方向（魚自己的前方與上方，-1～1）；沒有東西可看就給 NaN，眼睛會自己到處看 */
    fun step(dt: Float, tx: Float, ty: Float) {
        t += dt; moodT -= dt; chew -= dt; talk -= dt; yawnT -= dt; lookT -= dt
        if (moodT <= 0) { val n = next; mood = n ?: Mood.CALM; moodT = if (n != null) nextT else 1e9f; next = null }
        if (lookT <= 0) { lookT = rnd(.7f, 3.2f); lookX = rnd(-.55f, .95f); lookY = rnd(-.5f, .5f); if (chance(.25f)) blink() }
        blinkIn -= dt; if (blinkIn <= 0) { blink(); blinkIn = if (chance(.2f)) .3f else rnd(1.8f, 6f) }
        blinkT = max(0f, blinkT - dt)
        val free = tx.isNaN(); val e = 1 - exp(-dt * 16); gx += ((if (free) lookX else tx.coerceIn(-1f, 1f)) - gx) * e; gy += ((if (free) lookY else ty.coerceIn(-1f, 1f)) - gy) * e
        val k = 1 - exp(-dt * 9); val y = if (yawnT > 0) sin((1 - yawnT / 2.2f) * 3.14f) else 0f
        open += (max(mood.lid, y * .85f) - open) * k
        lid = max(open, if (blinkT > 0) 1 - abs(blinkT / BLINK * 2 - 1) * .9f else 0f)
        smile += (mood.smile - smile) * k; tilt += (mood.tilt - tilt) * k; size += (mood.size - size) * k
        // 平常也會一張一合地呼吸
        val m = max(y, when { chew > 0 -> .35f + .35f * sin(t * 19); talk > 0 -> .3f + .3f * sin(t * 15) * sin(t * 5.3f); else -> max(mood.mouth, .1f + .1f * sin(t * 3.4f)) })
        mouth += (m - mouth) * (1 - exp(-dt * 22))
    }
    private companion object { const val BLINK = .17f }
}

/** 平常在做什麼 */
enum class Act { SWIM, REST, CURIOUS, NIBBLE, FOLLOW, PLAY }

/** 擺幾下尾巴、再滑行一段。thr 是推進力（平均約 1），beat 是尾巴擺幅 */
class Stroke(sp: Species) {
    /** 小魚一衝一滑，大魚和烏龜比較平穩 */
    private val burst = if (sp.turtle) .35f else clamp(1.05f - sp.len / 110f, .3f, 1f)
    private var on = chance(.5f); private var t = rnd(0f, 1f)
    var thr = 1f; var beat = .7f
    fun step(dt: Float, steady: Boolean) {
        t -= dt; if (t <= 0) { on = !on; t = if (on) rnd(.5f, 1.2f) else rnd(.4f, 1.3f) * burst }
        val g = if (steady) 1f else if (on) 1 + .6f * burst else 1 - .75f * burst
        thr += (g - thr) * min(1f, dt * if (on) 6f else 2f)
        beat += ((if (steady) 1f else if (on) 1f else 1 - .8f * burst) - beat) * min(1f, dt * 5)
    }
}

/** 世界座標的方向換成魚自己的前方、上方 */
fun Face.stepToward(dt: Float, dx: Float, dy: Float, yaw: Float) { val d = max(40f, hypot(dx, dy)); step(dt, dx / d * kotlin.math.cos(yaw), -dy / d) }
