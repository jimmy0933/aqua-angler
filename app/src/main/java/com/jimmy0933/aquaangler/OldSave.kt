package com.jimmy0933.aquaangler

import android.annotation.SuppressLint
import android.content.Context
import android.webkit.WebView
import android.webkit.WebViewClient
import org.json.JSONArray
import java.io.File

/** 1.0.31 以前是網頁版，進度存在 WebView 的 localStorage。更新後第一次開啟時搬過來 */
object OldSave {
    fun exists(ctx: Context) = File(ctx.applicationInfo.dataDir, "app_webview").isDirectory

    @SuppressLint("SetJavaScriptEnabled")
    fun read(ctx: Context, done: (String?) -> Unit) {
        try {
            val w = WebView(ctx); w.settings.javaScriptEnabled = true; w.settings.domStorageEnabled = true; var used = false
            w.webViewClient = object : WebViewClient() {
                override fun onPageFinished(v: WebView, url: String?) {
                    if (used) return; used = true
                    v.evaluateJavascript("localStorage.getItem('aquaangler.v1')") { q ->
                        val s = try { JSONArray("[$q]").let { if (it.isNull(0)) null else it.getString(0) } } catch (e: Exception) { null }
                        v.destroy(); done(s)
                    }
                }
            }
            w.loadDataWithBaseURL("https://localhost/", "<html></html>", "text/html", "utf-8", null)
        } catch (e: Throwable) { done(null) }
    }
}
