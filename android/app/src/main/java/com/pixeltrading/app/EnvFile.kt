package com.pixeltrading.app

import java.io.File

/** 앱 저장공간의 .env (KEY=값 한 줄씩). 엔진(engine/config.py)이 이 파일을 읽는다. */
class EnvFile(private val file: File) {
    val values = LinkedHashMap<String, String>()

    init {
        if (file.exists()) {
            file.readLines(Charsets.UTF_8).forEach { raw ->
                val line = raw.trim()
                if (line.isEmpty() || line.startsWith("#") || !line.contains("=")) return@forEach
                val k = line.substringBefore("=").trim()
                val v = line.substringAfter("=").trim().trim('"').trim('\'')
                values[k] = v
            }
        }
    }

    operator fun get(k: String) = values[k] ?: ""
    operator fun set(k: String, v: String) { values[k] = v.trim() }

    fun save() {
        val tmp = File(file.path + ".tmp")
        tmp.writeText(values.entries.joinToString("\n", postfix = "\n") { "${it.key}=${it.value}" }, Charsets.UTF_8)
        tmp.renameTo(file)
    }

    companion object {
        /** 처음 설치했을 때: API 키 없이 바로 돌려 볼 수 있는 데모 단타 설정 */
        fun ensureDefault(file: File) {
            if (file.exists()) return
            EnvFile(file).apply {
                this["MODE"] = "demo"
                this["STYLE"] = "day"
                this["SYMBOLS"] = "005930=삼성전자,000660=SK하이닉스,NVDA=NVDA,TSLA=TSLA"
                this["CAPITAL_KRW"] = "1000000"
                this["CAPITAL_USD"] = "700"
                this["DAILY_LOSS_PCT"] = "2"
                this["MAX_ORDERS_PER_DAY"] = "10"
                this["APPROVAL_MODE"] = "auto"
                save()
            }
        }
    }
}
