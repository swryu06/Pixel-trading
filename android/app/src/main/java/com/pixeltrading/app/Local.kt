package com.pixeltrading.app

import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

/** 폰 안에서 도는 엔진 대시보드(127.0.0.1)와 상태 파일을 읽는 도우미 */
object Local {
    const val PORT = 8787
    const val URL_DASH = "http://127.0.0.1:$PORT/"

    fun http(path: String, method: String = "GET", timeoutMs: Int = 1500): String? = try {
        val c = URL("http://127.0.0.1:$PORT$path").openConnection() as HttpURLConnection
        c.requestMethod = method
        c.connectTimeout = timeoutMs
        c.readTimeout = timeoutMs * 3
        if (method == "POST") { c.doOutput = true; c.outputStream.close() }
        val body = if (c.responseCode in 200..299) c.inputStream.bufferedReader().readText() else null
        c.disconnect()
        body
    } catch (e: Exception) {
        null
    }

    fun state(): JSONObject? = http("/api/state")?.let { runCatching { JSONObject(it) }.getOrNull() }

    /** engine/app.py 가 쓰는 status.json: {"state": starting|running|stopped|error, "msg": ...} */
    fun status(filesDir: File): JSONObject? {
        val f = File(filesDir, "status.json")
        return if (f.exists()) runCatching { JSONObject(f.readText()) }.getOrNull() else null
    }

    fun publicIp(): String? = try {
        val c = URL("https://api.ipify.org").openConnection() as HttpURLConnection
        c.connectTimeout = 5000; c.readTimeout = 5000
        c.inputStream.bufferedReader().readText().trim().also { c.disconnect() }
    } catch (e: Exception) {
        null
    }
}
