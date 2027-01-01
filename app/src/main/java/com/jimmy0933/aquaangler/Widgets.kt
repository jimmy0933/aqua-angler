package com.jimmy0933.aquaangler

import android.animation.ObjectAnimator
import android.animation.StateListAnimator
import android.content.Context
import android.graphics.*
import android.graphics.drawable.Drawable
import android.util.LruCache
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import java.util.concurrent.Executors
import kotlin.math.*

/** 厚厚的玩具按鈕底：下緣有一層深色，按下去會變薄 */
class Plate(private val col: Int, private val edge: Int, private val rad: Float, private val depth: Float, private val ring: Int = 0, private val ringW: Float = 0f) : Drawable() {
    private val p = Paint(Paint.ANTI_ALIAS_FLAG); private val r = RectF(); private var down = false
    override fun isStateful() = depth > 0
    override fun onStateChange(s: IntArray): Boolean { val n = s.contains(android.R.attr.state_pressed); if (n == down) return false; down = n; invalidateSelf(); return true }
    override fun draw(c: Canvas) {
        val b = bounds; p.style = Paint.Style.FILL
        if (depth > 0) { p.color = edge; r.set(b.left + 0f, b.top + depth, b.right + 0f, b.bottom - if (down) depth * .7f else 0f); c.drawRoundRect(r, rad, rad, p) }
        p.color = col; r.set(b.left + 0f, b.top + 0f, b.right + 0f, b.bottom - depth); c.drawRoundRect(r, rad, rad, p)
        if (ring != 0) { p.style = Paint.Style.STROKE; p.strokeWidth = ringW; p.color = ring; r.inset(ringW / 2, ringW / 2); c.drawRoundRect(r, rad - ringW / 2, rad - ringW / 2, p) }
    }
    override fun setAlpha(a: Int) {}
    override fun setColorFilter(f: ColorFilter?) {}
    @Deprecated("Deprecated in Java") override fun getOpacity() = PixelFormat.TRANSLUCENT
}

/** 有最大寬度的容器，給視窗卡片用 */
class MaxFrame(ctx: Context, private val max: Int) : FrameLayout(ctx) {
    override fun onMeasure(w: Int, h: Int) = super.onMeasure(MeasureSpec.makeMeasureSpec(min(MeasureSpec.getSize(w), max), MeasureSpec.EXACTLY), h)
}
class SquareFrame(ctx: Context) : FrameLayout(ctx) { override fun onMeasure(w: Int, h: Int) { val s = MeasureSpec.makeMeasureSpec(MeasureSpec.getSize(w), MeasureSpec.EXACTLY); super.onMeasure(s, s) } }

/** 平均分欄的格子 */
class GridBox(ctx: Context, private val cols: Int, private val gap: Int) : ViewGroup(ctx) {
    override fun onMeasure(ws: Int, hs: Int) {
        val w = MeasureSpec.getSize(ws); val cw = (w - gap * (cols - 1)) / cols; var h = 0; var i = 0
        while (i < childCount) { var row = 0; for (k in i until min(i + cols, childCount)) { getChildAt(k).measure(MeasureSpec.makeMeasureSpec(cw, MeasureSpec.EXACTLY), MeasureSpec.UNSPECIFIED); row = max(row, getChildAt(k).measuredHeight) }; h += row + gap; i += cols }
        setMeasuredDimension(w, max(0, h - gap))
    }
    override fun onLayout(ch: Boolean, l: Int, t: Int, r: Int, b: Int) {
        val cw = (width - gap * (cols - 1)) / cols; var y = 0; var i = 0
        while (i < childCount) { var row = 0; for (k in i until min(i + cols, childCount)) { val v = getChildAt(k); val x = (k - i) * (cw + gap); v.layout(x, y, x + cw, y + v.measuredHeight); row = max(row, v.measuredHeight) }; y += row + gap; i += cols }
    }
}

/** 魚的圖片：背景解碼，縮圖留在快取 */
class Pictures(private val ctx: Context) {
    private val io = Executors.newFixedThreadPool(2); private val cache = object : LruCache<String, Bitmap>(28 shl 20) { override fun sizeOf(k: String, v: Bitmap) = v.byteCount }
    fun into(v: ImageView, path: String, w: Int) {
        val key = "$path@$w"; v.tag = key; cache.get(key)?.let { v.setImageBitmap(it); return }; v.setImageDrawable(null)
        io.execute { val b = load(path, w) ?: return@execute; cache.put(key, b); v.post { if (v.tag == key) { v.setImageBitmap(b); v.alpha = 0f; v.animate().alpha(1f).duration = 120 } } }
    }
    fun full(path: String, done: (Bitmap) -> Unit, on: View) { io.execute { val b = load(path, 0) ?: return@execute; on.post { done(b) } } }
    private fun load(path: String, w: Int): Bitmap? = try {
        val o = BitmapFactory.Options(); if (w > 0) { o.inJustDecodeBounds = true; ctx.assets.open(path).use { BitmapFactory.decodeStream(it, null, o) }; var s = 1; while (max(o.outWidth, o.outHeight) / (s * 2) >= w) s *= 2; o.inSampleSize = s; o.inJustDecodeBounds = false }
        val b = ctx.assets.open(path).use { BitmapFactory.decodeStream(it, null, o) }!!; val big = max(b.width, b.height); if (w > 0 && big > w * 1.15f) Bitmap.createScaledBitmap(b, b.width * w / big, b.height * w / big, true) else b
    } catch (e: Throwable) { null }
}

/** 釣到魚的大圖：背後放射光，魚會擺尾 */
class CatchArt(ctx: Context, private val sp: Species, pics: Pictures) : View(ctx) {
    private val p = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG); private val path = Path(); private var bmp: Bitmap? = null; private var t0 = 0L; private val n = 28; private val v = FloatArray((n + 1) * 4); private var bg: Shader? = null
    init { pics.full("hero/${sp.id}.webp", { bmp = it; t0 = System.nanoTime(); invalidate() }, this) }
    override fun onMeasure(w: Int, h: Int) { val q = MeasureSpec.getSize(w); setMeasuredDimension(q, min(q * 21 / 32, resources.displayMetrics.heightPixels * 2 / 5)) }
    private fun mix(c: Int, k: Float) = Color.rgb((Color.red(c) + (255 - Color.red(c)) * k).toInt(), (Color.green(c) + (255 - Color.green(c)) * k).toInt(), (Color.blue(c) + (255 - Color.blue(c)) * k).toInt())
    override fun onSizeChanged(w: Int, h: Int, a: Int, b: Int) { val c = RANK_COL[sp.r]; bg = RadialGradient(w / 2f, h / 2f, w * .66f, mix(c, .76f), mix(c, .1f), Shader.TileMode.CLAMP) }
    override fun onDraw(c: Canvas) {
        val w = width.toFloat(); val h = height.toFloat(); val t = if (t0 == 0L) 0f else (System.nanoTime() - t0) / 1e9f; p.color = -1; p.shader = bg; c.drawRect(0f, 0f, w, h, p); p.shader = null; p.color = 0x34FFFFFF
        for (i in 0 until 12) { val b = i * PI.toFloat() / 6 + t * .25f; path.reset(); path.moveTo(w / 2, h / 2); path.lineTo(w / 2 + cos(b) * w, h / 2 + sin(b) * w); path.lineTo(w / 2 + cos(b + .24f) * w, h / 2 + sin(b + .24f) * w); path.close(); c.drawPath(path, p) }
        bmp?.let { m ->
            val s = min(1f, .4f + t * 2.4f) * min(w * .9f / m.width, h * .96f / m.height); val bw = m.width * s; val bh = m.height * s; val x0 = (w - bw) / 2; val y0 = (h - bh) / 2 + sin(t * 2) * h * .025f; var k = 0
            for (r in 0..1) for (i in 0..n) { val u = i / n.toFloat(); val tail = if (sp.turtle) 0f else (1 - u).pow(1.7f); v[k++] = x0 + bw * (u + tail * (.045f + .045f * sin(t * 5.2f)) + (if (sp.turtle) 0f else .004f * sin(t * 5.2f + u * 5))); v[k++] = y0 + bh * (r + tail * .018f * sin(t * 5.2f - 1)) }
            p.color = -1; c.save(); c.rotate(sin(t * 1.3f) * if (sp.turtle) 3f else 1.5f, w / 2, h / 2); c.drawBitmapMesh(m, n, 1, v, 0, null, 0, p); c.restore()
        }
        postInvalidateOnAnimation()
    }
}

/** 建立介面用的小工具。數字都是 dp */
class Kit(val ctx: Context, val face: Typeface) {
    val d = ctx.resources.displayMetrics.density
    fun px(v: Float) = (v * d).roundToInt(); fun px(v: Int) = (v * d).roundToInt()
    fun icon(name: String, size: Float, col: Int) = ImageView(ctx).apply { setImageResource(ICONS.getValue(name)); if (col != 0) setColorFilter(col); layoutParams = LinearLayout.LayoutParams(px(size), px(size)) }
    fun text(s: String, size: Float, col: Int = INK) = TextView(ctx).apply { text = s; typeface = face; setTextSize(android.util.TypedValue.COMPLEX_UNIT_DIP, size); setTextColor(col); includeFontPadding = false; setLineSpacing(0f, 1.18f) }
    fun row(g: Int = Gravity.CENTER_VERTICAL) = LinearLayout(ctx).apply { orientation = LinearLayout.HORIZONTAL; gravity = g }
    fun col(g: Int = Gravity.START) = LinearLayout(ctx).apply { orientation = LinearLayout.VERTICAL; gravity = g }
    fun lp(w: Int, h: Int, weight: Float = 0f, l: Int = 0, t: Int = 0, r: Int = 0, b: Int = 0) = LinearLayout.LayoutParams(if (w > 0) px(w) else w, if (h > 0) px(h) else h, weight).apply { setMargins(px(l), px(t), px(r), px(b)) }
    fun flp(w: Int, h: Int, g: Int, l: Int = 0, t: Int = 0, r: Int = 0, b: Int = 0) = FrameLayout.LayoutParams(if (w > 0) px(w) else w, if (h > 0) px(h) else h, g).apply { setMargins(px(l), px(t), px(r), px(b)) }
    fun plate(col: Int, edge: Int = 0, rad: Int = 20, depth: Int = 0, ring: Int = 0) = Plate(col, edge, px(rad).toFloat(), px(depth).toFloat(), ring, px(3).toFloat())
    /** 換底色但保留內距 */
    fun paint(v: View, pl: Plate) { val a = intArrayOf(v.paddingLeft, v.paddingTop, v.paddingRight, v.paddingBottom); v.background = pl; v.setPadding(a[0], a[1], a[2], a[3]) }
    fun press(v: View, depth: Int, go: () -> Unit) {
        v.isClickable = true; v.setOnClickListener { go() }; if (depth == 0) return
        v.stateListAnimator = StateListAnimator().apply { addState(intArrayOf(android.R.attr.state_pressed), ObjectAnimator.ofFloat(v, "translationY", px(depth) * .7f).setDuration(50)); addState(intArrayOf(), ObjectAnimator.ofFloat(v, "translationY", 0f).setDuration(80)) }
    }
    companion object {
        val ICONS = mapOf("bait" to R.drawable.i_bait, "book" to R.drawable.i_book, "cards" to R.drawable.i_cards, "coin" to R.drawable.i_coin, "fish" to R.drawable.i_fish, "game" to R.drawable.i_game, "grow" to R.drawable.i_grow, "heart" to R.drawable.i_heart, "home" to R.drawable.i_home, "rod" to R.drawable.i_rod, "set" to R.drawable.i_set, "shop" to R.drawable.i_shop, "sound" to R.drawable.i_sound, "star" to R.drawable.i_star, "voice" to R.drawable.i_voice, "x" to R.drawable.i_x)
    }
}
const val WRAP = ViewGroup.LayoutParams.WRAP_CONTENT
const val FULL = ViewGroup.LayoutParams.MATCH_PARENT
