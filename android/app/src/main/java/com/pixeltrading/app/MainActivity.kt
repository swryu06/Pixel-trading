package com.pixeltrading.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.provider.Settings
import android.view.Gravity
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import java.io.File
import kotlin.concurrent.thread

/** 첫 화면: 위에는 상태·시작/정지·설정, 아래는 엔진의 픽셀 대시보드(WebView). */
class MainActivity : Activity() {
    private lateinit var statusView: TextView
    private lateinit var toggle: Button
    private lateinit var web: WebView
    private val ui = Handler(Looper.getMainLooper())
    private var running = false
    private var shownRunning: Boolean? = null
    private var busy = false

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        EnvFile.ensureDefault(File(filesDir, ".env"))
        val dp = resources.displayMetrics.density
        val bar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(Color.parseColor("#1D1A2E"))
            setPadding((10 * dp).toInt(), (6 * dp).toInt(), (6 * dp).toInt(), (6 * dp).toInt())
        }
        statusView = TextView(this).apply { setTextColor(Color.WHITE); textSize = 13f }
        toggle = Button(this).apply { setOnClickListener { onToggle() } }
        val settingsBtn = Button(this).apply {
            text = "설정"
            setOnClickListener { startActivity(Intent(this@MainActivity, SettingsActivity::class.java)) }
        }
        bar.addView(statusView, LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f))
        bar.addView(toggle)
        bar.addView(settingsBtn)
        web = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            webViewClient = WebViewClient()
            setBackgroundColor(Color.parseColor("#1D1A2E"))
        }
        setContentView(LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            addView(bar, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
            addView(web, LinearLayout.LayoutParams(MATCH_PARENT, 0, 1f))
        })
    }

    override fun onResume() {
        super.onResume()
        shownRunning = null
        poll()
    }

    override fun onPause() {
        super.onPause()
        ui.removeCallbacksAndMessages(null)
    }

    /** 2초마다: 엔진이 대시보드에 답하면 작동 중, 아니면 status.json 으로 이유 표시 */
    private fun poll() {
        thread {
            val st = Local.state()
            val file = Local.status(filesDir)
            ui.post {
                running = st != null
                val fs = file?.optString("state") ?: ""
                val fm = file?.optString("msg") ?: ""
                val age = System.currentTimeMillis() / 1000.0 - (file?.optDouble("ts") ?: 0.0)
                val msg = when {
                    st != null -> (if (fs == "running") fm else "작동 중") + if (st.optBoolean("kill")) " · ⛔ 긴급정지" else ""
                    fs == "starting" && age < 120 -> "엔진을 켜는 중…"
                    fs == "error" -> "⚠ $fm"
                    else -> "멈춤 · '시작'을 누르면 자동매매를 시작합니다"
                }
                statusView.text = msg
                toggle.text = if (running) "정지" else "시작"
                if (shownRunning != running) {
                    shownRunning = running
                    if (running) web.loadUrl(Local.URL_DASH) else web.loadDataWithBaseURL(null, idleHtml(msg), "text/html", "utf-8", null)
                }
                ui.postDelayed({ poll() }, 2000)
            }
        }
    }

    private fun idleHtml(msg: String): String {
        val env = EnvFile(File(filesDir, ".env"))
        val mode = mapOf("demo" to "DEMO (가상 시세·가상 주문)", "dry" to "DRY (실제 시세·가상 주문)", "live" to "LIVE (실제 주문)")[env["MODE"]] ?: env["MODE"]
        val esc = { s: String -> s.replace("&", "&amp;").replace("<", "&lt;") }
        return """<html><body style="background:#1D1A2E;color:#eee;font-family:sans-serif;padding:16px;line-height:1.6">
            <h3>픽셀 트레이딩</h3><p>${esc(msg)}</p>
            <p>설정: <b>${esc(mode)}</b> · ${if (env["STYLE"] == "swing") "스윙" else "단타 (당일 매매, 마감 전 전부 청산)"}<br>종목: ${esc(env["SYMBOLS"])}</p>
            <ul><li>앱(상시 알림)이 켜져 있는 동안만 매매합니다. 폰을 끄거나 앱을 정지하면 멈춥니다.</li>
            <li>dry/live 는 토스증권 Open API 키와 <b>허용 IP</b> 등록이 필요합니다 (설정 화면에 지금 IP가 나옵니다).</li>
            <li>처음에는 DEMO → DRY 로 충분히 지켜본 뒤 잃어도 되는 금액으로만 LIVE 를 켜세요.</li></ul></body></html>"""
    }

    private fun onToggle() {
        if (busy) return
        if (!running) return startEngine()
        thread {
            val st = Local.state()
            val n = st?.optJSONArray("positions")?.length() ?: 0
            val live = st?.optString("mode") == "live"
            ui.post {
                if (n == 0) return@post stopEngine()
                AlertDialog.Builder(this)
                    .setTitle("보유 중인 종목 ${n}개")
                    .setMessage("엔진을 끄면 손절·마감 전 청산 감시가 멈춥니다." +
                        if (live) " (실거래는 토스 조건주문이 손절·익절을 계속 지키지만, 마감 전 청산은 되지 않습니다)" else "")
                    .setPositiveButton("모두 팔고 끄기") { _, _ -> flattenThenStop() }
                    .setNeutralButton("그냥 끄기") { _, _ -> stopEngine() }
                    .setNegativeButton("취소", null)
                    .show()
            }
        }
    }

    private fun flattenThenStop() {
        busy = true
        val dlg = AlertDialog.Builder(this).setTitle("정리 중").setMessage("보유 종목을 시장가로 파는 중입니다…")
            .setCancelable(false).show()
        thread {
            Local.http("/api/flatten", "POST")
            var left = -1
            for (i in 0 until 60) {  // 최대 2분
                Thread.sleep(2000)
                val st = Local.state() ?: break
                left = st.optJSONArray("positions")?.length() ?: 0
                if (left == 0 || !st.optBoolean("flattening")) break
            }
            ui.post {
                dlg.dismiss()
                busy = false
                if (left > 0) Toast.makeText(this, "${left}개는 팔지 못했습니다 (장이 닫혔거나 주문 실패). 대시보드 로그를 확인하세요", Toast.LENGTH_LONG).show()
                stopEngine()
            }
        }
    }

    private fun stopEngine() {
        EngineService.stop(this)
        statusView.text = "끄는 중…"
    }

    private fun startEngine() {
        if (Build.VERSION.SDK_INT >= 33 &&
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
        }
        val pm = getSystemService(PowerManager::class.java)
        if (Build.VERSION.SDK_INT >= 23 && !pm.isIgnoringBatteryOptimizations(packageName)) {
            AlertDialog.Builder(this)
                .setTitle("배터리 최적화 제외")
                .setMessage("배터리 절약 때문에 엔진이 멈추지 않도록, 다음 화면에서 '허용'을 눌러 주세요.")
                .setPositiveButton("확인") { _, _ ->
                    @SuppressLint("BatteryLife")
                    val i = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:$packageName"))
                    runCatching { startActivity(i) }
                    launch()
                }
                .setNegativeButton("나중에") { _, _ -> launch() }
                .show()
            return
        }
        launch()
    }

    private fun launch() {
        val env = EnvFile(File(filesDir, ".env"))
        val go = {
            File(filesDir, "status.json").delete()
            EngineService.start(this)
            statusView.text = "엔진을 켜는 중…"
        }
        if (env["MODE"] == "live") {
            AlertDialog.Builder(this)
                .setTitle("💰 실거래 모드")
                .setMessage("실제 돈으로 주문합니다. 자본 ${env["CAPITAL_KRW"]}원 / ${env["CAPITAL_USD"]}달러, 일일 손실 한도 -${env["DAILY_LOSS_PCT"].ifEmpty { "2" }}%. 시작할까요?")
                .setPositiveButton("시작") { _, _ -> go() }
                .setNegativeButton("취소", null)
                .show()
        } else go()
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (web.canGoBack()) web.goBack() else moveTaskToBack(true)  // 뒤로 가기로 앱이 꺼지지 않게
    }
}
