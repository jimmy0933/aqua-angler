package com.jimmy0933.aquaangler

import android.app.Activity
import android.content.Context
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.PorterDuff
import android.graphics.Typeface
import android.opengl.GLSurfaceView
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.TextUtils
import android.util.Base64
import android.view.Choreographer
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.view.animation.OvershootInterpolator
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin

class MainActivity : Activity(), Host, Choreographer.FrameCallback {
    private lateinit var cat: Catalog; private lateinit var e: Engine; private lateinit var gl: GLSurfaceView; private lateinit var renderer: Renderer; private lateinit var overlay: Overlay
    private lateinit var root: FrameLayout; private lateinit var ui: FrameLayout; private lateinit var k: Kit; private lateinit var pics: Pictures
    private val synth = Synth(); private lateinit var voice: Voice; private val main = Handler(Looper.getMainLooper())
    private val prefs by lazy { getSharedPreferences("save", Context.MODE_PRIVATE) }
    private var speed = 1; private var frameGap = 0
    private var loaded = false; private var resumed = false; private var last = 0L; private var greeted = false; private val inset = IntArray(4)

    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        if (Build.VERSION.SDK_INT >= 28) window.attributes = window.attributes.apply { layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES }
        fun read(f: String) = assets.open(f).bufferedReader().use { it.readText() }
        cat = Catalog(read("species.json"), read("fish.json")); voice = Voice(this); pics = Pictures(applicationContext); k = Kit(this, Typeface.createFromAsset(assets, "font/huninn.ttf"))
        if (BuildConfig.DEBUG) { // 除錯版才有：模擬器測試用的存檔、加速與幀率
            intent.getStringExtra("save")?.let { prefs.edit().putString("s", String(Base64.decode(it, 0))).commit() }; speed = intent.getIntExtra("speed", 1); frameGap = intent.getIntExtra("gap", 0); intent.getStringExtra("do")?.let { main.postDelayed({ script(it.split(";")) }, 2500) }
        }
        val saved = Save.parse(prefs.getString("s", null), cat); e = Engine(cat, saved ?: Save.fresh(), this); loaded = true
        renderer = Renderer(assets, cat, k.d); root = FrameLayout(this)
        gl = GLSurfaceView(this).apply { setEGLContextClientVersion(3); setEGLConfigChooser(8, 8, 8, 0, 16, 0); preserveEGLContextOnPause = true; setRenderer(renderer); renderMode = GLSurfaceView.RENDERMODE_WHEN_DIRTY }
        renderer.slow = { f -> gl.post { if (root.width > 0) gl.holder.setFixedSize((root.width * f).toInt(), (root.height * f).toInt()) } }
        overlay = Overlay(this, e, k.face); ui = FrameLayout(this)
        for (v in listOf(gl, overlay, ui)) root.addView(v, FrameLayout.LayoutParams(FULL, FULL))
        setContentView(root); immersive()
        root.setOnApplyWindowInsetsListener { _, w ->
            if (Build.VERSION.SDK_INT >= 28) w.displayCutout.let { c -> inset[0] = c?.safeInsetLeft ?: 0; inset[1] = c?.safeInsetTop ?: 0; inset[2] = c?.safeInsetRight ?: 0; inset[3] = c?.safeInsetBottom ?: 0 }; layoutUi(); w
        }
        root.addOnLayoutChangeListener { _, l, t, r, bt, ol, ot, or, ob -> if (r - l != or - ol || bt - t != ob - ot) root.post { layoutUi() } }
        if (saved == null && OldSave.exists(this)) {
            loaded = false // 搬完之前先不要存檔，免得蓋掉
            OldSave.read(this) { s -> loaded = true; Save.parse(s, cat)?.let { e.s = it; e.rebuild() }; save(); synth.mute = e.s.mute; voice.on = !e.s.voiceOff; hud(); fishingUi(); welcome() }
            main.postDelayed({ loaded = true }, 15000)
        } else welcome()
        synth.mute = e.s.mute; voice.on = !e.s.voiceOff
    }
    /** 除錯版的操作腳本：t x y 點、s x y x2 y2 滑、w 毫秒、c 1/2/3 強制狀態 */
    private fun script(l: List<String>) {
        if (l.isEmpty()) return; val a = l[0].trim().split(" "); var d = 250L; fun n(i: Int) = a[i].toFloat() * k.d
        fun ev(w: Int, x: Float, y: Float) { val t = android.os.SystemClock.uptimeMillis(); MotionEvent.obtain(t, t, w, x, y, 0).let { dispatchTouchEvent(it); it.recycle() } }
        when (a[0]) {
            "t" -> { ev(0, n(1), n(2)); ev(1, n(1), n(2)) }
            "s" -> { ev(0, n(1), n(2)); for (i in 1..4) ev(2, n(1) + (n(3) - n(1)) * i / 4, n(2) + (n(4) - n(2)) * i / 4); ev(1, n(3), n(4)) }
            "w" -> d = a[1].toLong()
            "bite" -> if (e.line != Line.BITE) { main.postDelayed({ script(l) }, 200); return } else e.p = e.zc
            "gap" -> frameGap = a[1].toInt()
            "speed" -> speed = a[1].toInt()
            "back" -> @Suppress("DEPRECATION") onBackPressed()
            "env" -> { e.tod = Tod.entries[a[1].toInt()]; e.wx = Wx.entries[a[2].toInt()]; hud() }
            "fish" -> caught(cat.byId.getValue(a[1]), "已經住進你的魚缸，餵飽就會長大", true)
        }
        main.postDelayed({ script(l.drop(1)) }, d)
    }
    private fun welcome() { if (e.s.fishes.size == 1 && e.s.found.size == 1) main.postDelayed({ toast("只有一條小金魚，去釣新朋友吧！") }, 900) }

    @Suppress("DEPRECATION")
    private fun immersive() { window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or View.SYSTEM_UI_FLAG_FULLSCREEN or View.SYSTEM_UI_FLAG_LAYOUT_STABLE or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN }
    override fun onWindowFocusChanged(f: Boolean) { super.onWindowFocusChanged(f); if (f) immersive() }
    override fun onConfigurationChanged(c: Configuration) { super.onConfigurationChanged(c); immersive() }
    private val tips = object : Runnable { override fun run() { if (!e.fishing && !e.feed.on && modal == null) say(TIPS.random(), true); main.postDelayed(this, 60000) } }
    override fun onResume() { super.onResume(); gl.onResume(); resumed = true; last = 0; if (greeted) synth.start(); Choreographer.getInstance().postFrameCallback(this); main.removeCallbacks(tips); main.postDelayed(tips, 60000) }
    override fun onPause() { super.onPause(); resumed = false; gl.onPause(); synth.stop(); voice.hush(); e.cancel(); main.removeCallbacks(tips); save() }
    override fun onDestroy() { super.onDestroy(); voice.release(); main.removeCallbacksAndMessages(null) }
    @Deprecated("Deprecated in Java") override fun onBackPressed() { when { modal != null -> closeModal(); e.feed.on -> e.endFeed(true); e.fishing -> e.goFishing(false); else -> moveTaskToBack(true) } }
    override fun dispatchTouchEvent(ev: MotionEvent): Boolean {
        if (!greeted) { greeted = true; synth.start(); voice.start(); main.postDelayed({ say("歡迎來到釣手水族箱！點一點水裡，餵小魚吃飯。按釣魚，可以釣到新朋友喔！", true) }, 500) }
        return super.dispatchTouchEvent(ev)
    }

    override fun doFrame(t: Long) {
        if (!resumed) return; Choreographer.getInstance().postFrameCallback(this)
        if (frameGap > 0 && t - last < frameGap * 1000000L) return
        val dt = if (last == 0L) 0f else min(.05f, (t - last) / 1e9f); last = t; if (e.W == 0f) return
        repeat(speed) { e.step(dt, modal != null) }; renderer.submit(e); gl.requestRender(); overlay.invalidate()
        if (e.fishing && e.line == Line.BITE) { val s = 1 + .035f * (1 + sin(e.T * 7)); stat.scaleX = s; stat.scaleY = s } else if (stat.scaleX != 1f) { stat.scaleX = 1f; stat.scaleY = 1f }
    }

    // ---------- Host ----------
    override fun say(t: String, low: Boolean) = voice.say(t, low)
    override fun sfx(s: Snd, v: Float) = synth.play(s, v)
    override fun save() { if (loaded) prefs.edit().putString("s", e.s.toJson()).apply() }
    private val hideToast = Runnable { toastV.animate().alpha(0f).translationY(-k.px(14).toFloat()).duration = 220 }
    override fun toast(t: String) { toastV.text = t; toastV.bringToFront(); toastV.animate().alpha(1f).translationY(0f).duration = 200; main.removeCallbacks(hideToast); main.postDelayed(hideToast, 2600) }
    override fun hud() {
        if (!::coins.isInitialized) return; val s = e.s; coins.text = "${s.coins}"; count.text = "${s.inTank(e.nursery).size} / ${if (e.nursery) s.cap2 else s.cap}"
        fun View.show(b: Boolean) { visibility = if (b) View.VISIBLE else View.GONE }
        val f = e.fishing; val g = e.feed.on; dock.show(!f && !g); seaUi.show(f); env.show(f); luck.show(f); stop.show(g); tabs.show(!f && !g); move.show(e.nursery); hint.show(e.nursery && !g)
        if (f) env.text = "${e.tod.label} · ${e.wx.label}"; if (e.nursery) hint.text = e.nurseHint()
        for ((i, t) in tab.withIndex()) { val on = (i == 1) == e.nursery; if (t.tag != on) { t.tag = on; k.paint(t, k.plate(if (on) FOAM else 0, 0, 22)); (t.getChildAt(t.childCount - 1) as TextView).setTextColor(if (on) INK else -1) } }
    }
    override fun fishingUi() {
        if (!::stat.isInitialized) return; val bite = e.line == Line.BITE
        stat.text = when (e.line) { Line.IDLE -> "手指往下滑，把釣線放下去"; Line.CAST -> "釣線放下去囉…"; Line.WAIT -> "等魚上鉤，先不要拉"; Line.BITE -> "綠色的時候，快往上滑！" }; k.paint(stat, k.plate(if (bite) SUN else FOAM, if (bite) SUN_D else 0xFF9DB8B0.toInt(), 22, 3))
        for ((n, v) in baits) { val on = n == e.s.sel; k.paint(v, k.plate(if (on) SUN else FOAM, if (on) SUN_D else 0xFFB9CFC4.toInt(), 18, 5)); (v.getChildAt(1) as TextView).text = when (n) { "good" -> "好餌 ${e.s.good}"; "top" -> "極品 ${e.s.top}"; else -> "普通" } }
        luckT.text = if (e.s.luck >= Rules.LUCK) (if (e.s.luckN >= 2) "下一條一定是傳說魚！" else "下一條一定很稀有！") else "幸運星"; dots.visibility = if (e.s.luck >= Rules.LUCK) View.GONE else View.VISIBLE; for (i in 0 until Rules.LUCK) dots.getChildAt(i).background = k.plate(if (i < e.s.luck) SUN else 0x48FFFFFF, 0, 5)
    }
    override fun feedStart() { closeModal() }

    // ---------- 主畫面 ----------
    private lateinit var coins: TextView; private lateinit var count: TextView; private lateinit var env: TextView; private lateinit var stat: TextView; private lateinit var hint: TextView; private lateinit var toastV: TextView; private lateinit var luckT: TextView; private lateinit var stop: TextView; private lateinit var move: TextView
    private lateinit var dock: View; private lateinit var seaUi: View; private lateinit var tabs: View; private lateinit var luck: View; private lateinit var dots: LinearLayout; private var tab: List<LinearLayout> = emptyList(); private val baits = LinkedHashMap<String, LinearLayout>()
    private var laid = ""

    private fun layoutUi() {
        val w = root.width; val h = root.height; if (w == 0) return; val key = "$w,$h,${inset.toList()}"; if (key == laid) return; laid = key
        buildUi(w / k.d, h / k.d); e.resize(w / k.d, h / k.d, inset[1] / k.d); hud(); fishingUi()
    }
    private fun tap(f: () -> Unit): () -> Unit = { sfx(Snd.CLICK); f() }

    private fun buildUi(w: Float, h: Float) {
        ui.removeAllViews(); ui.clipChildren = false; ui.setPadding(inset[0], inset[1], inset[2], inset[3]); val low = h < 480; val T = Gravity.TOP; val B = Gravity.BOTTOM
        fun pill(ic: String?): Pair<LinearLayout, TextView> { val r = k.row(); r.background = k.plate(FOAM, 0x47123A46, 21, 3); r.setPadding(k.px(if (ic == null) 15 else 9), 0, k.px(15), k.px(3)); ic?.let { r.addView(k.icon(it, 27f, if (it == "coin") 0 else SEA)) }; val t = k.text("", if (ic == null) 16f else 18f); t.isSingleLine = true; r.addView(t, k.lp(WRAP, WRAP, l = if (ic == null) 0 else 7)); return r to t }
        // 上排
        val top = k.row(); val (p1, c1) = pill("coin"); val (p2, c2) = pill("fish"); coins = c1; count = c2; top.addView(p1, k.lp(WRAP, 45)); top.addView(p2, k.lp(WRAP, 45, l = 8)); ui.addView(top, k.flp(WRAP, WRAP, T or Gravity.START, l = 12, t = 12))
        env = k.text("", 15f).apply { gravity = Gravity.CENTER; background = k.plate(FOAM, 0x47123A46, 17, 3); setPadding(k.px(13), 0, k.px(13), k.px(3)) }; ui.addView(env, k.flp(WRAP, 36, T or Gravity.END, t = 63, r = 12))
        stop = k.text("結束", 18f, -1).apply { gravity = Gravity.CENTER; background = k.plate(CORAL, CORAL_D, 21, 4); setPadding(k.px(20), 0, k.px(20), k.px(4)) }; k.press(stop, 4) { e.endFeed(true) }; ui.addView(stop, k.flp(WRAP, 46, T or Gravity.END, t = 12, r = 12))
        // 幸運星
        val lk = k.row(); lk.background = k.plate(0x9E123A46.toInt(), 0, 16); lk.setPadding(k.px(13), k.px(6), k.px(13), k.px(6)); luckT = k.text("", 15f, -1); lk.addView(luckT); dots = k.row(); repeat(Rules.LUCK) { dots.addView(View(this), k.lp(9, 9, l = 4)) }; lk.addView(dots, k.lp(WRAP, WRAP, l = 4)); luck = lk; ui.addView(lk, k.flp(WRAP, WRAP, T or Gravity.START, l = 12, t = 64))
        // 魚缸切換
        val tr = k.row(); val seg = k.row(); seg.background = k.plate(0x9E123A46.toInt(), 0, 22)
        tab = listOf("大魚缸", "寶寶魚缸").mapIndexed { i, n -> k.row(Gravity.CENTER).also { b -> b.setPadding(k.px(16), 0, k.px(16), 0); if (i == 1) b.addView(k.icon("heart", 19f, 0xFFFF7FA0.toInt())); b.addView(k.text(n, 17f, -1), k.lp(WRAP, WRAP, l = if (i == 1) 5 else 0)); k.press(b, 0, tap { e.setTank(i == 1) }); seg.addView(b, k.lp(WRAP, 44)) } }
        tr.addView(seg); tr.addView(View(this), k.lp(0, 1, 1f)); move = k.text("選魚", 17f, -1).apply { gravity = Gravity.CENTER; background = k.plate(0xFFE0486F.toInt(), 0xFFA82B4D.toInt(), 22, 4); setPadding(k.px(18), 0, k.px(18), k.px(4)) }; k.press(move, 4, tap { openMove() }); tr.addView(move, k.lp(WRAP, 48)); tabs = tr; ui.addView(tr, k.flp(FULL, WRAP, T, l = 12, t = 66, r = 12))
        hint = k.text("", 16f).apply { background = k.plate(FOAM, 0, 18); setPadding(k.px(16), k.px(8), k.px(16), k.px(8)); gravity = Gravity.CENTER }; ui.addView(hint, k.flp(WRAP, WRAP, T or Gravity.CENTER_HORIZONTAL, l = 12, t = 122, r = 12))
        // 下排
        val dk = k.row(Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL); dk.clipChildren = false; val gap = (w * .02f).coerceIn(6f, 14f); val kw = ((w - 20 - gap * 5) * .183f).coerceIn(50f, 82f); val bw = ((w - 20 - gap * 5) * .268f).coerceIn(76f, 118f)
        fun key(ic: String, n: String, big: Boolean, go: () -> Unit) {
            val b = k.col(Gravity.CENTER); b.background = if (big) k.plate(CORAL, CORAL_D, 28, 7) else k.plate(FOAM, 0xFFB0C8BC.toInt(), 20, 6); b.setPadding(0, 0, 0, k.px(6)); b.addView(k.icon(ic, if (big) 40f else 29f, if (big) -1 else SEA_D)); b.addView(k.text(n, if (big) 21f else 15f, if (big) -1 else INK), k.lp(WRAP, WRAP, t = 1)); k.press(b, 6, tap(go))
            dk.addView(b, LinearLayout.LayoutParams(k.px(if (big) bw else kw), k.px(if (big) (if (low) 72 else 94) else if (low) 60 else 72)).apply { setMargins(k.px(gap / 2), 0, k.px(gap / 2), 0) })
        }
        key("game", "遊戲", false) { openGames() }; key("book", "圖鑑", false) { openDex() }; key("rod", "釣魚", true) { e.goFishing(true) }; key("shop", "商店", false) { openShop(true) }; key("set", "設定", false) { openSettings() }
        dock = dk; ui.addView(dk, k.flp(FULL, WRAP, B, b = 14))
        // 海邊
        val su = k.col(Gravity.CENTER_HORIZONTAL); su.clipChildren = false; su.clipToPadding = false; stat = k.text("", 19f).apply { setPadding(k.px(20), k.px(8), k.px(20), k.px(11)) }; su.addView(stat, k.lp(WRAP, WRAP, t = 8, b = if (low) 7 else 12)); val br = k.row(); br.clipChildren = false; baits.clear()
        val hm = k.row(Gravity.CENTER).apply { background = k.plate(SEA, SEA_D, 18, 5); setPadding(0, 0, 0, k.px(5)); contentDescription = "回水族箱"; addView(k.icon("home", 31f, -1)) }; k.press(hm, 5, tap { e.goFishing(false) }); br.addView(hm, k.lp(62, 63))
        for ((n, c) in listOf("normal" to 0xFFE8705A.toInt(), "good" to 0xFF3F9A3C.toInt(), "top" to 0xFFB86A00.toInt())) { val b = k.row(Gravity.CENTER); b.setPadding(0, 0, 0, k.px(5)); b.addView(k.icon("bait", 24f, c)); b.addView(k.text("", 16f).apply { isSingleLine = true }, k.lp(WRAP, WRAP, l = 3)); k.press(b, 5) { pickBait(n) }; baits[n] = b; br.addView(b, k.lp(0, 63, 1f, l = 8)) }
        su.addView(br, LinearLayout.LayoutParams(min(k.px(520), (w * k.d).toInt() - k.px(20) - inset[0] - inset[2]), WRAP)); seaUi = su; ui.addView(su, k.flp(FULL, WRAP, B, l = 10, r = 10, b = 14))
        toastV = k.text("", 17f, -1).apply { background = k.plate(INK, 0, 22); setPadding(k.px(20), k.px(11), k.px(20), k.px(11)); gravity = Gravity.CENTER; alpha = 0f }; ui.addView(toastV, k.flp(WRAP, WRAP, T or Gravity.CENTER_HORIZONTAL, l = 20, t = 118, r = 20))
    }
    private fun pickBait(n: String) {
        if (e.line != Line.IDLE) return; val name = mapOf("normal" to "普通餌", "good" to "好餌", "top" to "極品餌").getValue(n)
        if (e.s.baitLeft(n) <= 0) { toast(name + "用完了，可以到商店買"); say(name + "用完了"); return }; e.s.sel = n; save(); sfx(Snd.CLICK); fishingUi(); say(name)
    }

    // ---------- 視窗 ----------
    private var modal: View? = null
    private fun closeModal() { modal?.let { root.removeView(it) }; modal = null }
    /** 回傳標題列（可以再塞東西）與內容欄 */
    private fun open(title: String?, head: (LinearLayout) -> Unit = {}, sub: (LinearLayout) -> Unit = {}, scrolls: Boolean = true, foot: View? = null, body: (LinearLayout) -> Unit) {
        closeModal(); val land = root.width > root.height
        val scrim = FrameLayout(this).apply { setBackgroundColor(0x99082C34.toInt()); setPadding(k.px(14) + inset[0], k.px(14) + inset[1], k.px(14) + inset[2], k.px(14) + inset[3]); setOnClickListener { closeModal() } }
        val card = k.col().apply { background = k.plate(FOAM, 0x8C082C34.toInt(), 28, 7); setPadding(0, 0, 0, k.px(7)); isClickable = true; clipToOutline = true; outlineProvider = object : android.view.ViewOutlineProvider() { override fun getOutline(v: View, o: android.graphics.Outline) { o.setRoundRect(0, 0, v.width, v.height, k.px(28).toFloat()) } } }
        if (title != null) { val r = k.row(); r.setPadding(k.px(20), k.px(14), k.px(14), k.px(10)); r.addView(k.text(title, 24f).apply { isSingleLine = true }); head(r); r.addView(View(this), k.lp(0, 1, 1f)); val x = k.row(Gravity.CENTER).apply { background = k.plate(MIST, 0, 22); contentDescription = "關閉"; addView(k.icon("x", 24f, INK)) }; k.press(x, 0, tap { closeModal() }); r.addView(x, k.lp(44, 44)); card.addView(r, k.lp(FULL, WRAP)) }
        sub(card); val c = k.col(); c.setPadding(k.px(if (title == null) 0 else 18), k.px(if (title == null) 0 else 4), k.px(if (title == null) 0 else 18), k.px(20)); body(c)
        if (scrolls) card.addView(ScrollView(this).apply { addView(c, FrameLayout.LayoutParams(FULL, WRAP)); isVerticalScrollBarEnabled = false; overScrollMode = View.OVER_SCROLL_NEVER }, k.lp(FULL, WRAP, 1f)) else card.addView(c, k.lp(FULL, WRAP, 1f)); foot?.let { card.addView(it, k.lp(FULL, 61, l = 18, t = 12, r = 18, b = 18)) }
        val box = MaxFrame(this, k.px(if (land) 640 else 440)); box.addView(card, FrameLayout.LayoutParams(FULL, WRAP)); scrim.addView(box, FrameLayout.LayoutParams(WRAP, WRAP, Gravity.CENTER)); root.addView(scrim, FrameLayout.LayoutParams(FULL, FULL)); modal = scrim; e.cancel()
        box.translationY = k.px(26).toFloat(); box.scaleX = .96f; box.scaleY = .96f; box.animate().translationY(0f).scaleX(1f).scaleY(1f).setInterpolator(OvershootInterpolator(1.4f)).duration = 220
    }
    private fun button(t: String, alt: Boolean = false, go: () -> Unit) = k.text(t, 21f, if (alt) INK else -1).apply { gravity = Gravity.CENTER; background = if (alt) k.plate(MIST, EDGE, 20, 5) else k.plate(CORAL, CORAL_D, 20, 5); setPadding(0, 0, 0, k.px(5)); k.press(this, 5, go) }
    private fun LinearLayout.big(v: View) = addView(v, k.lp(FULL, 61, t = 12))
    private fun cols(min: Int): Int { val w = min(root.width / k.d - 28 - (inset[0] + inset[2]) / k.d, if (root.width > root.height) 640f else 440f) - 36; return max(3, ((w + 9) / (min + 9)).toInt()) }
    private fun hero(v: ImageView, sp: Species, dark: Boolean = false) { pics.into(v, "hero/${sp.id}.webp", k.px(108)); if (dark) v.setColorFilter(0xFFA9C5C4.toInt(), PorterDuff.Mode.SRC_IN) else v.clearColorFilter() }
    private fun darker(c: Int) = Color.rgb((Color.red(c) * .78f).toInt(), (Color.green(c) * .78f).toInt(), (Color.blue(c) * .78f).toInt())
    private fun cell(sp: Species, name: String, note: String, dark: Boolean, z: Float = 1f): LinearLayout {
        val c = k.col(Gravity.CENTER_HORIZONTAL); c.setPadding(k.px(4), k.px(5), k.px(4), k.px(9)); val i = ImageView(this); i.scaleType = ImageView.ScaleType.FIT_CENTER; i.scaleX = z; i.scaleY = z; hero(i, sp, dark); c.addView(i, k.lp(FULL, 72))
        c.addView(k.text(name, 16f, if (dark) SUB else INK).apply { isSingleLine = true; ellipsize = TextUtils.TruncateAt.END }, k.lp(WRAP, WRAP)); c.addView(k.text(note, 14f, darker(RANK_COL[sp.r])).apply { isSingleLine = true }, k.lp(WRAP, WRAP, t = 2)); return c
    }
    private fun LinearLayout.sel(on: Boolean, dark: Boolean = false) = k.paint(this, k.plate(if (dark) 0xFFEEF3EF.toInt() else 0xFFE4F3EC.toInt(), 0, 18, 0, if (on) SUN else 0))

    override fun caught(sp: Species, msg: String, isNew: Boolean) = open(null, foot = button("好耶！") { sfx(Snd.CLICK); closeModal() }) { b ->
        val f = FrameLayout(this); f.addView(CatchArt(this, sp, pics), FrameLayout.LayoutParams(FULL, WRAP)); if (isNew) f.addView(k.text("新朋友！", 18f).apply { background = k.plate(SUN, 0, 16); setPadding(k.px(14), k.px(5), k.px(14), k.px(5)); rotation = 5f }, k.flp(WRAP, WRAP, Gravity.TOP or Gravity.END, t = 14, r = 14)); b.addView(f, k.lp(FULL, WRAP))
        val r = k.row(); r.addView(k.text(sp.name, 32f)); r.addView(k.text(RANK[sp.r], 16f, -1).apply { background = k.plate(RANK_COL[sp.r], 0, 12); setPadding(k.px(12), k.px(4), k.px(12), k.px(4)) }, k.lp(WRAP, WRAP, l = 10)); b.addView(r, k.lp(FULL, WRAP, l = 18, t = 14, r = 18, b = 6)); b.addView(k.text(sp.fact, 17f), k.lp(FULL, WRAP, l = 18, r = 18)); b.addView(k.text(msg, 16f, SUB), k.lp(FULL, WRAP, l = 18, t = 6, r = 18)); b.setPadding(0, 0, 0, 0)
    }

    private fun openDex() {
        val n = cat.all.count { e.s.found.containsKey(it.id) }; val name = k.text("點一點小魚，認識新朋友", 17f); val fact = k.text("", 16f); var cur: LinearLayout? = null
        open("魚魚圖鑑", head = { it.addView(k.text("$n / ${cat.all.size}", 18f, SUB), k.lp(WRAP, WRAP, l = 10)) }, sub = { c ->
            val bar = k.row(); bar.background = k.plate(MIST, 0, 6); bar.addView(View(this).apply { background = k.plate(SUN, 0, 6) }, k.lp(0, 12, n.toFloat())); bar.addView(View(this), k.lp(0, 12, (cat.all.size - n).toFloat())); c.addView(bar, k.lp(FULL, 12, l = 20, r = 20, b = 10))
            val q = k.col(); q.gravity = Gravity.CENTER_VERTICAL; q.background = k.plate(MIST, 0, 16); q.setPadding(k.px(14), k.px(9), k.px(14), k.px(9)); q.addView(name); q.addView(fact); q.minimumHeight = k.px(70); fact.visibility = View.GONE; c.addView(q, k.lp(FULL, WRAP, l = 18, r = 18, b = 12))
        }) { b ->
            val g = GridBox(this, cols(98), k.px(9)); b.addView(g, k.lp(FULL, WRAP))
            fun add(sp: Species) { val m = e.s.found[sp.id] ?: 0; val c = cell(sp, if (m > 0) sp.name else "？？？", RANK[sp.r] + if (m > 0) " · $m 條" else "", m == 0); c.sel(false, m == 0)
                k.press(c, 0) { if (m == 0) say("還沒遇到這位朋友，去釣釣看吧！") else { cur?.sel(false); cur = c; c.sel(true); name.text = sp.name; fact.text = sp.fact; fact.visibility = View.VISIBLE; say("我是${sp.name}。${sp.fact}") } }; g.addView(c) }
            // 先放看得到的，其餘分批補上，打開才不會頓
            cat.all.take(24).forEach(::add); var i = 24
            g.postDelayed(object : Runnable { override fun run() { if (!g.isAttachedToWindow) return; repeat(4) { cat.all.getOrNull(i++)?.let(::add) }; if (i < cat.all.size) g.postDelayed(this, 16) } }, 260)
        }; say("這是魚魚圖鑑！點一點，認識你的朋友。")
    }

    private fun openMove() {
        val n = e.s.fishes.groupingBy { it.id }.eachCount(); val info = k.text("", 18f, SUB); fun upd() { info.text = "${e.s.inTank(true).size} / ${e.s.cap2}" }; upd()
        open("誰要住寶寶魚缸？", head = { it.addView(info, k.lp(WRAP, WRAP, l = 8)) }, foot = button("選好了") { sfx(Snd.CLICK); closeModal() }) { b ->
            val g = GridBox(this, cols(98), k.px(9)); b.addView(g, k.lp(FULL, WRAP))
            for (f in e.s.fishes.sortedWith(compareByDescending<Fish> { n.getValue(it.id) > 1 }.thenBy { cat.byId.getValue(it.id).index }.thenByDescending { it.g })) { val sp = cat.byId.getValue(f.id); val c = cell(sp, sp.name, if (f.g >= 1) (if (n.getValue(f.id) > 1) "可以配對" else "只有一條") else "還是寶寶", false, max(.4f, .1f + .9f * f.g)); c.sel(f.nursery)
                k.press(c, 0) { val no = e.move(f); if (no != null) { toast(no); say(no) } else { sfx(Snd.CLICK); c.sel(f.nursery); upd(); say(if (f.nursery) sp.name + "搬進來囉！" else sp.name + "回大魚缸了！") } }; g.addView(c) }
        }; say("誰要住進寶寶魚缸呢？選兩條一樣的魚喔！")
    }

    private class Goods(val name: String, val note: String, val price: Int, val icon: String?, val col: Int, val decor: String? = null, val buy: () -> Unit)
    private fun openShop(talk: Boolean, y: Int = 0) {
        val s = e.s; val l = arrayListOf(Goods("好餌", "5 個，稀有魚比較愛吃", 60, "bait", 0xFF5CB848.toInt()) { s.good += 5 }, Goods("極品餌", "5 個，傳說魚也會來", 250, "bait", 0xFFE08A00.toInt()) { s.top += 5 }, Goods("大魚缸變大", "能住 ${s.cap} 條，變成 ${s.cap + 4} 條", 100 + (s.cap - 8) * 25, "grow", SEA) { s.cap += 4 }, Goods("寶寶魚缸變大", "能住 ${s.cap2} 條，變成 ${s.cap2 + 2} 條", 100 + (s.cap2 - 6) * 25, "heart", 0xFFE85A80.toInt()) { s.cap2 += 2 })
        for (d in DECOR) l.add(Goods(d[1], d[2], d[3].toInt(), null, 0, d[0]) { s.decor.add(d[0]) })
        open("商店", head = { h -> val p = k.row(); p.background = k.plate(MIST, 0, 18); p.setPadding(k.px(8), 0, k.px(13), 0); p.addView(k.icon("coin", 25f, 0)); p.addView(k.text("${s.coins}", 18f), k.lp(WRAP, WRAP, l = 6)); h.addView(p, k.lp(WRAP, 36, l = 10)) }) { b ->
            for ((i, q) in l.withIndex()) {
                if (i > 0) b.addView(View(this).apply { setBackgroundColor(MIST) }, k.lp(FULL, 2)); val r = k.row(); val pic = FrameLayout(this); pic.background = k.plate(0xFFD3ECE4.toInt(), 0, 16)
                if (q.icon != null) pic.addView(k.icon(q.icon, 34f, q.col), k.flp(34, 34, Gravity.CENTER)) else { val v = ImageView(this); pics.into(v, if (q.decor == "plant") "scene/p_decor0.webp" else "scene/d_${q.decor}.webp", k.px(60)); pic.addView(v, k.flp(52, 52, Gravity.CENTER)) }
                r.addView(pic, k.lp(60, 60)); val t = k.col(); t.addView(k.text(q.name, 19f)); t.addView(k.text(q.note, 15f, SUB), k.lp(WRAP, WRAP, t = 2)); r.addView(t, k.lp(0, WRAP, 1f, l = 12, r = 8))
                val own = q.decor != null && q.decor in s.decor; val poor = !own && s.coins < q.price
                if (own) r.addView(k.text("已擁有", 16f, SEA_D).apply { gravity = Gravity.CENTER }, k.lp(88, 46)) else { val buy = k.row(Gravity.CENTER); buy.background = if (poor) k.plate(MIST, EDGE, 16, 4) else k.plate(SUN, SUN_D, 16, 4); buy.setPadding(0, 0, 0, k.px(4)); buy.addView(k.icon("coin", 22f, 0)); buy.addView(k.text("${q.price}", 18f, if (poor) SUB else INK), k.lp(WRAP, WRAP, l = 4))
                    k.press(buy, 4) { if (s.coins < q.price) { toast("金幣還差 ${q.price - s.coins} 枚，餵魚可以賺金幣"); say("金幣不夠喔，餵小魚可以賺金幣！") } else { s.coins -= q.price; q.buy(); save(); sfx(Snd.COIN); say("買好了！謝謝你！"); hud(); fishingUi(); openShop(false, (b.parent as View).scrollY) } }; r.addView(buy, k.lp(88, 50)) }
                b.addView(r, k.lp(FULL, WRAP, t = 9, b = 9))
            }
            if (y > 0) b.post { (b.parent as? View)?.scrollTo(0, y) }
        }; if (talk) say("這裡可以買魚餌和裝飾喔！")
    }

    private fun openSettings() = open("設定") { b ->
        fun sw(ic: String, n: String, on: () -> Boolean, go: () -> Unit) { val r = k.row(); r.addView(k.icon(ic, 30f, SEA_D)); r.addView(k.text(n, 20f), k.lp(0, WRAP, 1f, l = 14)); val t = FrameLayout(this); val dot = View(this).apply { background = k.plate(-1, 0, 14) }; t.addView(dot, k.flp(28, 28, Gravity.CENTER_VERTICAL, l = 4)); fun up(a: Boolean) { t.background = k.plate(if (on()) GREEN else EDGE, 0, 18); dot.animate().translationX(if (on()) k.px(26).toFloat() else 0f).duration = if (a) 150 else 0 }; up(false); r.addView(t, k.lp(62, 36)); k.press(r, 0) { go(); up(true) }; b.addView(r, k.lp(FULL, 66)) }
        sw("sound", "音樂和音效", { !e.s.mute }) { e.s.mute = !e.s.mute; synth.mute = e.s.mute; save() }; b.addView(View(this).apply { setBackgroundColor(MIST) }, k.lp(FULL, 2))
        sw("voice", "說話聲音", { !e.s.voiceOff }) { e.s.voiceOff = !e.s.voiceOff; save(); voice.on = !e.s.voiceOff; if (e.s.voiceOff) voice.hush() else say("語音開啟囉！") }
    }

    private fun openGames() {
        open("來玩遊戲") { b -> fun pick(ic: String, n: String, t: String, c: Int, c2: Int, go: () -> Unit) { val r = k.row(); r.background = k.plate(c, c2, 22, 6); r.setPadding(k.px(16), k.px(14), k.px(16), k.px(20)); r.addView(k.icon(ic, 50f, -1)); val q = k.col(); q.addView(k.text(n, 23f, -1)); q.addView(k.text(t, 16f, -1), k.lp(WRAP, WRAP, t = 2)); r.addView(q, k.lp(0, WRAP, 1f, l = 16)); k.press(r, 6, go); b.addView(r, k.lp(FULL, WRAP, t = 12)) }
            pick("fish", "餵餵小魚", "看小魚想吃什麼，拖給牠", SEA, SEA_D) { e.startFeed() }; pick("cards", "翻牌配對", "找出兩條一樣的小魚", 0xFFEF8A1F.toInt(), 0xFFB45F06.toInt()) { openMem(); say("翻開兩張牌，找出一樣的小魚！") } }; say("想玩哪一個遊戲呢？")
    }
    private fun stars(n: Int, s: Int) = k.row(Gravity.CENTER).apply { for (i in 0..2) addView(k.icon("star", s.toFloat(), if (i < n) SUN else EDGE), k.lp(s, s, l = 3, r = 3)) }
    override fun feedOver(score: Int, stars: Int, coins: Int, best: Boolean, combo: Int) = open("時間到！") { b ->
        b.addView(stars(stars, 54), k.lp(FULL, WRAP)); val r = k.row(Gravity.CENTER or Gravity.BOTTOM); r.addView(k.text("$score", 38f)); r.addView(k.text("分", 18f), k.lp(WRAP, WRAP, l = 6, b = 5)); b.addView(r, k.lp(FULL, WRAP, t = 8)); b.addView(k.text("最多連續答對 $combo 次\n得到 $coins 枚金幣" + if (best) "\n打破自己的紀錄！" else "", 18f).apply { gravity = Gravity.CENTER }, k.lp(FULL, WRAP, t = 4))
        b.big(button("再玩一次") { e.startFeed() }); b.big(button("回水族箱", true) { sfx(Snd.CLICK); closeModal() })
    }

    private fun openMem(): Unit = open("翻牌配對") { b ->
        val info = FrameLayout(this); fun note(s: String, st: Int = 0) { info.removeAllViews(); val c = k.col(Gravity.CENTER_HORIZONTAL); if (st > 0) c.addView(stars(st, 38)); c.addView(k.text(s, 18f).apply { gravity = Gravity.CENTER }); info.addView(c, FrameLayout.LayoutParams(FULL, WRAP)) }; note("找出一樣的小魚"); b.addView(info, k.lp(FULL, WRAP))
        val f = e.s.found; val pick = (cat.all.filter { f.containsKey(it.id) }.shuffled() + cat.all.filter { !f.containsKey(it.id) && it.r <= 2 }.shuffled()).take(6); val g = GridBox(this, if (root.width > root.height) 6 else 4, k.px(8)); b.addView(g, k.lp(FULL, WRAP, t = 10))
        class Card(val sp: Species, val v: SquareFrame, val q: View, val i: ImageView) { var up = false; fun flip(u: Boolean) { up = u; v.animate().scaleX(0f).setDuration(90).withEndAction { q.visibility = if (u) View.GONE else View.VISIBLE; i.visibility = if (u) View.VISIBLE else View.INVISIBLE; v.background = if (u) k.plate(0xFFE2F4EC.toInt(), EDGE, 16, 4) else k.plate(SEA, SEA_D, 16, 4); v.animate().scaleX(1f).duration = 90 } } }
        var first: Card? = null; var lock = false; var moves = 0; var left = 6
        for (sp in (pick + pick).shuffled()) {
            val v = SquareFrame(this); v.background = k.plate(SEA, SEA_D, 16, 4); val q = k.icon("fish", 34f, 0xC0FFFFFF.toInt()); val i = ImageView(this); i.visibility = View.INVISIBLE; hero(i, sp); v.addView(q, k.flp(34, 34, Gravity.CENTER, b = 4)); v.addView(i, k.flp(FULL, FULL, Gravity.CENTER, l = 4, t = 4, r = 4, b = 8)); val c = Card(sp, v, q, i)
            k.press(v, 0) {
                if (lock || c.up) return@press; c.flip(true); sfx(Snd.CLICK); say(sp.name); val a = first; if (a == null) { first = c; return@press }; first = null; moves++; note("翻了 $moves 次")
                if (a.sp === sp) { sfx(Snd.COIN); main.postDelayed({ for (z in listOf(a, c)) z.v.background = k.plate(0xFFFFEAA8.toInt(), SUN_D, 16, 4) }, 200)
                    if (--left == 0) { val st = if (moves <= 8) 3 else if (moves <= 12) 2 else 1; e.s.coins += st * 10; save(); hud(); sfx(Snd.CATCH, st + 1f); note("全部找到了，得到 ${st * 10} 枚金幣", st); say("太棒了！你只用了${moves}次，全部找到了！") } else main.postDelayed({ if (left > 0) say("配對成功！", true) }, 700)
                } else { lock = true; main.postDelayed({ a.flip(false); c.flip(false); lock = false }, 1000) }
            }; g.addView(v)
        }; b.big(button("重新洗牌") { sfx(Snd.CLICK); openMem() })
    }

    companion object {
        private val TIPS = arrayOf("小朋友，點一點水裡，可以餵小魚吃飯喔！", "按釣魚，可以釣到新的朋友！", "吃飽的小魚會長大喔！", "集滿八顆幸運星，就會遇到很稀有的魚喔！", "點一點小魚，聽聽牠在說什麼！", "寶寶魚缸裡，可以讓小魚生寶寶喔！")
        private val DECOR = arrayOf(arrayOf("castle", "水底城堡", "小魚的豪宅", "150"), arrayOf("wreck", "沉船殘骸", "海盜遺留的老船", "300"), arrayOf("chest", "寶箱", "會冒泡的寶藏", "200"), arrayOf("statue", "神殿遺跡", "古老的石柱", "250"), arrayOf("plant", "大水草叢", "茂密的水草", "80"))
    }
}
