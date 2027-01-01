package com.jimmy0933.aquaangler

import android.content.Context
import android.graphics.*
import android.view.MotionEvent
import android.view.View
import kotlin.math.*

const val INK = 0xFF123A46.toInt(); const val FOAM = 0xFFFBFFF8.toInt(); const val MIST = 0xFFDCEBE2.toInt(); const val EDGE = 0xFFC3D8CD.toInt()
const val CORAL = 0xFFFF6F52.toInt(); const val CORAL_D = 0xFFCF472D.toInt(); const val SUN = 0xFFFFC933.toInt(); const val SUN_D = 0xFFD99A00.toInt()
const val SEA = 0xFF1FA89C.toInt(); const val SEA_D = 0xFF12776F.toInt(); const val SUB = 0xFF4D727A.toInt(); const val GREEN = 0xFF36C27A.toInt()
val RANK_COL = intArrayOf(0xFF5F8F96.toInt(), 0xFF2F9E5F.toInt(), 0xFF2F78D6.toInt(), 0xFF8A4FD8.toInt(), 0xFFE08A00.toInt())

/** GL 畫面上面那一層：名牌、愛心、釣線、收線計、餵魚遊戲，也負責接收觸控 */
class Overlay(ctx: Context, private val e: Engine, private val face: Typeface) : View(ctx) {
    private val d = resources.displayMetrics.density
    private val p = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG); private val tp = Paint(Paint.ANTI_ALIAS_FLAG).apply { typeface = face; textAlign = Paint.Align.CENTER; strokeJoin = Paint.Join.ROUND }
    private val path = Path(); private val r = RectF()
    private val food = Array(3) { i -> ctx.assets.open("scene/food$i.webp").use { BitmapFactory.decodeStream(it) } }
    private val heart = Path().apply { moveTo(0f, .9f); cubicTo(-1.5f, -.1f, -1f, -1f, -.45f, -.95f); cubicTo(-.15f, -.92f, 0f, -.7f, 0f, -.5f); cubicTo(0f, -.7f, .15f, -.92f, .45f, -.95f); cubicTo(1f, -1f, 1.5f, -.1f, 0f, .9f); close() }

    private fun fill(c: Int): Paint { p.shader = null; p.style = Paint.Style.FILL; p.color = c; return p }
    private fun line(c: Int, w: Float): Paint { p.shader = null; p.style = Paint.Style.STROKE; p.color = c; p.strokeWidth = w; p.strokeCap = Paint.Cap.ROUND; p.strokeJoin = Paint.Join.ROUND; return p }
    private fun Canvas.rr(x: Float, y: Float, w: Float, h: Float, q: Float, c: Int) { r.set(x, y, x + w, y + h); drawRoundRect(r, q, q, fill(c)) }
    private fun alpha(c: Int, a: Float) = (c and 0xFFFFFF) or ((clamp(a, 0f, 1f) * 255).toInt() shl 24)
    private fun Canvas.txt(s: String, x: Float, y: Float, size: Float, col: Int = -1, lw: Float = 5f, a: Float = 1f) {
        tp.textSize = size; if (lw > 0) { tp.style = Paint.Style.STROKE; tp.strokeWidth = lw; tp.color = alpha(0x0C323E, .85f * a); drawText(s, x, y, tp) }; tp.style = Paint.Style.FILL; tp.color = alpha(col, a); drawText(s, x, y, tp)
    }

    override fun onDraw(c: Canvas) {
        if (e.W == 0f) return
        c.save(); c.scale(d, d); if (e.fishing) sea(c) else tank(c)
        for (f in e.floats) c.txt(f.s, clamp(f.x, 50f, e.W - 50), f.y, 22f, f.col, 4f, clamp(f.t / f.t0 * 2, 0f, 1f))
        c.restore()
    }

    private fun tank(c: Canvas) {
        for (q in e.ents) if (q.lbl > 0) {
            val s = e.babyName(q); val baby = q.f.g < 1; val y = max(e.top + 100, q.y - e.sizeOf(q) * .34f - 20); tp.textSize = 18f; val w = tp.measureText(s) + 28; val x = clamp(q.x, w / 2 + 8, e.W - w / 2 - 8)
            c.rr(x - w / 2, y - 19, w, if (baby) 42f else 32f, 14f, 0x38123A46); c.rr(x - w / 2, y - 22, w, if (baby) 42f else 32f, 14f, FOAM); c.txt(s, x, y, 18f, INK, 0f)
            if (baby) { c.rr(x - w / 2 + 12, y + 7, w - 24, 6f, 3f, 0xFFD5E6DC.toInt()); c.rr(x - w / 2 + 12, y + 7, max(6f, (w - 24) * q.f.g), 6f, 3f, GREEN) }
        }
        if (e.feed.on) feed(c) else if (e.nursery) love(c)
    }

    private fun love(c: Canvas) {
        val seen = HashSet<String>()
        for (q in e.ents) {
            if (q.guest || q.f.g < 1 || q.sp.id in seen || e.adults(q.sp).size < 2) continue; seen.add(q.sp.id); if (q.lbl > 0) continue
            val need = Rules.LOVE[q.sp.r]; val v = e.s.love[q.sp.id] ?: 0; val s = 14f; val w = need * s + 14; val x = clamp(q.x, w / 2 + 6, e.W - w / 2 - 6); val y = max(e.top + 168, q.y - e.sizeOf(q) * .32f - 20)
            c.rr(x - w / 2, y - 12, w, 24f, 12f, 0xE6FFFFFF.toInt())
            for (i in 0 until need) { c.save(); c.translate(x - w / 2 + 7 + s * (i + .5f), y + 1); c.scale(5.6f, 5.6f); c.drawPath(heart, fill(if (i < v) 0xFFFF5F86.toInt() else 0xFFE4CBD5.toInt())); c.restore() }
        }
    }

    private fun Canvas.food(i: Int, x: Float, y: Float, s: Float) { r.set(x - s / 2, y - s / 2, x + s / 2, y + s / 2); p.alpha = 255; p.shader = null; drawBitmap(food[i], null, r, fill(-1)) }

    private fun feed(c: Canvas) {
        val g = e.feed; val W = e.W; val y = e.top + 78; c.rr(16f, y, W - 32, 16f, 8f, 0x990C323E.toInt()); c.rr(19f, y + 3, max(10f, (W - 38) * clamp(g.t / 30, 0f, 1f)), 10f, 5f, if (g.t < 8) CORAL else SUN)
        c.txt("${g.score} 分", W / 2, y + 48, 28f, Engine.GOLD); if (g.combo > 1) c.txt("連續 ${g.combo}", W / 2, y + 72, 17f, 0xFFFFC2D8.toInt(), 4f)
        for (q in e.ents) if (q.want >= 0) {
            val x = e.bubbleX(q); val b = e.bubbleY(q); path.reset(); path.moveTo(x - 9, b + 22); path.lineTo(x, b + 39); path.lineTo(x + 9, b + 22); c.drawCircle(x, b + 3, 29f, fill(0x30123A46)); c.drawPath(path, fill(-1)); c.drawCircle(x, b, 28f, fill(-1))
            r.set(x - 26, b - 26, x + 26, b + 26); c.drawArc(r, -90f, 360 * max(0f, q.wantT / 8), false, line(if (q.wantT > 3) GREEN else CORAL, 4.5f)); c.food(q.want, x, b, 40f)
        }
        for (i in 0..2) { val x = e.trayX(i); val ty = e.trayY; val q = e.trayR; c.drawCircle(x, ty + 5, q + 4, fill(if (g.sel == i) SUN_D else 0xFF8FAFA2.toInt())); c.drawCircle(x, ty, q + 4, fill(if (g.sel == i) SUN else 0xFFD5E6DC.toInt())); c.drawCircle(x, ty, q - 1, fill(FOAM)); c.food(i, x, ty, q * 1.45f) }
        if (g.drag >= 0) c.food(g.drag, g.dx, g.dy - 14, 68f)
        if (g.cd > 0) c.txt("${ceil(g.cd).toInt()}", W / 2, e.H * .48f, 130f, -1, 12f)
    }

    private fun hand(c: Canvas, x: Float, y: Float, up: Boolean) {
        val u = (e.T * .9f) % 1; val s = if (up) -1 else 1; val off = s * u * 90; val a = sin(u * PI.toFloat()); val y0 = y - s * 45
        c.drawLine(x, y0, x, y0 + off, line(alpha(0xFFFFFF, a * .5f), 14f)); c.drawCircle(x, y0 + off, 17f, fill(alpha(0xFFFFFF, a))); path.reset(); path.moveTo(x - 8, y0 + off - 4 * s); path.lineTo(x + 8, y0 + off - 4 * s); path.lineTo(x, y0 + off + 8 * s); path.close(); c.drawPath(path, fill(alpha(CORAL, a)))
    }

    private fun sea(c: Canvas) {
        val T = e.T; val W = e.W; val tx = e.tipX(); val ty = e.tipY(); val baitC = when (e.bait) { "good" -> 0xFF8AE06A.toInt(); "top" -> 0xFFFFD84A.toInt(); else -> 0xFFFF9A8A.toInt() }
        if (e.line == Line.IDLE) {
            val dd = if (e.pulling && e.pullDy > 0) min(e.floor - ty - 20, max(24f, e.pullDy)) else 24f; val x = tx + sin(T * 1.6f) * 3
            c.drawLine(tx, ty, x, ty + dd, line(0xCCFFFFFF.toInt(), 1.1f)); hook(c, x, ty + dd, 0xFFFF9A8A.toInt(), .7f); if (!e.pulling) hand(c, W * .62f, e.fs + (e.floor - e.fs) * .4f, false); return
        }
        val bite = e.line == Line.BITE; val hx = e.lx + if (bite) sin(T * 30) * 3 else 0f
        path.reset(); path.moveTo(tx, ty); path.quadTo((tx + hx) / 2, ty + if (bite) 6 else 26, hx, e.fs); c.drawPath(path, line(0xE0FFFFFF.toInt(), 1.2f)); if (e.hy > e.fs) c.drawLine(hx, e.fs, hx, e.hy, line(0x9CFFFFFF.toInt(), 1.1f)); if (!bite) hook(c, hx, e.hy, baitC, 1f)
        // 浮標
        val y = e.fs + sin(T * 3) * 2 + if (bite) 10 + sin(T * 24) * 5 else 0f; val q = 8.5f
        p.style = Paint.Style.FILL; p.color = -1; p.shader = RadialGradient(e.lx - 3, y - 4, q * 1.9f, intArrayOf(-1, 0xFFF3F6F4.toInt(), 0xFF9FB3B8.toInt()), floatArrayOf(0f, .5f, 1f), Shader.TileMode.CLAMP); c.drawCircle(e.lx, y, q, p)
        p.shader = RadialGradient(e.lx - 3, y - 4, q * 1.8f, intArrayOf(0xFFFFB09E.toInt(), 0xFFFF5A42.toInt(), 0xFFB32A18.toInt()), floatArrayOf(0f, .4f, 1f), Shader.TileMode.CLAMP); r.set(e.lx - q, y - q, e.lx + q, y + q); c.drawArc(r, 180f, 180f, true, p); p.shader = null; c.drawLine(e.lx, y - q, e.lx, y - q - 6, line(0xFFB32A18.toInt(), 2f))
        if (bite) reel(c)
    }
    private fun hook(c: Canvas, x: Float, y: Float, col: Int, s: Float) {
        c.save(); c.translate(x, y); c.scale(s, s); path.reset(); path.moveTo(0f, 0f); path.lineTo(0f, 10f); path.arcTo(-10f, 5f, 0f, 15f, 0f, 170f, false); path.lineTo(-7.4f, 7.5f); c.drawPath(path, line(0xFF8C9AA4.toInt(), 2.6f)); c.drawPath(path, line(0xFFF2F7FA.toInt(), 1.2f)); c.drawCircle(-3f, 14f, 4.6f, fill(col)); c.drawCircle(-4.4f, 12.6f, 1.4f, fill(0xB0FFFFFF.toInt())); c.restore()
    }

    private fun reel(c: Canvas) {
        val h = min(270f, e.floor - e.fs - 60); val s = 92 * e.scale; val x = clamp(if (e.lx > e.W * .58f) e.lx - s else e.lx + s, 40f, e.W - 40); val y0 = e.fs + 44; fun Y(v: Float) = y0 + h - v * h
        c.rr(x - 23, y0 - 5, 46f, h + 14, 23f, 0x730C323E); c.rr(x - 19, y0 - 3, 38f, h + 6, 19f, FOAM); c.save(); path.reset(); r.set(x - 15, y0, x + 15, y0 + h); path.addRoundRect(r, 15f, 15f, Path.Direction.CW); c.clipPath(path)
        c.drawRect(r, fill(0xFFFFD9CF.toInt())); c.drawRect(x - 15, Y(e.zc + e.zw / 2), x + 15, Y(e.zc - e.zw / 2), fill(GREEN)); c.restore()
        val hit = abs(e.p - e.zc) <= e.zw / 2; c.rr(x - 26, Y(e.p) - 7, 52f, 14f, 7f, INK); c.rr(x - 22, Y(e.p) - 4, 44f, 8f, 4f, if (hit) 0xFF8DF0B4.toInt() else SUN); c.txt(if (hit) "拉！" else "等一下", x, y0 - 16, if (hit) 30f else 20f, if (hit) 0xFF8DF0B4.toInt() else -1)
        hand(c, if (x < e.lx) max(30f, x - 58) else min(e.W - 30, x + 58), y0 + h * .5f, true)
    }

    override fun onTouchEvent(ev: MotionEvent): Boolean {
        val x = ev.x / d; val y = ev.y / d
        when (ev.actionMasked) { MotionEvent.ACTION_DOWN -> e.down(x, y); MotionEvent.ACTION_MOVE -> e.moveTo(x, y); MotionEvent.ACTION_UP -> e.up(x, y); MotionEvent.ACTION_CANCEL -> e.cancel() }
        return true
    }
}
