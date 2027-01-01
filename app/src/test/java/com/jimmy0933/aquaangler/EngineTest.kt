package com.jimmy0933.aquaangler

import org.junit.Assert.*
import org.junit.Test
import java.io.File
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.min

/** 不需要手機，直接讓引擎把整個遊戲流程跑過一遍 */
class EngineTest {
    private fun asset(n: String) = File("src/main/assets/$n").readText()
    private val cat = Catalog(asset("species.json"), asset("fish.json"))
    private class Log : Host {
        val said = ArrayList<String>(); val caught = ArrayList<String>(); val toasts = ArrayList<String>(); var saves = 0; var feed = -1; var feedCoins = 0
        override fun say(t: String, low: Boolean) { said.add(t) }
        override fun sfx(s: Snd, v: Float) {}
        override fun toast(t: String) { toasts.add(t) }
        override fun save() { saves++ }
        override fun hud() {}
        override fun fishingUi() {}
        override fun caught(sp: Species, msg: String, isNew: Boolean) { caught.add(msg) }
        override fun feedOver(score: Int, stars: Int, coins: Int, best: Boolean, combo: Int) { feed = score; feedCoins = coins }
        override fun feedStart() {}
    }
    private val log = Log()
    private fun engine(s: Save = Save.fresh(), w: Float = 360f, h: Float = 760f) = Engine(cat, s, log).also { it.resize(w, h, 0f) }
    private fun Engine.run(sec: Float, each: () -> Unit = {}) { var t = 0f; while (t < sec) { step(1 / 60f, false); each(); t += 1 / 60f } }

    @Test fun feedingGrowsFishAndEarnsCoins() {
        val e = engine(); repeat(40) { if (e.s.fishes[0].g < 1) { e.ents[0].full = 0f; e.ents[0].lbl = 0f; e.foods.add(Food(e.ents[0].x + 60, e.ents[0].y)); e.run(6f) } }
        assertEquals(1f, e.s.fishes[0].g); assertTrue(e.s.coins >= 5); assertTrue(log.said.any { "長大了" in it }); assertTrue(log.saves > 0)
    }
    @Test fun foodAtTheEdgesIsReachable() {
        for (id in cat.all.map { it.id }) for (g in listOf(.1f, 1f)) for (x in listOf(2f, 358f)) for (y in listOf(20f, 900f)) {
            val s = Save.fresh(); s.fishes.clear(); s.fishes.add(Fish(id, g)); val e = engine(s); e.ents[0].x = 180f; e.ents[0].y = 300f; e.foods.add(Food(x, min(y, e.floor + 42))); e.run(25f); assertTrue("$id $g $x $y", s.coins > 0)
        }
    }
    @Test fun babiesAreSmall() {
        for (sp in cat.all) { val a = Ent(Fish(sp.id, .2f), sp); val b = Ent(Fish(sp.id, 1f), sp); val e = engine(); assertTrue(e.sizeOf(a) < e.sizeOf(b) * .5f + 3) }
    }
    @Test fun fishStayInsideAndTurnSmoothly() {
        for ((w, h) in listOf(360f to 760f, 800f to 360f, 820f to 1180f)) {
            val s = Save.fresh(); s.fishes.clear(); cat.all.forEach { s.fishes.add(Fish(it.id, 1f)) }; val e = engine(s, w, h); val y = e.ents.associateWith { it.yaw }.toMutableMap()
            e.run(60f) { for (q in e.ents) { assertTrue("${q.sp.id} $w", q.x in 0f..w && q.y in 0f..h && !q.ang.isNaN()); assertTrue(abs(q.yaw - y[q]!!) < .2f); assertTrue(q.yaw in -PI.toFloat() - .1f..0.1f); y[q] = q.yaw } }
        }
    }
    private fun Engine.toBite() { down(220f, 300f); moveTo(220f, 460f); up(220f, 460f); assertEquals(Line.CAST, line); var n = 0; while (line != Line.BITE && n++ < 2000) step(1 / 60f, false); assertEquals(Line.BITE, line) }
    private fun Engine.swipeUp() { down(200f, 500f); moveTo(200f, 430f); up(200f, 430f) }
    private fun tankOf(vararg id: String) = Save.fresh().also { s -> s.fishes.clear(); id.forEach { s.fishes.add(Fish(it, 1f)) } }
    @Test fun everySpeciesHasEyes() { for (sp in cat.all) assertTrue(sp.id, sp.sprite.parts.sumOf { it.eyes.size } in 1..2) }
    @Test fun fishActLively() {
        val e = engine(tankOf("goldfish", "goldfish", "clown", "koi", "puffer", "t_green", "shark")); val acts = HashSet<Act>(); var lo = 9f; var hi = 0f; var blinks = 0; val fr = Frame(); val x0 = e.ents.associateWith { it.x }; val far = HashMap<Ent, Float>()
        e.run(120f) { for (q in e.ents) { acts.add(q.act); lo = min(lo, q.sw); hi = maxOf(hi, q.sw); if (q.face.lid > .8f) blinks++; far[q] = maxOf(far[q] ?: 0f, abs(q.x - x0[q]!!)); val f = q.face; for (v in listOf(f.lid, f.smile, f.mouth)) assertTrue("$v", v in -.05f..1.1f); for (v in listOf(f.gx, f.gy)) assertTrue("$v", abs(v) <= 1.01f) }; fr.fill(e); assertEquals(e.ents.size, fr.fish.n); for (i in 0 until fr.fish.n * Frame.STRIDE) assertFalse(fr.fish.d[i].isNaN()) }
        assertEquals(Act.entries.toSet(), acts); assertTrue("$lo $hi", lo < .2f && hi > .8f); assertTrue(blinks > 50); for ((q, d) in far) assertTrue("${q.sp.id} $d", d > 60)
    }
    @Test fun pokedFishSmileAndTurtlesHide() {
        val e = engine(tankOf("goldfish")); val q = e.ents[0]; e.run(1f); e.down(q.x, q.y); e.run(1f); assertTrue(q.face.smile > .8f); assertTrue(q.cam > .5f); assertTrue(log.said.last().startsWith("我是")); e.run(6f); assertTrue(q.face.smile < .9f || q.face.mood == Mood.HAPPY)
        val t = engine(tankOf("t_green")); val r = t.ents[0]; t.run(1f); t.down(r.x, r.y); t.run(.5f); assertTrue(r.duck > .8f); t.run(3f); assertTrue(r.duck < .2f)
    }
    @Test fun fishingCatch() {
        val e = engine(); e.goFishing(true); e.toBite(); var n = 0; while (abs(e.p - e.zc) > .02f && n++ < 900) e.step(1 / 120f, false); e.swipeUp()
        assertEquals(1, log.caught.size); assertEquals(2, e.s.fishes.size); assertEquals(1, e.s.luck); assertEquals(Line.IDLE, e.line); assertTrue(log.said.any { "你釣到" in it })
    }
    @Test fun fullTankPaysCoins() {
        val s = Save.fresh(); repeat(7) { s.fishes.add(Fish("guppy", 1f)) }; val e = engine(s); e.goFishing(true); e.toBite(); e.zw = 2f; e.swipeUp(); assertEquals(8, s.fishes.size); assertTrue(s.coins >= 5)
    }
    @Test fun twoMissesLoseTheFish() {
        val e = engine(); e.goFishing(true); e.toBite(); e.zc = .9f; e.zw = .1f; e.p = 0f; e.swipeUp(); assertEquals(Line.BITE, e.line); e.p = 0f; e.swipeUp(); assertEquals(Line.IDLE, e.line); assertEquals(1, e.s.fishes.size)
    }
    @Test fun earlyPullAndTimeout() {
        val e = engine(); e.goFishing(true); e.down(220f, 300f); e.moveTo(220f, 460f); e.up(220f, 460f); e.swipeUp(); assertEquals(Line.IDLE, e.line); e.toBite(); e.run(9.5f); assertEquals(Line.IDLE, e.line); assertEquals(1, e.s.fishes.size)
    }
    @Test fun baitIsSpent() { val s = Save.fresh(); s.good = 1; s.sel = "good"; val e = engine(s); e.goFishing(true); e.toBite(); assertEquals(0, s.good); e.run(10f); e.toBite(); assertEquals("normal", s.sel) }
    @Test fun nurseryLaysAndHatches() {
        val s = Save.fresh(); s.fishes.clear(); repeat(2) { s.fishes.add(Fish("guppy", 1f, true)) }; val e = engine(s); e.setTank(true); assertEquals(2, e.ents.size)
        var n = 0; while (s.eggs.isEmpty() && n++ < 60) { for (q in e.ents) { q.full = 0f; e.foods.add(Food(q.x, q.y)) }; e.run(1f) }
        assertEquals(1, s.eggs.size); val g = s.eggs[0]; assertTrue(g.n in 1..3); s.eggs[0] = Egg(g.id, g.n, 0); e.run(1f); assertTrue(s.eggs.none { it.at == 0L }); assertTrue(s.fishes.size >= 2 + g.n); assertEquals(.2f, s.fishes[2].g); assertTrue(s.fishes.size + s.eggs.sumOf { it.n } <= s.cap2)
    }
    @Test fun moveRespectsCapacity() {
        val s = Save.fresh(); repeat(6) { s.fishes.add(Fish("guppy", 1f)) }; val e = engine(s); s.fishes.take(6).forEach { assertNull(e.move(it)) }; assertNotNull(e.move(s.fishes[6])); assertNull(e.move(s.fishes[0])); assertEquals(5, s.inTank(true).size)
    }
    @Test fun feedGame() {
        val e = engine(); e.startFeed(); assertEquals(4, e.ents.size); var fed = 0
        e.run(40f) { if (e.feed.on && e.feed.cd <= 0) e.ents.firstOrNull { it.want >= 0 }?.let { q -> val i = q.want; e.down(e.trayX(i), e.trayY); e.moveTo(e.bubbleX(q), e.bubbleY(q)); e.up(e.bubbleX(q), e.bubbleY(q)); fed++ } }
        assertFalse(e.feed.on); assertTrue("$fed", fed > 5); assertTrue(log.feed >= 50); assertEquals(log.feed / 4, log.feedCoins); assertEquals(log.feed, e.s.bestFeed); assertEquals(1, e.ents.size)
    }
    @Test fun rotateKeepsPlaying() { val e = engine(); e.goFishing(true); e.toBite(); e.resize(760f, 360f, 0f); assertEquals(Line.IDLE, e.line); e.toBite(); assertTrue(e.hy < e.floor) }
}
