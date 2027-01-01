package com.jimmy0933.aquaangler

import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.sin

/** 一幀要畫的東西。UI 執行緒填好後交給 GL 執行緒，兩邊不共用引擎狀態 */
class Frame {
    var W = 1f; var H = 1f; var T = 0f; var floor = 0f; var fs = 0f; var u = 1f; var k = 1f; var scale = 1f
    var nursery = false; var sea = false; var tod = Tod.DAY; var wx = Wx.CLEAR
    var boatX = 0f; var boatY = 0f; var boatA = 0f
    var decor: Array<String> = emptyArray()
    val fish = Floats(STRIDE)          // x,y,體長,yaw,ang,相位,擺幅,彎曲,霧,剪影,焦散,虹彩,種類，再來是臉：眼皮,笑,看x,看y,眉斜,眼大小,張嘴，最後是胸鰭相位,撥水程度,縮頭
    val under = Floats(9); val over = Floats(9) // x,y,rx,ry,kind,r,g,b,a
    val eggs = Floats(6)           // x,y,大小,階段,旋轉,顏色（整數以位元存放）
    val hearts = Floats(3); val jelly = Floats(6)
    var hooked = -1                // fish 裡上鉤那條的序號

    class Floats(val stride: Int) { // add 可以只給前面幾個，後面另外填
        var d = FloatArray(stride * 32); var n = 0
        fun add(vararg v: Float) { if ((n + 1) * stride > d.size) d = d.copyOf(d.size * 2); System.arraycopy(v, 0, d, n * stride, v.size); n++ }
    }

    private fun dot(l: Floats, x: Float, y: Float, rx: Float, ry: Float, kind: Int, c: Int, a: Float) =
        l.add(x, y, rx, ry, kind.toFloat(), (c shr 16 and 255) / 255f, (c shr 8 and 255) / 255f, (c and 255) / 255f, a)

    companion object { const val STRIDE = 23 }
    private fun face(f: Face, baby: Float, pec: Float, hover: Float, duck: Float) {
        val d = fish.d; var q = (fish.n - 1) * STRIDE + 13 // 寶寶的眼睛比較大
        d[q++] = f.lid; d[q++] = f.smile; d[q++] = f.gx; d[q++] = f.gy; d[q++] = f.tilt; d[q++] = f.size * (1.12f + .18f * baby); d[q++] = f.mouth; d[q++] = pec; d[q++] = hover; d[q] = duck
    }

    fun fill(e: Engine) {
        W = e.W; H = e.H; T = e.T; floor = e.floor; fs = e.fs; u = e.u; k = e.k; scale = e.scale; nursery = e.nursery; sea = e.fishing; tod = e.tod; wx = e.wx
        boatX = e.boatX; boatY = e.boatY; boatA = e.boatA; fish.n = 0; under.n = 0; over.n = 0; eggs.n = 0; hearts.n = 0; jelly.n = 0; hooked = -1
        if (sea) fillSea(e) else fillTank(e)
        for (b in e.bubbles) if (b.heart) hearts.add(b.x, b.y, b.r * 1.7f) else dot(over, b.x, b.y, b.r, b.r, 0, -1, .95f)
        for (d in e.dust) if (!sea || d.y > fs) dot(over, d.x, d.y, d.r * 1.3f, d.r * 1.3f, 4, -1, .3f)
    }

    private fun fillTank(e: Engine) {
        decor = e.s.decor.toTypedArray()
        for (f in e.foods) { dot(under, f.x, f.y, 3.8f, 3.8f, 2, 0xC07A38, 1f) }
        for (q in e.ents.sortedBy { it.z }) {
            val L = e.sizeOf(q); val x = q.x + if (q.shake > 0) sin(T * 50) * 5 else 0f
            val h = (floor + 18 + q.z * 22 - q.y) / (floor - 60); if (h < 1) dot(under, x + L * .05f, floor + 20 + q.z * 24, L * (.42f + h * .2f), L * .075f, 3, if (nursery) 0x50304A else 0x04141A, .5f * (1 - h) * (1 - h))
            if (q.sp.glow != 0) dot(under, x, q.y, L * .95f, L * .95f, 1, q.sp.glow, .3f)
            val c = q.lean * (if (abs(q.yawV) > .8f) .3f else 1f)
            fish.add(x, q.y + sin(T * 1.2f + q.lean * 50) * L * .02f * (.3f + q.hover), L, q.yaw + c * (1 - q.cam * .7f) + sin(T * .45f + q.lean * 40) * .26f * (1 - q.cam * .6f) + sin(T * 13) * .22f * q.wig, q.ang + sin(T * 1.3f + q.lean * 30) * .03f, q.ph, q.sw, q.yawV * .14f, (1 - q.z) * .26f, 0f, .75f, .32f, q.sp.index.toFloat()); face(q.face, clamp((1 - q.vg) * 1.25f, 0f, 1f), q.pec, q.hover, q.duck)
        }
        if (nursery) {
            val tot = e.s.eggs.sumOf { it.n }; var i = 0; val now = System.currentTimeMillis()
            for (g in e.s.eggs) {
                val pr = clamp(1 - (g.at - now) / Rules.HATCH.toFloat(), 0f, 1f); val st = if (pr > .75f) 2f else if (pr > .35f) 1f else 0f
                repeat(g.n) { val sway = if (pr > .75f) sin(T * 22 + i * 2) * .16f else sin(T * 2 + i * 2) * .05f
                    eggs.add(e.nestX + (i - (tot - 1) / 2f) * minOf(29f, 125f / tot) * k, e.nestY - (12 + i % 2 * 7) * k, 17 * k, st, sway, Float.fromBits(e.cat.byId.getValue(g.id).egg and 0xFFFFFF)); i++ }
            }
        }
    }

    private fun fillSea(e: Engine) {
        for (j in e.jellies) { val s = 1 + sin(T * 2 + j.ph) * .1f; jelly.add(j.x + sin(T * .2f + j.ph) * 24, j.y + sin(T * .5f + j.ph) * 24, j.r * 2.3f, s, j.ph, Float.fromBits(j.col and 0xFFFFFF)) }
        for (w in e.wilds) { fish.add(w.x, w.y + sin(w.ph * .14f) * 8, w.sp.adult * scale * w.k, (if (w.d > 0) 0f else -PI.toFloat()) + sin(T * .5f + w.y * .05f) * .38f, 0f, w.ph, .25f + .75f * w.stroke.beat, 0f, .5f, 0f, .5f, .15f, w.sp.index.toFloat()); face(w.face, 0f, w.ph * .7f, .3f, 0f) }
        val h = e.hooked
        if (h != null && (e.line == Line.WAIT || e.line == Line.BITE)) {
            val bite = e.line == Line.BITE; hooked = fish.n; val L = e.wildSize(h)
            if (bite && h.glow != 0) dot(over, e.wx0, e.wy, L * .9f, L * .9f, 1, h.glow, .28f)
            fish.add(e.wx0, e.wy, L, (if (e.wd > 0) 0f else -PI.toFloat()) + sin(T * .6f) * .35f, if (bite) sin(e.bt * 9) * .14f else 0f, e.wph, if (bite) 1.7f else 1f, 0f, if (bite) .05f else .2f, if (bite) 0f else 1f, .7f, .3f, h.index.toFloat()); face(e.hookFace, 0f, e.wph, if (bite) 1f else .4f, 0f)
        }
        for (d in e.drops) dot(over, d.x, d.y, d.r * 1.4f, d.r * 1.4f, 4, 0xEBFCFF, .95f)
    }
}
