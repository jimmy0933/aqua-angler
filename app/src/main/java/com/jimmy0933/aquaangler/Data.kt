package com.jimmy0933.aquaangler

import org.json.JSONArray
import org.json.JSONObject

val RANK = arrayOf("普通", "少見", "稀有", "史詩", "傳說")
val VALUE = intArrayOf(5, 15, 40, 100, 300)

/** 貼圖裡的一個部位：rect 是以體長為 1 的局部座標，uv 是貼圖範圍，ox/oy 是接在身體上的位置，oz 是離身體中線多遠，splay 是往外張開多少 */
class Part(val name: String, val rect: FloatArray, val uv: FloatArray, val ox: Float, val oy: Float, val oz: Float = 0f, val splay: Float = 0f,
           /** 眼睛 x,y,半徑（一到兩隻）；嘴尖 x,y、長度、下彎 */
           val eyes: List<FloatArray> = emptyList(), val mouth: FloatArray? = null) {
    /** 立體網格的格數，與 art/bake.js 的 GS 相同 */
    val nx get() = if (name == "body" || name == "shell") 56 else 28
    val ny get() = nx * 4 / 7
}

class Sprite(val turtle: Boolean, val sea: Boolean, val amp: Float, val flap: Boolean, val parts: List<Part>) {
    fun part(n: String) = parts.firstOrNull { it.name == n }
}

class Species(
    val index: Int, val id: String, val name: String, val r: Int, val len: Int, val spd: Float,
    val turtle: Boolean, val glow: Int, val fact: String, val egg: Int, val sprite: Sprite,
) {
    /** 成魚體長（dp，未乘畫面比例） */
    val adult = (34 + len * 1.7f) * (if (turtle) 1.12f else 1f)
}

fun hex(s: String) = if (s.isEmpty()) 0 else (0xFF000000 or s.substring(1).toLong(16)).toInt()

class Catalog(speciesJson: String, spriteJson: String) {
    val all: List<Species>
    val byId: Map<String, Species>

    init {
        val a = JSONArray(speciesJson)
        val m = JSONObject(spriteJson)
        all = List(a.length()) { i ->
            val o = a.getJSONObject(i)
            val id = o.getString("id")
            Species(
                i, id, o.getString("name"), o.getInt("r"), o.getInt("len"), o.getDouble("spd").toFloat(),
                o.getBoolean("turtle"), hex(o.getString("glow")), o.getString("fact"), hex(o.getString("egg")), sprite(m.getJSONObject(id)),
            )
        }
        byId = all.associateBy { it.id }
    }

    private fun floats(a: JSONArray) = FloatArray(a.length()) { a.getDouble(it).toFloat() }
    private fun sprite(o: JSONObject): Sprite {
        val p = o.getJSONArray("parts")
        return Sprite(o.optInt("t") == 1, o.optInt("sea") == 1, o.optDouble("amp", 1.0).toFloat(), o.optInt("flap") == 1, List(p.length()) { i ->
            val q = p.getJSONObject(i)
            val at = floats(q.getJSONArray("o"))
            Part(q.getString("n"), floats(q.getJSONArray("r")), floats(q.getJSONArray("uv")), at[0], at[1], q.optDouble("z", 0.0).toFloat(), q.optDouble("s", 0.0).toFloat(),
                q.optJSONArray("e")?.let { l -> List(l.length()) { floats(l.getJSONArray(it)) } } ?: emptyList(), q.optJSONArray("m")?.let { floats(it) })
        })
    }
}

class Fish(val id: String, var g: Float, var nursery: Boolean = false)
class Egg(val id: String, val n: Int, val at: Long)

/** 存檔。JSON 的欄位和舊版（網頁版）完全相同，舊進度可以直接讀進來 */
class Save {
    var coins = 0
    var cap = 8
    var cap2 = 6
    val fishes = ArrayList<Fish>()
    val found = HashMap<String, Int>()
    var good = 0
    var top = 0
    var sel = "normal"
    val decor = ArrayList<String>()
    var mute = false
    var voiceOff = false
    var bestFeed = 0
    var luck = 0
    var luckN = 0
    val love = HashMap<String, Int>()
    val eggs = ArrayList<Egg>()

    fun inTank(nursery: Boolean) = fishes.filter { it.nursery == nursery }
    fun baitLeft(k: String) = when (k) { "good" -> good; "top" -> top; else -> 1 }

    fun toJson(): String = JSONObject().apply {
        put("coins", coins); put("cap", cap); put("cap2", cap2)
        put("fishes", JSONArray().also { a -> fishes.forEach { f -> a.put(JSONObject().put("id", f.id).put("g", Math.round(f.g * 1000) / 1000.0).apply { if (f.nursery) put("t", 1) }) } })
        put("found", JSONObject().also { o -> found.forEach { (k, v) -> o.put(k, v) } })
        put("bait", JSONObject().put("good", good).put("top", top)); put("sel", sel)
        put("decor", JSONArray().also { a -> decor.forEach { a.put(it) } })
        put("mute", mute); put("voiceOff", voiceOff); put("bestFeed", bestFeed); put("luck", luck); put("luckN", luckN)
        put("love", JSONObject().also { o -> love.forEach { (k, v) -> o.put(k, v) } })
        put("eggs", JSONArray().also { a -> eggs.forEach { e -> a.put(JSONObject().put("id", e.id).put("n", e.n).put("at", e.at)) } })
    }.toString()

    companion object {
        fun fresh() = Save().apply { fishes.add(Fish("goldfish", .5f)); found["goldfish"] = 1 }

        fun parse(s: String?, cat: Catalog): Save? {
            val o = try { JSONObject(s ?: return null) } catch (e: Exception) { return null }
            val v = Save()
            v.coins = o.optInt("coins"); v.cap = o.optInt("cap", 8); v.cap2 = o.optInt("cap2", 6)
            o.optJSONArray("fishes")?.let { a ->
                for (i in 0 until a.length()) {
                    // 最早的版本只存種類名稱
                    val q = a.opt(i)
                    val f = if (q is JSONObject) Fish(q.optString("id"), q.optDouble("g", 1.0).toFloat(), q.optInt("t") == 1) else Fish(q.toString(), 1f)
                    if (cat.byId.containsKey(f.id)) v.fishes.add(f)
                }
            }
            o.optJSONObject("found")?.let { q -> q.keys().forEach { k -> if (cat.byId.containsKey(k)) v.found[k] = q.optInt(k) } }
            o.optJSONObject("bait")?.let { v.good = it.optInt("good"); v.top = it.optInt("top") }
            v.sel = o.optString("sel", "normal").takeIf { it in setOf("normal", "good", "top") } ?: "normal"
            o.optJSONArray("decor")?.let { a -> for (i in 0 until a.length()) v.decor.add(a.optString(i)) }
            v.mute = o.optBoolean("mute"); v.voiceOff = o.optBoolean("voiceOff"); v.bestFeed = o.optInt("bestFeed")
            v.luck = o.optInt("luck"); v.luckN = o.optInt("luckN")
            o.optJSONObject("love")?.let { q -> q.keys().forEach { k -> v.love[k] = q.optInt(k) } }
            o.optJSONArray("eggs")?.let { a ->
                for (i in 0 until a.length()) a.optJSONObject(i)?.let { q -> if (cat.byId.containsKey(q.optString("id"))) v.eggs.add(Egg(q.getString("id"), q.optInt("n", 1), q.optLong("at"))) }
            }
            if (v.fishes.isEmpty() && v.found.isEmpty()) return fresh().also { it.coins = v.coins; it.mute = v.mute; it.voiceOff = v.voiceOff }
            return v
        }
    }
}

/** 釣魚機率 */
object Rules {
    val BASE = floatArrayOf(58f, 26f, 11f, 4f, 1f)
    val ZONE = floatArrayOf(.42f, .35f, .29f, .23f, .18f)
    val SPEED = floatArrayOf(.5f, .6f, .72f, .86f, 1f)
    val LOVE = intArrayOf(4, 5, 6, 8, 10)
    val BREED = floatArrayOf(.7f, .55f, .4f, .25f, .12f)
    const val LUCK = 8
    const val HATCH = 20000L
    fun baitMult(b: String) = when (b) { "good" -> 1.5f; "top" -> 2.2f; else -> 1f }

    /**
     * 等級權重 × 倍率^等級；同等級裡沒釣過的 ×5。
     * 幸運星滿 8 顆下一條必定史詩以上（優先給沒釣過的），第三次集滿必定傳說。
     */
    fun roll(cat: Catalog, s: Save, mult: Float, night: Boolean, rain: Boolean, dawn: Boolean, rand: () -> Float): Species {
        val lucky = s.luck >= LUCK
        var r = 0
        if (lucky) r = if (s.luckN >= 2 || rand() < .25f) 4 else 3
        else {
            val w = FloatArray(5) { BASE[it] * Math.pow(mult.toDouble(), it.toDouble()).toFloat() }
            var x = rand() * w.sum()
            while (r < 4) { x -= w[r]; if (x <= 0) break; r++ }
        }
        val pool = cat.all.filter { it.r == r }
        val miss = pool.any { !s.found.containsKey(it.id) }
        val wt = pool.map { q ->
            (if (s.found.containsKey(q.id)) (if (lucky && miss) 0f else 1f) else 5f) *
                (if (night && q.glow != 0) 3f else 1f) * (if (rain && (q.turtle || q.id == "puffer")) 3f else 1f) * (if (dawn && !q.turtle && q.len < 14) 2.5f else 1f)
        }
        var x = rand() * wt.sum()
        for (i in pool.indices) { x -= wt[i]; if (x < 0) return pool[i] }
        return pool[wt.indexOfFirst { it > 0 }]
    }

    fun gainLuck(s: Save, sp: Species) {
        if (s.luck >= LUCK) { s.luck = 0; s.luckN = if (sp.r == 4) 0 else s.luckN + 1 } else { s.luck++; if (sp.r == 4) s.luckN = 0 }
    }
}
