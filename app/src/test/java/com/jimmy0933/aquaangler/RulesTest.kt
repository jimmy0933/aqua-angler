package com.jimmy0933.aquaangler

import org.junit.Assert.*
import org.junit.Test
import java.io.File
import java.util.Random

class RulesTest {
    private fun asset(n: String) = File("src/main/assets/$n").readText()
    private val cat = Catalog(asset("species.json"), asset("fish.json"))

    @Test fun everySpeciesHasArt() {
        assertEquals(120, cat.all.size); assertEquals(120, cat.byId.size)
        for (s in cat.all) for (f in listOf("fish/${s.id}.webp", "fish/${s.id}_n.webp", "hero/${s.id}.webp")) assertTrue(f, File("src/main/assets/$f").exists())
    }
    @Test fun everySpeciesHasThickness() {
        for (s in cat.all) {
            val b = File("src/main/assets/fish/${s.id}.dim").readBytes(); var q = 0
            for (t in s.sprite.parts) { val mx = (b[q].toInt() and 255) * 256 + (b[q + 1].toInt() and 255); q += 2; if (mx > 0) q += (t.nx + 1) * (t.ny + 1) * 3; if (t.name == "body" || t.name == "shell") assertTrue(s.id, mx > 600) }
            assertEquals(s.id, b.size, q)
        }
    }
    @Test fun saveRoundTrip() {
        val s = Save.fresh(); s.coins = 42; s.fishes.add(Fish("goldfish", .25f, true)); s.love["goldfish"] = 3; s.eggs.add(Egg("goldfish", 2, 99)); s.decor.add("chest"); s.top = 4; s.luck = 5
        val t = Save.parse(s.toJson(), cat)!!; assertEquals(s.toJson(), t.toJson()); assertEquals(1, t.inTank(true).size)
    }
    @Test fun readsOldWebSaves() {
        val a = Save.parse("""{"coins":7,"cap":12,"fishes":["goldfish","nope",{"id":"puffer","g":0.3,"t":1}],"found":{"goldfish":2,"nope":1},"bait":{"good":3,"top":1},"sel":"good","decor":["castle"],"voiceOff":true}""", cat)!!
        assertEquals(listOf("goldfish", "puffer"), a.fishes.map { it.id }); assertEquals(1f, a.fishes[0].g); assertTrue(a.fishes[1].nursery); assertEquals(12, a.cap); assertEquals(6, a.cap2); assertEquals(3, a.good); assertTrue(a.voiceOff); assertEquals(setOf("goldfish"), a.found.keys)
        assertNull(Save.parse(null, cat)); assertNull(Save.parse("{bad", cat))
    }
    @Test fun rollOdds() {
        val r = Random(1); val s = Save.fresh(); val n = IntArray(5); repeat(40000) { n[Rules.roll(cat, s, 1f, false, false, false) { r.nextFloat() }.r]++ }
        for (i in 0..4) assertEquals(Rules.BASE[i] / 100, n[i] / 40000f, .012f)
    }
    @Test fun luckyStars() {
        val r = Random(2); val s = Save.fresh(); s.luck = Rules.LUCK; repeat(500) { assertTrue(Rules.roll(cat, s, 1f, true, true, false) { r.nextFloat() }.let { it.r >= 3 && !s.found.containsKey(it.id) }) }
        s.luckN = 2; repeat(200) { assertEquals(4, Rules.roll(cat, s, 1f, false, false, false) { r.nextFloat() }.r) }
        cat.all.forEach { s.found[it.id] = 1 }; repeat(200) { assertEquals(4, Rules.roll(cat, s, 1f, false, false, false) { r.nextFloat() }.r) }
        Rules.gainLuck(s, cat.all.first { it.r == 4 }); assertEquals(0, s.luck); assertEquals(0, s.luckN)
    }
}
