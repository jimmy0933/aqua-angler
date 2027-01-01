package com.jimmy0933.aquaangler

import java.util.Calendar
import kotlin.math.*
import kotlin.random.Random

fun clamp(v: Float, a: Float, b: Float) = if (v < a) a else if (v > b) b else v
fun rnd(a: Float, b: Float) = a + Random.nextFloat() * (b - a)
fun chance(p: Float) = Random.nextFloat() < p

enum class Snd { BUBBLE, SPLASH, DROP, COIN, BITE, FAIL, CHIME, CATCH, CLICK }
enum class Tod(val label: String) { DAWN("清晨"), DAY("白天"), DUSK("黃昏"), NIGHT("夜晚") }
enum class Wx(val label: String) { CLEAR("晴天"), CLOUD("多雲"), RAIN("下雨") }
enum class Line { IDLE, CAST, WAIT, BITE }

/** 引擎往外的通知：介面、聲音、存檔 */
interface Host {
    fun say(t: String, low: Boolean = false)
    fun sfx(s: Snd, v: Float = 1f)
    fun toast(t: String)
    fun save()
    fun hud()
    fun fishingUi()
    fun caught(sp: Species, msg: String, isNew: Boolean)
    fun feedOver(score: Int, stars: Int, coins: Int, best: Boolean, combo: Int)
    fun feedStart()
}

class Ent(val f: Fish, val sp: Species) {
    var vg = f.g; var x = 0f; var y = 0f; val z = Random.nextFloat(); var vx = 0f; var vy = 0f
    var dir = if (chance(.5f)) -1 else 1
    var yaw = if (dir > 0) 0f else -PI.toFloat(); var yawV = 0f
    val lean = rnd(-.34f, .34f)
    var ang = 0f; var tx = 0f; var ty = 0f; var tm = 0f; var full = 0f; var fedAt = -999f; var ph = rnd(0f, 90f)
    val sc = rnd(.94f, 1.1f); var sw = 1f; val sv = rnd(.85f, 1.15f); var lbl = 0f
    var want = -1; var wantT = 0f; var next = 0f; var shake = 0f; var guest = false; var mate = 0f; var side = 0f
    val face = Face(); val stroke = Stroke(sp)
    var act = Act.SWIM; var actT = rnd(1f, 6f); var buddy: Ent? = null
    var cam = 0f            // 轉向鏡頭的程度
    var greet = 0f          // 被摸到，正在打招呼
    var duck = 0f           // 烏龜縮頭
    var nose = 0f           // 低頭啄沙子
    var hover = 0f          // 停在原地、靠胸鰭撥水的程度
    var pec = rnd(0f, 9f); var wig = 0f
}
class Food(var x: Float, var y: Float) { val k = Random.nextFloat(); var age = 0f }
class Bub(var x: Float, var y: Float, val r: Float, val v: Float, val heart: Boolean = false) { val ph = rnd(0f, 9f) }
class Txt(var x: Float, var y: Float, val s: String, val col: Int, var t: Float) { val t0 = t }
class Drop(var x: Float, var y: Float, var vx: Float, var vy: Float, val r: Float)
class Wild(val sp: Species, var x: Float, var y: Float, val d: Int, val v: Float, val k: Float) { var ph = rnd(0f, 90f); val face = Face(); val stroke = Stroke(sp) }
class Jelly(var x: Float, val y: Float, val r: Float, val col: Int) { val ph = rnd(0f, 9f) }
class Dust(var x: Float, var y: Float, val r: Float, val v: Float) { val ph = rnd(0f, 9f) }

/** 遊戲規則與所有會動的東西。座標單位是 dp，只在 UI 執行緒使用 */
class Engine(val cat: Catalog, var s: Save, val host: Host) {
    var W = 0f; var H = 0f; var top = 0f; var T = 0f
    var floor = 0f; var fs = 100f; var scale = 1f; var u = 1f; var k = 1f
    var nursery = false; var fishing = false
    val ents = ArrayList<Ent>(); val foods = ArrayList<Food>(); val bubbles = ArrayList<Bub>(); val floats = ArrayList<Txt>()
    val drops = ArrayList<Drop>(); val wilds = ArrayList<Wild>(); val dust = ArrayList<Dust>(); val jellies = ArrayList<Jelly>()
    var tod = Tod.DAY; var wx = Wx.CLEAR
    private var airT = 0f; private var breedT = 40f; private var chestT = 2f; private var nurseT = 0f

    fun resize(w: Float, h: Float, inset: Float) {
        val first = W == 0f
        W = w; H = h; top = inset
        floor = h - max(130f, h * .21f); fs = clamp(h * .33f, 150f, 330f); scale = clamp(min(w / 400, h / 640), .85f, 1.7f)
        u = max(min(w / 480, h / 620), w / 800); k = min(u, h / 560) * 480 / 430
        dust.clear(); repeat(60) { dust.add(Dust(rnd(0f, w), rnd(0f, h), rnd(.5f, 1.7f), rnd(2f, 7f))) }
        if (first) rebuild() else {
            for (e in ents) { e.x = clamp(e.x, 20f, w - 20); e.y = clamp(e.y, topY(), floor); pick(e) }
            if (fishing) { initWilds(); if (line != Line.IDLE) { line = Line.IDLE; host.fishingUi() } }
        }
    }

    /** 場景設計座標（寬 480 的比例）換成螢幕 x */
    fun sx(f: Float) = W / 2 + (f - .5f) * 480 * u
    fun sizeOf(e: Ent) = max(17f, e.sp.adult * scale * e.sc * (.1f + .9f * e.vg) * (.8f + .34f * e.z))
    fun topY() = top + if (feed.on) 150f else if (nursery) 172f else 120f

    private fun mk(f: Fish): Ent = Ent(f, cat.byId.getValue(f.id)).also { it.x = rnd(50f, max(60f, W - 50)); it.y = rnd(topY(), max(topY() + 30, floor - 40)); it.ph = rnd(0f, 90f) }
    fun rebuild() { if (W == 0f) return; ents.clear(); s.inTank(nursery).forEach { ents.add(mk(it)) } }
    private fun pick(e: Ent) {
        val lo = if (e.sp.turtle) H * .36f else topY() + 14
        e.tx = rnd(40f, W - 40); e.ty = rnd(lo, max(lo + 20, floor + if (e.sp.turtle) 26 else 4)); e.tm = rnd(2.5f, 7f)
    }
    /** 決定接下來做什麼 */
    private fun decide(e: Ent) {
        e.act = Act.SWIM; e.buddy = null; e.actT = rnd(4f, 10f); pick(e); if (feed.on || e.mate > 0) return
        val pals = ents.filter { it !== e && it.buddy !== e && it.act != Act.REST }; val q = Random.nextFloat()
        when {
            q < .15f -> { e.act = Act.REST; e.actT = rnd(3f, 6.5f); if (chance(.5f)) e.face.feel(Mood.SLEEPY, e.actT, Mood.CALM); if (chance(.35f)) e.face.yawn() }
            q < .29f -> { e.act = Act.CURIOUS; e.actT = rnd(3f, 5f); if (chance(.4f)) e.face.feel(Mood.HAPPY, 2f) }
            q < .41f -> { e.act = Act.NIBBLE; e.actT = rnd(5f, 9f); e.tx = clamp(e.x + rnd(-120f, 120f), 50f, max(51f, W - 50)); e.ty = floor + 6 + e.z * 14 }
            q < .57f && pals.isNotEmpty() -> { e.act = Act.FOLLOW; e.actT = rnd(5f, 10f); e.buddy = (pals.filter { it.sp === e.sp }.ifEmpty { pals }).random() }
            q < .65f && pals.isNotEmpty() && !e.sp.turtle -> { val b = pals.random(); e.act = Act.PLAY; e.actT = rnd(2.5f, 4f); e.buddy = b; e.face.feel(Mood.EXCITED, e.actT, Mood.HAPPY, 1.6f); b.act = Act.SWIM; b.buddy = null; pick(b); b.actT = e.actT; b.face.feel(Mood.EXCITED, e.actT, Mood.HAPPY, 1.6f) }
        }
    }
    /** 被小朋友摸到：烏龜先縮頭再探出來，魚轉過來笑著扭一扭 */
    private fun poke(e: Ent) {
        e.greet = 2.8f; e.face.talk = 2.6f; e.act = Act.SWIM; e.buddy = null; e.actT = 3f
        if (e.sp.turtle) e.face.feel(Mood.SURPRISED, .7f, Mood.HAPPY, 2.2f) else { e.wig = 1f; e.face.feel(Mood.HAPPY, 2.8f) }
        repeat(3) { bubbles.add(Bub(e.x + e.dir * sizeOf(e) * .3f, e.y, rnd(2f, 4.5f), rnd(35f, 70f))) }
    }
    fun float(x: Float, y: Float, t: String, col: Int = -1, d: Float = 1.4f) { floats.add(Txt(x, y, t, col, d)) }
    fun babyName(e: Ent) = e.sp.name + if (e.f.g < 1) "寶寶" else ""

    private fun eat(e: Ent) {
        val g = if (nursery) 1 else e.sp.r + 1
        e.full = if (nursery) rnd(8f, 14f) else rnd(25f, 40f); e.fedAt = T; s.coins += g; e.face.chew = 1.1f; e.face.feel(Mood.EXCITED, .9f, Mood.HAPPY, 2.4f); e.wig = .6f
        float(e.x, e.y - 18, "+$g", GOLD); host.sfx(Snd.COIN); if (chance(.3f)) host.say("好好吃！", true)
        if (e.f.g < 1) {
            e.f.g = min(1f, e.f.g + .1f); if (e.f.g > .995f) e.f.g = 1f
            if (e.f.g >= 1) { float(e.x, e.y - 44, "長大了！", 0xFFAEF5C0.toInt(), 2.2f); host.sfx(Snd.CHIME); host.say(e.sp.name + "長大了！好棒喔！") }
        }
        if (nursery) addLove(e)
        host.hud(); host.save()
    }

    private fun stepEnts(dt: Float) {
        for (e in ents) {
            e.tm -= dt; e.full -= dt; e.lbl -= dt; e.shake -= dt; e.vg += (e.f.g - e.vg) * min(1f, dt * 2.5f)
            val L = sizeOf(e); var tg: Food? = null
            if (e.full <= 0) tg = foods.minByOrNull { hypot(it.x - e.x, it.y - e.y) }
            var tx = e.tx; var ty = e.ty; val base = e.sp.spd * scale * .8f
            e.actT -= dt; e.greet -= dt; e.wig = max(0f, e.wig - dt * .7f)
            if (e.want < 0 && e.greet <= 0 && e.actT <= 0) decide(e)
            val busy = tg != null || e.mate > 0; e.stroke.step(dt, busy)
            var sp = base * e.sv * e.stroke.thr; var cam = 0f; var nose = 0f
            if (tg != null) {
                // 靠牆或落到砂底的飼料，游到最近搆得到的地方就能吃
                val m = min(L * .5f, W * .3f); tx = clamp(tg.x, m, W - m); ty = clamp(tg.y, topY(), floor + 44); sp = max(sp * 2.2f, 62 * scale)
                val near = hypot(tx - e.x, ty - e.y); sp *= clamp(near / 70, .4f, 1f)
                if (near < max(16f, L * .42f + 6)) { foods.remove(tg); eat(e) }
            } else if (e.mate > 0) { tx = W * .5f + e.side * L * .55f; ty = floor + 16 * u - 60 * k; sp *= 1.8f; e.mate -= dt }
            else if (e.greet > 0) { sp *= .12f; cam = 1f }
            else {
                val b = e.buddy; val near = hypot(tx - e.x, ty - e.y)
                when {
                    b != null && b in ents -> { // 跟在後面一點；追著玩就快很多
                        val play = e.act == Act.PLAY; tx = b.x - b.dir * (sizeOf(b) + L) * .45f; ty = b.y + (e.z - .5f) * 50
                        sp = if (play) max(sp * 2f, 50 * scale) else max(sp, hypot(b.vx, b.vy) * 1.15f) * clamp(hypot(tx - e.x, ty - e.y) / 50, .25f, 1.25f)
                    }
                    e.act == Act.REST -> sp *= .1f
                    e.act == Act.CURIOUS -> { sp *= .22f; cam = 1f }
                    e.act == Act.NIBBLE -> if (near < 18 || e.y > floor - 4 && near < 40) { sp *= .08f; nose = 1f; if (e.face.chew <= 0 && chance(dt * 1.6f)) e.face.chew = .6f }
                    e.tm <= 0 || near < 14 -> pick(e)
                }
                if (ents.any { it.act == Act.PLAY && it.buddy === e }) sp *= 1.9f
            }
            val dx = tx - e.x; val dy = ty - e.y; val d = max(.01f, hypot(dx, dy)); var vx = dx / d * sp; var vy = dy / d * sp * if (tg != null) 1f else .7f
            for (o in ents) {
                if (o === e) continue
                val ox = e.x - o.x; val oy = (e.y - o.y) * 1.4f; val od = hypot(ox, oy); val md = (L + sizeOf(o)) * .42f
                if (od < md && od > .01f) { val q = sp * .6f * (1 - od / md); vx += ox / od * q; vy += oy / od * q }
            }
            val kk = min(1f, dt * if (tg != null) 4.5f else 1.8f); e.vx += (vx - e.vx) * kk; e.vy += (vy - e.vy) * kk; e.x += e.vx * dt; e.y += e.vy * dt
            val m = min(L * .5f, W * .3f)
            if (e.x < m) { e.x = m; e.vx = abs(e.vx) }; if (e.x > W - m) { e.x = W - m; e.vx = -abs(e.vx) }
            val yt = topY(); val yb = if (tg != null) floor + 44 else floor + (if (e.sp.turtle) 34 else 12) + e.z * 16
            if (e.y < yt) { e.y = yt; e.vy = abs(e.vy) }; if (e.y > yb) { e.y = yb; e.vy = -abs(e.vy) * .5f }
            val mv = hypot(e.vx, e.vy) / base
            if (abs(e.vx) > 5 && cam == 0f) e.dir = if (e.vx > 0) 1 else -1
            // 轉身：真的繞過去，身體跟著彎
            e.cam += (cam - e.cam) * min(1f, dt * 2.5f); e.nose += (nose - e.nose) * min(1f, dt * 4)
            val goal = if (e.dir > 0) -.85f * e.cam else -PI.toFloat() + .85f * e.cam; val want = clamp((goal - e.yaw) * 7f, -6.5f, 6.5f)
            e.yawV += (want - e.yawV) * min(1f, dt * 12); e.yaw = clamp(e.yaw + e.yawV * dt, -PI.toFloat() - .05f, .05f)
            val tilt = clamp(atan2(e.vy, max(abs(e.vx), 14f)), -.45f, .45f) + e.nose * (.5f + .1f * sin(T * 7)); e.ang += (-tilt * e.dir - e.ang) * min(1f, dt * 5)
            // 出力和轉身時尾巴擺得大，滑行時幾乎不動；停著時改用胸鰭撥水
            val go = min(1.3f, mv); val sw = (.22f + go * .75f) * (.15f + .85f * e.stroke.beat) + min(.5f, abs(e.yawV) * .14f) + e.wig * .6f
            e.sw += (sw - e.sw) * min(1f, dt * 7)
            e.ph += dt * (.35f + min(2f, mv) * (.45f + .6f * e.stroke.beat) + e.wig * 1.6f) * waveRate(e.sp, L)
            e.hover += (clamp(1.15f - mv * 1.1f, 0f, 1f) - e.hover) * min(1f, dt * 3); e.pec += dt * (2.5f + e.hover * 4 + e.wig * 8)
            e.duck += ((if (e.sp.turtle && e.greet > 2.1f) 1f else 0f) - e.duck) * min(1f, dt * if (e.greet > 2.1f) 14f else 3f)
            look(e, tg, dt)
        }
        var i = 0
        while (i < foods.size) { val f = foods[i]; f.y = min(floor + 22 + f.k * 20, f.y + 26 * dt); f.x += sin(T * 2 + f.k * 9) * 5 * dt; f.age += dt; if (f.age >= 30) foods.removeAt(i) else i++ }
        airT -= dt
        if (airT <= 0) { airT = rnd(.18f, .5f); if (chance(.2f)) host.sfx(Snd.BUBBLE, .25f); bubbles.add(Bub(W * .93f + rnd(-3f, 3f), floor + 20, rnd(1.4f, 4.6f), rnd(40f, 80f))) }
        if (!nursery && "chest" in s.decor) {
            chestT -= dt
            if (chestT <= 0) { chestT = rnd(2.5f, 5.5f); repeat(4) { bubbles.add(Bub(sx(.6f) + rnd(-8f, 8f), floor + (H - floor) * .34f - 40, rnd(1.6f, 4f), rnd(35f, 70f))) }; host.sfx(Snd.BUBBLE, .5f) }
        }
        breedT -= dt; if (breedT <= 0) { breedT = rnd(45f, 75f); if (!feed.on && !nursery) tryBreed() }
        if (nursery) stepNursery(dt)
    }

    /** 眼睛看哪裡：食物、手上的飼料、朋友、小朋友，都沒有就隨便看 */
    private fun look(e: Ent, tg: Food?, dt: Float) {
        val f = e.face; val b = e.buddy; val c = tg ?: foods.minByOrNull { hypot(it.x - e.x, it.y - e.y) }?.takeIf { hypot(it.x - e.x, it.y - e.y) < 130 }
        if (tg != null) {
            if (f.mood != Mood.EXCITED && f.chew <= 0) f.feel(Mood.EXCITED, .5f)
            if (hypot(tg.x - e.x, tg.y - e.y) < sizeOf(e) * .5f + 34) f.feel(Mood.SURPRISED, .25f) // 張大嘴準備吃
        }
        when {
            e.want >= 0 && feed.drag >= 0 -> f.stepToward(dt, feed.dx - e.x, feed.dy - e.y, e.yaw)
            c != null -> f.stepToward(dt, c.x - e.x, c.y - e.y, e.yaw)
            e.greet > 0 || e.cam > .5f -> f.step(dt, .5f, .05f)
            e.nose > .4f -> f.step(dt, .5f, -.7f)
            b != null -> f.stepToward(dt, b.x - e.x, b.y - e.y, e.yaw)
            else -> f.step(dt, Float.NaN, 0f)
        }
    }

    fun waveRate(sp: Species, L: Float) = if (sp.turtle) 1f else 5.4f - clamp(L, 30f, 140f) * .018f

    private fun stepCommon(dt: Float, y0: Float) {
        var i = 0
        while (i < bubbles.size) { val b = bubbles[i]; b.y -= b.v * dt; b.x += sin(T * 3 + b.ph) * 10 * dt; if (b.y <= y0 + 4) bubbles.removeAt(i) else i++ }
        for (d in dust) { d.y -= d.v * dt * .5f; d.x += sin(T * .4f + d.ph) * 3 * dt; if (d.y < y0) { d.y = H; d.x = rnd(0f, W) } }
        for (f in floats) { f.t -= dt; f.y -= 24 * dt }; floats.removeAll { it.t <= 0 }
    }

    private fun tryBreed() {
        val ok = ents.filter { !it.guest && it.f.g >= 1 && T - it.fedAt < 120 }.groupBy { it.sp }.filter { it.value.size >= 2 }
        if (ok.isEmpty() || s.inTank(false).size >= s.cap) return
        val sp = ok.keys.random(); if (!chance(Rules.BREED[sp.r])) return
        val p = ok.getValue(sp)[0]; val nf = Fish(sp.id, .25f); s.fishes.add(nf); ents.add(mk(nf).also { it.x = p.x; it.y = p.y })
        float(p.x, p.y - 30, "寶寶誕生！", PINK, 2.6f); host.toast(sp.name + "生了小寶寶！"); host.sfx(Snd.CHIME); host.say(sp.name + "生寶寶了！好可愛！"); host.hud(); host.save()
    }

    // ---------- 寶寶魚缸 ----------
    private class Mating(val sp: Species, val a: Ent, val b: Ent, var t: Float)
    private var mating: Mating? = null
    val nestX get() = W * .5f
    val nestY get() = floor + 16 * u
    fun adults(sp: Species) = ents.filter { !it.guest && it.sp === sp && it.f.g >= 1 }
    fun room() = s.cap2 - s.inTank(true).size - s.eggs.sumOf { it.n }

    private fun addLove(e: Ent) {
        if (e.f.g < 1 || adults(e.sp).size < 2) return
        val need = Rules.LOVE[e.sp.r]; val v = min(need, (s.love[e.sp.id] ?: 0) + 1); s.love[e.sp.id] = v
        repeat(3) { bubbles.add(Bub(e.x + rnd(-12f, 12f), e.y - 14, rnd(6f, 10f), rnd(30f, 55f), true)) }
        if (v >= need) { host.sfx(Snd.CHIME); host.say(e.sp.name + "的愛心集滿了！要下蛋囉！") }
    }

    private fun stepNursery(dt: Float) {
        mating?.let { m ->
            m.t -= dt
            if (m.t <= 0) {
                mating = null; m.a.mate = 0f; m.b.mate = 0f
                if (m.a in ents && m.b in ents && room() > 0) {
                    val n = min(room(), if (m.sp.r >= 3) 1 else 1 + Random.nextInt(3)); s.love[m.sp.id] = 0
                    s.eggs.add(Egg(m.sp.id, n, System.currentTimeMillis() + Rules.HATCH)); host.save(); host.sfx(Snd.CATCH, 1f)
                    host.toast("下蛋了！等一下就會孵出來"); host.say("哇，有${n}顆蛋！我們一起等寶寶出來！")
                }
            }
        }
        nurseT -= dt; if (nurseT > 0) return; nurseT = .5f
        val now = System.currentTimeMillis()
        for (g in s.eggs.filter { now >= it.at }) {
            s.eggs.remove(g); val sp = cat.byId.getValue(g.id)
            repeat(g.n) { val nf = Fish(g.id, .2f, true); s.fishes.add(nf); ents.add(mk(nf).also { it.x = nestX + rnd(-30f, 30f); it.y = nestY - 34 * k }) }
            repeat(10) { bubbles.add(Bub(nestX + rnd(-40f, 40f), nestY - 20, rnd(4f, 9f), rnd(40f, 90f), it % 2 == 1)) }
            host.save(); host.sfx(Snd.CATCH, 2f); float(nestX, nestY - 90 * k, "寶寶出生了！", -1, 2.8f); host.say(sp.name + "寶寶出生了！有${g.n}隻，好可愛！快餵牠們吃飯！")
        }
        if (mating == null && !feed.on && s.eggs.size < 3) for (id in s.love.keys.toList()) {
            val sp = cat.byId[id] ?: continue; if ((s.love[id] ?: 0) < Rules.LOVE[sp.r]) continue
            val p = adults(sp); if (p.size < 2) continue; if (room() <= 0) break
            p[0].side = -1f; p[1].side = 1f; p[0].mate = 5f; p[1].mate = 5f; mating = Mating(sp, p[0], p[1], 3.5f); break
        }
        host.hud()
    }

    fun nurseHint(): String {
        val l = s.inTank(true); val same = l.groupBy { it.id }.values
        return when {
            s.eggs.isNotEmpty() -> "蛋在貝殼裡，再等一下下"
            room() <= 0 -> "住滿了，請幾條魚搬回大魚缸"
            same.any { g -> g.count { it.g >= 1 } > 1 } -> "餵飽一樣的兩條魚，愛心集滿就會下蛋"
            same.any { it.size > 1 } -> "牠們還小，多餵幾次就會長大"
            l.isNotEmpty() -> "還要再一條一樣的魚來作伴"
            else -> "按「選魚」，請兩條一樣的魚住進來"
        }
    }

    fun setTank(n: Boolean, quiet: Boolean = false) {
        if (n == nursery) return
        nursery = n; mating = null; foods.clear(); bubbles.clear(); floats.clear(); rebuild(); host.hud()
        if (!quiet) host.say(if (n) "這裡是寶寶魚缸！請兩條一樣的大魚住進來，餵飽牠們，就會生小魚喔！" else "這裡是大魚缸！")
    }

    /** 回傳 null 表示搬好了，否則是不能搬的原因 */
    fun move(f: Fish): String? {
        if (!f.nursery && room() <= 0) return "寶寶魚缸住滿了"
        if (f.nursery && s.inTank(false).size >= s.cap) return "大魚缸住滿了，可以到商店變大"
        f.nursery = !f.nursery; mating = null; host.save(); rebuild(); host.hud(); return null
    }

    // ---------- 釣魚 ----------
    var line = Line.IDLE; var lx = 0f; var hy = 0f; private var ty = 0f; private var dep = 0f; private var tm = 0f
    var hooked: Species? = null; var p = 0f; private var pd = 1; var zc = 0f; var zw = 0f; var bt = 0f; private var tries = 2; var bait = "normal"; private var spd = 0f
    var wx0 = 0f; var wy = 0f; var wph = 0f; var wd = 1
    var pulling = false; var pullDy = 0f; private var gx = 0f; private var gy = 0f; private var gDone = false
    val boatX get() = W * .2f
    val boatY get() = fs + sin(T * 1.3f) * 2.6f
    val boatA get() = sin(T * 1.1f) * .022f
    fun tipX() = boatX + 84 * k * cos(boatA) + 92 * k * sin(boatA)
    fun tipY() = boatY - 106 * k + 84 * k * boatA
    fun wildSize(sp: Species) = sp.adult * scale * .95f

    private fun rollEnv() {
        val h = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
        tod = when (h) { in 5..6 -> Tod.DAWN; in 7..16 -> Tod.DAY; in 17..18 -> Tod.DUSK; else -> Tod.NIGHT }
        val r = Random.nextFloat(); wx = if (r < .5f) Wx.CLEAR else if (r < .8f) Wx.CLOUD else Wx.RAIN
    }
    private fun envTip(): String {
        val n = ArrayList<String>(); if (tod == Tod.NIGHT) n.add("發光的魚"); if (wx == Wx.RAIN) n.add("烏龜和河豚"); if (tod == Tod.DAWN) n.add("小小魚")
        return if (n.isEmpty()) "今天很適合釣魚！" else n.joinToString("、") + "比較容易出現！"
    }

    fun cast(x: Float, dist: Float) {
        if (line != Line.IDLE) return
        if (s.sel != "normal" && s.baitLeft(s.sel) <= 0) s.sel = "normal"
        if (s.sel == "good") s.good-- else if (s.sel == "top") s.top--
        bait = s.sel; host.save()
        val maxD = floor - fs - 10; lx = clamp(x, max(W * .3f, tipX() - 10), W * .88f); hy = fs
        val d = clamp(dist * 1.25f, min(60f, maxD), maxD); ty = fs + d; dep = clamp((d - 60) / max(1f, maxD - 60), 0f, 1f)
        host.sfx(Snd.SPLASH); splash(lx, fs); host.say("放線囉！耐心等一等喔。"); line = Line.CAST; host.fishingUi()
    }

    fun pull() {
        when (line) {
            Line.CAST, Line.WAIT -> { line = Line.IDLE; host.toast("太早拉囉，魚被嚇跑了"); host.say("太早了，要等魚咬鉤才能拉喔！") }
            Line.BITE ->
                if (abs(p - zc) <= zw / 2 + .02f) finish()
                else if (--tries > 0) { zw = min(.6f, zw * 1.35f); zc = clamp(zc, zw / 2, 1 - zw / 2); bt = 0f; host.sfx(Snd.FAIL); host.toast("差一點點！再試一次！"); host.say("差一點點！等到綠色的時候，再往上滑！") }
                else { line = Line.IDLE; host.sfx(Snd.FAIL); host.toast("魚掙脫了，沒關係再來一次"); host.say("魚跑掉了，沒關係，再試一次！") }
            Line.IDLE -> return
        }
        host.fishingUi()
    }

    private fun finish() {
        val sp = hooked ?: return; val isNew = !s.found.containsKey(sp.id)
        line = Line.IDLE; splash(lx, fs); s.found[sp.id] = (s.found[sp.id] ?: 0) + 1; Rules.gainLuck(s, sp)
        val msg = if (s.inTank(false).size >= s.cap) { val v = VALUE[sp.r]; s.coins += v; "魚缸住滿了，換成 $v 枚金幣（到商店可以把魚缸變大）" }
        else { val nf = Fish(sp.id, .5f); s.fishes.add(nf); ents.add(mk(nf)); "已經住進你的魚缸，餵飽就會長大" }
        host.save(); host.hud(); host.sfx(Snd.CATCH, sp.r.toFloat()); host.caught(sp, msg, isNew)
        host.say("哇！你釣到${sp.name}！" + (if (isNew) "這是新朋友喔！" else "") + arrayOf("", "好棒！", "好厲害！", "太厲害了！這很稀有！", "天啊！是傳說中的魚！")[sp.r] + sp.fact)
    }

    private fun stepFishing(dt: Float) {
        when (line) {
            Line.CAST -> {
                hy += 230 * dt
                if (hy >= ty) {
                    hy = ty; line = Line.WAIT; tm = rnd(1.5f, 4.5f)
                    hooked = Rules.roll(cat, s, Rules.baitMult(bait) * (1 + dep * .35f), tod == Tod.NIGHT, wx == Wx.RAIN, tod == Tod.DAWN) { Random.nextFloat() }
                    val q = if (chance(.5f)) 1 else -1; wx0 = lx + q * W * .75f; wy = hy + 30; wph = 0f; wd = -q; host.fishingUi()
                }
            }
            Line.WAIT -> {
                val sz = wildSize(hooked!!); val g = lx - wd * (sz * .46f + if (tm > .5f) 34 else 0); tm -= dt; wph += dt * 5
                wx0 += (g - wx0) * min(1f, dt * (if (tm < 1.2f) 3.2f else .9f)); wy += (hy + 6 - wy) * min(1f, dt * 2)
                if (tm <= 0) {
                    val r = hooked!!.r; line = Line.BITE; bt = 0f; tries = 2; p = 0f; pd = 1; zw = Rules.ZONE[r]; zc = rnd(.3f, 1 - zw / 2); spd = Rules.SPEED[r]
                    host.sfx(Snd.BITE); host.say("有魚上鉤了！快往上滑！"); host.fishingUi()
                }
            }
            Line.BITE -> {
                bt += dt; p += pd * spd * dt; if (p > 1) { p = 1f; pd = -1 }; if (p < 0) { p = 0f; pd = 1 }
                val sz = wildSize(hooked!!); wph += dt * 12; wx0 += (lx - wd * sz * .46f + sin(bt * 17) * 5 - wx0) * min(1f, dt * 9); wy = hy + 6 + sin(bt * 11) * 5
                if (bt > 9) { line = Line.IDLE; host.toast("等太久，魚跑掉了"); host.say("魚跑掉了，下次要快一點喔！"); host.fishingUi() }
            }
            Line.IDLE -> {}
        }
    }

    val hookFace = Face()
    private fun splash(x: Float, y: Float) { repeat(22) { drops.add(Drop(x, y, rnd(-70f, 70f), -rnd(70f, 210f), rnd(1.4f, 4f))) } }
    private fun initWilds() {
        val pool = cat.all.filter { it.r <= 2 }; wilds.clear()
        repeat(7) { wilds.add(Wild(pool.random(), rnd(0f, W), rnd(fs + 80, max(fs + 100, floor - 20)), if (chance(.5f)) -1 else 1, rnd(12f, 34f) * scale, rnd(.45f, .75f))) }
        jellies.clear(); repeat(3) { jellies.add(Jelly(rnd(20f, W - 20), rnd(fs + 90, max(fs + 110, floor - 80)), rnd(15f, 26f) * scale, intArrayOf(0xFFFFAADC.toInt(), 0xFFAAD2FF.toInt(), 0xFFD7B4FF.toInt()).random())) }
    }
    private fun stepSea(dt: Float) {
        stepFishing(dt); val m = 130 * scale
        if (line == Line.BITE) { if (hookFace.mood != Mood.SURPRISED) hookFace.feel(Mood.SURPRISED, 20f) } else if (line == Line.WAIT && tm < 1.2f) { if (hookFace.mood != Mood.EXCITED) hookFace.feel(Mood.EXCITED, 3f) } else if (hookFace.mood != Mood.CALM) hookFace.feel(Mood.CALM, 1f)
        hookFace.stepToward(dt, lx - wx0, hy - wy, if (wd > 0) 0f else PI.toFloat())
        for (w in wilds) { w.stroke.step(dt, false); w.x += w.d * w.v * w.stroke.thr * dt; w.ph += dt * (2 + 3.5f * w.stroke.beat); w.face.step(dt, Float.NaN, 0f); if (w.x > W + m) w.x = -m; if (w.x < -m) w.x = W + m }
        for (d in drops) { d.vy += 430 * dt; d.x += d.vx * dt; d.y += d.vy * dt }; drops.removeAll { it.vy > 0 && it.y > fs + 2 }
        airT -= dt; if (airT <= 0) { airT = rnd(.5f, 1.4f); bubbles.add(Bub(rnd(0f, W), floor + 10, rnd(1.4f, 4.4f), rnd(35f, 70f))) }
    }

    fun goFishing(on: Boolean) {
        if (feed.on || on == fishing) return
        if (on) setTank(false, true)
        fishing = on; pulling = false; line = Line.IDLE; drops.clear(); bubbles.clear(); floats.clear()
        if (on) { rollEnv(); initWilds(); host.say("到海邊釣魚囉！現在是${tod.label}，${wx.label}。" + envTip() + "手指往下滑，把釣線放下去！") }
        else host.say("回到我的水族箱！")
        host.fishingUi(); host.hud()
    }

    // ---------- 餵魚小遊戲 ----------
    class Feed { var on = false; var cd = 0f; var last = 0; var t = 0f; var score = 0; var combo = 0; var best = 0; var sel = 0; var drag = -1; var dx = 0f; var dy = 0f }
    val feed = Feed()
    fun trayX(i: Int) = W / 2 + (i - 1) * min(104f, W / 3.6f)
    val trayY get() = H - 66
    val trayR get() = min(38f, min(104f, W / 3.6f) * .39f)
    fun bubbleX(e: Ent) = clamp(e.x, 34f, W - 34)
    fun bubbleY(e: Ent) = max(top + 178, e.y - sizeOf(e) * .32f - 46)

    fun startFeed() {
        feed.on = true; feed.cd = 3f; feed.last = 0; feed.t = 30f; feed.score = 0; feed.combo = 0; feed.best = 0; feed.sel = 0; feed.drag = -1
        val pool = cat.all.filter { it.r <= 1 && !it.turtle }; while (ents.size < 4) ents.add(mk(Fish(pool.random().id, 1f)).also { it.guest = true })
        for (e in ents) { e.want = -1; e.next = T + Random.nextFloat() }; foods.clear(); host.feedStart(); host.hud(); host.say("小魚肚子餓了！看牠們想吃什麼，把食物拖給牠們！")
    }
    fun endFeed(abort: Boolean) {
        feed.on = false; feed.drag = -1; ents.removeAll { it.guest }; for (e in ents) e.want = -1
        if (!abort) {
            val sc = feed.score; val stars = if (sc >= 150) 3 else if (sc >= 80) 2 else if (sc >= 30) 1 else 0; val c = sc / 4; val nb = sc > s.bestFeed
            s.coins += c; if (nb) s.bestFeed = sc; host.feedOver(sc, stars, c, nb, feed.best); host.sfx(Snd.CATCH, min(4, stars + 1).toFloat())
            host.say("時間到！你得到${sc}分，" + if (stars >= 3) "太厲害了！" else if (stars >= 2) "好棒喔！" else "繼續加油！")
        }
        host.save(); host.hud()
    }
    private fun give(e: Ent, type: Int) {
        if (feed.cd > 0 || e.want < 0) return
        if (e.want == type) {
            feed.combo++; feed.best = max(feed.best, feed.combo); val q = 10 + if (feed.combo > 1) feed.combo * 2 else 0; feed.score += q; e.want = -1; e.next = T + rnd(.8f, 2f); e.fedAt = T; e.full = 20f; e.face.chew = 1f; e.face.feel(Mood.EXCITED, .8f, Mood.HAPPY, 1.8f); e.wig = .8f
            float(e.x, e.y - 24, "+$q", GOLD); host.sfx(Snd.COIN); if (!e.guest && e.f.g < 1) e.f.g = min(1f, e.f.g + .04f)
            if (feed.combo == 5 || feed.combo == 10) host.say("太棒了！連續答對${feed.combo}次！", true) else if (chance(.25f)) host.say(arrayOf("好好吃！", "謝謝你！", "哇，好好吃！").random(), true)
        } else { feed.combo = 0; e.shake = .5f; e.face.feel(Mood.GRUMPY, 1.4f); float(e.x, e.y - 24, "不是這個～", 0xFFFFD0C8.toInt()); host.sfx(Snd.FAIL); host.say("我不要這個喔", true) }
    }
    private fun stepFeed(dt: Float) {
        if (feed.cd > 0) {
            feed.cd -= dt; val n = ceil(feed.cd).toInt(); if (n != feed.last && n > 0) { feed.last = n; host.say(arrayOf("", "一", "二", "三")[min(3, n)]) }
            if (feed.cd <= 0) host.say("開始！"); return
        }
        feed.t -= dt; if (feed.t <= 0) { endFeed(false); return }
        var n = ents.count { it.want >= 0 }
        for (e in ents) {
            if (e.want >= 0) { e.wantT -= dt; if (e.wantT <= 0) { e.face.feel(Mood.SAD, 2f); e.want = -1; e.next = T + 1.2f; feed.combo = 0; float(e.x, e.y - 24, "好餓喔…", 0xFFD6ECFF.toInt()); n-- } }
            else if (T > e.next && n < 3 && e.x > 40 && e.x < W - 40) { e.want = Random.nextInt(3); e.wantT = 8f; e.face.feel(Mood.EXCITED, 8f); n++ }
        }
    }

    // ---------- 輸入 ----------
    fun fishAt(x: Float, y: Float): Ent? = ents.map { it to hypot(it.x - x, (it.y - y) * 1.2f) }.filter { (e, d) -> d < max(38f, sizeOf(e) * .55f) }.minByOrNull { it.second }?.first
    private fun wantAt(x: Float, y: Float) = ents.firstOrNull { it.want >= 0 && hypot(bubbleX(it) - x, bubbleY(it) - y) < 36 } ?: fishAt(x, y)

    fun down(x: Float, y: Float) {
        if (feed.on) {
            if (feed.cd > 0) return
            for (i in 0..2) if (hypot(x - trayX(i), y - trayY) < trayR + 12) { feed.sel = i; feed.drag = i; feed.dx = x; feed.dy = y; host.say(arrayOf("蝦子", "蟲蟲", "青菜")[i], true); return }
            wantAt(x, y)?.let { give(it, feed.sel) }; return
        }
        if (fishing) { pulling = true; gx = x; gy = y; pullDy = 0f; gDone = false; return }
        fishAt(x, y)?.let { e -> e.lbl = 2.6f; poke(e); host.sfx(Snd.CLICK); host.say("我是${e.sp.name}。" + if (e.f.g < 1) "我還是寶寶，要多吃東西長大喔！" else e.sp.fact); return }
        if (foods.size >= 14) return
        host.sfx(Snd.DROP); repeat(3) { foods.add(Food(clamp(x + rnd(-14f, 14f), 14f, W - 14), max(16f, y) + rnd(0f, 8f))) }
    }
    fun moveTo(x: Float, y: Float) {
        if (feed.drag >= 0) { feed.dx = x; feed.dy = y }
        if (!fishing || !pulling) return
        pullDy = y - gy; if (line != Line.IDLE && !gDone && pullDy < -50) { gDone = true; pull() }
    }
    fun up(x: Float, y: Float) {
        if (feed.drag >= 0) { val i = feed.drag; feed.drag = -1; if (hypot(x - trayX(i), y - trayY) > 24) wantAt(x, y)?.let { give(it, i) } }
        if (fishing && pulling) { if (line == Line.IDLE && !gDone && pullDy > 40) cast(gx, pullDy); pulling = false }
    }
    fun cancel() { pulling = false; feed.drag = -1 }

    /** modal：有視窗開著時，魚先停下來 */
    fun step(dt: Float, modal: Boolean) {
        if (W == 0f) return
        T += dt
        if (fishing) { if (!modal) stepSea(dt); stepCommon(dt, fs) } else { if (!modal) stepEnts(dt); if (feed.on && !modal) stepFeed(dt); stepCommon(dt, 6f) }
    }

    companion object { const val GOLD = 0xFFFFE27A.toInt(); const val PINK = 0xFFFFB8D0.toInt() }
}
