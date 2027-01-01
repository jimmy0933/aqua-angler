package com.jimmy0933.aquaangler

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioTrack
import android.os.Bundle
import android.os.SystemClock
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import java.util.Locale
import java.util.concurrent.ConcurrentLinkedQueue
import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.ln
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sin
import kotlin.random.Random

/** 即時合成的音樂、水聲和音效，不需要任何音檔 */
class Synth {
    private val rate = 44100
    private enum class Wave { SINE, TRI, SQUARE, SAW, NOISE }
    /** start 是相對於交給混音執行緒那一刻的秒數 */
    private class Note(val wave: Wave, val f0: Float, val f1: Float, val start: Float, val dur: Float, val vol: Float, val send: Boolean, val atk: Float) {
        var delay = 0; var n = 0; var phase = 0f; var lp = 0f
    }
    private val inbox = ConcurrentLinkedQueue<Note>()
    @Volatile var mute = false
    @Volatile private var running = false
    private var thread: Thread? = null

    fun start() { if (running) return; running = true; thread = Thread({ loop() }, "synth").apply { priority = Thread.MAX_PRIORITY; start() } }
    fun stop() { running = false; thread?.join(400); thread = null }

    private fun mf(n: Int) = 261.63f * 2f.pow(n / 12f)
    private fun tone(f: Float, t: Float, dur: Float, w: Wave, vol: Float, send: Boolean = false, atk: Float = .02f) { inbox.add(Note(w, f, f, t, dur, vol, send, atk)) }

    fun play(s: Snd, v: Float) {
        if (mute || !running) return
        when (s) {
            Snd.BUBBLE -> { val f = 380 + Random.nextFloat() * 400; inbox.add(Note(Wave.SINE, f, f * 2, 0f, .1f, .06f * v, false, .002f)) }
            Snd.SPLASH -> inbox.add(Note(Wave.NOISE, 2400f, 200f, 0f, .5f, .25f, false, .001f))
            Snd.DROP -> inbox.add(Note(Wave.NOISE, 1800f, 400f, 0f, .18f, .1f, false, .001f))
            Snd.COIN -> { tone(1320f, 0f, .18f, Wave.SQUARE, .04f); tone(1760f, .07f, .28f, Wave.SQUARE, .04f) }
            Snd.BITE -> repeat(3) { tone(880f + it * 220, it * .09f, .14f, Wave.SQUARE, .07f) }
            Snd.FAIL -> { tone(300f, 0f, .3f, Wave.SAW, .06f); tone(200f, .18f, .4f, Wave.SAW, .06f) }
            Snd.CHIME -> intArrayOf(0, 4, 7, 12).forEachIndexed { i, n -> tone(mf(n + 12), i * .09f, 1f, Wave.SINE, .07f, true) }
            Snd.CATCH -> intArrayOf(0, 4, 7, 12, 16, 19, 24, 28).take(intArrayOf(3, 4, 5, 6, 8)[v.toInt().coerceIn(0, 4)]).forEachIndexed { i, n -> tone(mf(n + 12), i * .1f, .5f + v * .15f, Wave.TRI, .09f, true) }
            Snd.CLICK -> tone(700f, 0f, .06f, Wave.SINE, .05f)
        }
    }

    private val chords = arrayOf(intArrayOf(0, 4, 7), intArrayOf(-3, 0, 4), intArrayOf(-7, -3, 0), intArrayOf(-5, -1, 2)); private val penta = intArrayOf(0, 2, 4, 7, 9)
    private var bar = 0
    private fun music() {
        val ch = chords[bar++ % 4]; for (n in ch) tone(mf(n - 12), 0f, 5.2f, Wave.SINE, .045f, true, 1.2f)
        for (i in 0 until 8) if (Random.nextFloat() < .62f) tone(mf(penta.random() + (if (Random.nextFloat() < .4f) 12 else 0) + ch[0]), i * .6f, 1.6f, Wave.TRI, .05f, true)
    }

    private fun loop() {
        val minBytes = AudioTrack.getMinBufferSize(rate, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT); if (minBytes <= 0) return
        val track = try {
            AudioTrack(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build(),
                AudioFormat.Builder().setSampleRate(rate).setEncoding(AudioFormat.ENCODING_PCM_16BIT).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build(), max(minBytes, 4096), AudioTrack.MODE_STREAM, AudioManager.AUDIO_SESSION_ID_GENERATE)
        } catch (e: Exception) { return }
        if (track.state != AudioTrack.STATE_INITIALIZED) { track.release(); return }
        try { track.play() } catch (e: Exception) { track.release(); return }
        val block = 512; val out = ShortArray(block); val mix = FloatArray(block); val fx = FloatArray(block); val notes = ArrayList<Note>()
        val echo = FloatArray((rate * .34f).toInt()); var ei = 0; var elp = 0f; val eK = 1 - exp(-2 * PI.toFloat() * 1800 / rate)
        var brown = 0f; var water = 0f; var lfo = 0f; var gain = 0f; var nextBar = (rate * .3f).toInt()
        while (running) {
            mix.fill(0f); fx.fill(0f)
            nextBar -= block; if (nextBar <= 0) { nextBar += (rate * 4.8f).toInt(); music() }
            while (true) { val n = inbox.poll() ?: break; n.delay = (n.start * rate).toInt(); notes.add(n) }
            val it = notes.iterator()
            while (it.hasNext()) {
                val n = it.next(); val total = (n.dur * rate).toInt(); val atk = max(1, (n.atk * rate).toInt()); var i = 0
                if (n.delay > 0) { val d = min(block, n.delay); n.delay -= d; i = d }
                // 指數衰減到 0.0001，和網頁版的包絡線一致
                val dec = exp(ln(.0001f / n.vol) / max(1, total - atk)); var env = if (n.n < atk) 0f else n.vol * exp(ln(.0001f / n.vol) * (n.n - atk) / max(1, total - atk))
                val sweep = if (n.wave == Wave.NOISE) n.dur else n.dur * .75f; val f = n.f0 * (n.f1 / n.f0).pow(min(1f, n.n / (sweep * rate))); val inc = f / rate; val lk = 1 - exp(-2 * PI.toFloat() * f / rate)
                while (i < block && n.n < total) {
                    if (n.n < atk) env = n.vol * n.n / atk else if (n.n == atk) env = n.vol else env *= dec
                    val p = n.phase
                    val s = when (n.wave) {
                        Wave.SINE -> sin(p * 2 * PI.toFloat()); Wave.TRI -> if (p < .5f) 4 * p - 1 else 3 - 4 * p; Wave.SQUARE -> if (p < .5f) .9f else -.9f; Wave.SAW -> 2 * p - 1
                        Wave.NOISE -> { n.lp += ((Random.nextFloat() * 2 - 1) * (1 - n.n / total.toFloat()) - n.lp) * lk; n.lp }
                    }
                    val v = s * if (n.wave == Wave.NOISE) n.vol else env; mix[i] += v; if (n.send) fx[i] += v; n.phase = (p + inc) % 1f; n.n++; i++
                }
                if (n.n >= total) it.remove()
            }
            lfo = (lfo + block * .12f / rate) % 1f; val wk = 1 - exp(-2 * PI.toFloat() * (380 + 160 * sin(lfo * 2 * PI.toFloat())) / rate); val goal = if (mute) 0f else .8f
            for (i in 0 until block) {
                brown = brown * .98f + (Random.nextFloat() * 2 - 1) * .1f; water += (brown - water) * wk
                elp += (echo[ei] - elp) * eK; echo[ei] = fx[i] + elp * .45f; ei = (ei + 1) % echo.size
                gain += (goal - gain) * .0008f; val s = (mix[i] + elp + water * .9f * .35f) * gain
                out[i] = ((s / (1 + .25f * kotlin.math.abs(s))) * 32000).toInt().coerceIn(-32767, 32767).toShort()
            }
            if (track.write(out, 0, block) < 0) break
        }
        try { track.pause(); track.flush() } catch (_: Exception) {}
        track.release()
    }
}

/** 系統的中文語音 */
class Voice(private val ctx: Context) {
    private var tts: TextToSpeech? = null; private var ready = false; private var waiting: String? = null
    @Volatile private var busy = 0L; private var seq = 0
    var on = true

    fun start() {
        if (tts != null) return
        tts = TextToSpeech(ctx.applicationContext) { st ->
            val t = tts
            if (st == TextToSpeech.SUCCESS && t != null) {
                val r = try { t.setLanguage(Locale.TAIWAN) } catch (e: Exception) { TextToSpeech.LANG_NOT_SUPPORTED }
                if (r < 0) try { t.setLanguage(Locale.CHINESE) } catch (_: Exception) {}
                t.setSpeechRate(.9f); t.setPitch(1.3f)
                t.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                    override fun onStart(id: String?) {}
                    override fun onDone(id: String?) { if (id == "$seq") busy = 0 }
                    @Deprecated("Deprecated in Java") override fun onError(id: String?) { if (id == "$seq") busy = 0 }
                })
                ready = true; waiting?.let { speak(it) }; waiting = null
            }
        }
    }
    /** low：正在講話時就略過，不打斷 */
    fun say(t: String, low: Boolean) {
        if (!on || tts == null) return; val now = SystemClock.elapsedRealtime(); if (low && now < busy) return
        busy = now + 1200 + t.length * 260; if (ready) speak(t) else waiting = t
    }
    private fun speak(t: String) { seq++; tts?.speak(t, TextToSpeech.QUEUE_FLUSH, Bundle(), "$seq") }
    fun hush() { busy = 0; waiting = null; seq++; tts?.stop() }
    fun release() { tts?.shutdown(); tts = null; ready = false }
}
