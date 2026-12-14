package com.pixeltrading.app

import android.app.Activity
import android.app.AlertDialog
import android.graphics.Color
import android.os.Bundle
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.widget.ArrayAdapter
import android.widget.Button
import android.widget.CheckBox
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Spinner
import android.widget.TextView
import android.widget.Toast
import java.io.File
import kotlin.concurrent.thread

/** 설정 화면: 자주 바꾸는 값은 칸으로, 나머지는 '고급 설정'에 KEY=값 줄로. 저장하면 앱 저장공간의 .env 에 쓴다. */
class SettingsActivity : Activity() {
    private lateinit var env: EnvFile
    private val fields = LinkedHashMap<String, View>()
    private lateinit var form: LinearLayout
    private lateinit var advanced: EditText
    private lateinit var liveOk: CheckBox
    private lateinit var ipView: TextView

    private val choices = mapOf(
        "MODE" to listOf("demo" to "DEMO · 가상 시세, 가상 주문", "dry" to "DRY · 토스 실제 시세, 가상 주문", "live" to "LIVE · 실제 주문 (실제 돈)"),
        "STYLE" to listOf("day" to "단타 · 당일 매매, 마감 전 전부 청산", "swing" to "스윙 · 며칠~2주"),
        "APPROVAL_MODE" to listOf("auto" to "자동 · CEO 가 바로 결재", "ask" to "승인 · 내가 대시보드·텔레그램에서 승인해야 매수"),
    )

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        env = EnvFile(File(filesDir, ".env"))
        val dp = resources.displayMetrics.density
        form = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding((16 * dp).toInt(), (12 * dp).toInt(), (16 * dp).toInt(), (24 * dp).toInt())
            setBackgroundColor(Color.parseColor("#F4F1E8"))
        }
        title("설정")
        note("바꾼 설정은 엔진을 '정지' 후 다시 '시작'하면 적용됩니다. 키는 이 폰의 앱 저장공간에만 저장됩니다.")

        section("실행")
        choice("MODE", "실행 모드")
        liveOk = CheckBox(this).apply {
            text = "실제 돈으로 주문하는 것을 이해했습니다 (LIVE 에 필요)"
            isChecked = env["LIVE_CONFIRM"] == "I_UNDERSTAND_REAL_MONEY"
        }
        form.addView(liveOk)
        choice("STYLE", "매매 스타일")
        choice("APPROVAL_MODE", "결재 방식")

        section("토스증권 Open API")
        ipView = note("지금 이 폰의 공인 IP 확인 중…")
        note("토스증권 WTS > 설정 > Open API > 허용 IP 관리에 위 IP 를 등록해야 합니다. " +
            "와이파이를 바꾸거나 모바일 데이터로 바뀌면 IP 가 달라져 주문이 막힙니다. 집 와이파이에서 쓰세요.")
        text("TOSS_CLIENT_ID", "client_id")
        text("TOSS_CLIENT_SECRET", "client_secret", secret = true)
        text("TOSS_ACCOUNT_SEQ", "계좌 번호(accountSeq) · 비우면 첫 번째 계좌")

        section("종목과 자본")
        text("SYMBOLS", "종목 (코드=이름, 콤마로 구분)")
        text("CAPITAL_KRW", "엔진에 맡길 원화", number = true)
        text("CAPITAL_USD", "엔진에 맡길 달러", number = true)

        section("안전장치")
        text("DAILY_LOSS_PCT", "일일 최대 손실 % (닿으면 그날 신규 매수 중단)", number = true)
        text("MAX_ORDERS_PER_DAY", "하루 최대 매수 주문 횟수", number = true)
        text("MAX_POSITION_PCT", "종목당 최대 비중 %", number = true)

        section("텔레그램 알림 (선택)")
        text("TELEGRAM_BOT_TOKEN", "봇 토큰", secret = true)
        text("TELEGRAM_CHAT_ID", "chat id")

        section("고급 설정")
        note("그 밖의 설정을 KEY=값 으로 한 줄에 하나씩 적습니다. 예: DAY_FLATTEN_MIN=15, TM_ENABLED=true. " +
            "전체 목록은 저장소의 .env.example 에 있습니다.")
        advanced = EditText(this).apply {
            setText(env.values.filterKeys { it !in fields && it != "LIVE_CONFIRM" }
                .entries.joinToString("\n") { "${it.key}=${it.value}" })
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_MULTI_LINE or InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS
            minLines = 4
            gravity = Gravity.TOP
            typeface = android.graphics.Typeface.MONOSPACE
            textSize = 13f
        }
        form.addView(advanced, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))

        form.addView(Button(this).apply { text = "저장"; setOnClickListener { save() } },
            LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = (16 * dp).toInt() })
        setContentView(ScrollView(this).apply { addView(form) })

        thread {
            val ip = Local.publicIp()
            runOnUiThread { ipView.text = if (ip != null) "지금 이 폰의 공인 IP: $ip" else "공인 IP 를 확인하지 못했습니다 (인터넷 연결 확인)" }
        }
    }

    private fun title(t: String) = form.addView(TextView(this).apply { text = t; textSize = 22f; setTextColor(Color.BLACK) })

    private fun section(t: String) = form.addView(TextView(this).apply {
        text = t; textSize = 17f; setTextColor(Color.parseColor("#2A5BD7")); setPadding(0, 32, 0, 4)
    })

    private fun note(t: String): TextView = TextView(this).apply {
        text = t; textSize = 12f; setTextColor(Color.DKGRAY)
    }.also { form.addView(it) }

    private fun label(t: String) = form.addView(TextView(this).apply { text = t; textSize = 13f; setTextColor(Color.BLACK); setPadding(0, 16, 0, 0) })

    private fun text(key: String, l: String, secret: Boolean = false, number: Boolean = false) {
        label(l)
        val e = EditText(this).apply {
            setText(env[key])
            isSingleLine = true
            inputType = when {
                secret -> InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
                number -> InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_FLAG_DECIMAL
                else -> InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS
            }
        }
        form.addView(e, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
        fields[key] = e
    }

    private fun choice(key: String, l: String) {
        label(l)
        val opts = choices.getValue(key)
        val s = Spinner(this).apply {
            adapter = ArrayAdapter(this@SettingsActivity, android.R.layout.simple_spinner_dropdown_item, opts.map { it.second })
            setSelection(opts.indexOfFirst { it.first == env[key] }.coerceAtLeast(0))
        }
        form.addView(s, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
        fields[key] = s
    }

    private fun value(key: String): String = when (val v = fields.getValue(key)) {
        is Spinner -> choices.getValue(key)[v.selectedItemPosition].first
        is EditText -> v.text.toString().trim()
        else -> ""
    }

    private fun save() {
        val mode = value("MODE")
        if (mode != "demo" && (value("TOSS_CLIENT_ID").isEmpty() || value("TOSS_CLIENT_SECRET").isEmpty())) {
            return toast("DRY/LIVE 모드에는 토스 client_id 와 client_secret 이 필요합니다")
        }
        if (mode == "live" && !liveOk.isChecked) {
            return toast("LIVE 모드는 '실제 돈으로 주문하는 것을 이해했습니다'에 체크해야 합니다")
        }
        val write = {
            val out = EnvFile(File(filesDir, ".env.new"))
            out.values.clear()
            advanced.text.toString().lines().forEach { raw ->
                val line = raw.trim()
                if (line.isNotEmpty() && !line.startsWith("#") && line.contains("=")) {
                    out[line.substringBefore("=").trim()] = line.substringAfter("=").trim()
                }
            }
            fields.keys.forEach { k -> out[k] = value(k) }
            out["LIVE_CONFIRM"] = if (mode == "live" && liveOk.isChecked) "I_UNDERSTAND_REAL_MONEY" else ""
            out.values.entries.removeIf { it.value.isEmpty() }
            out.save()
            File(filesDir, ".env.new").renameTo(File(filesDir, ".env"))
            toast("저장했습니다. 엔진을 정지 후 다시 시작하면 적용됩니다")
            finish()
        }
        if (mode == "live" && env["MODE"] != "live") {
            AlertDialog.Builder(this).setTitle("💰 실거래로 바꿉니다")
                .setMessage("다음 시작부터 실제 돈으로 주문합니다. DRY 모드로 충분히 지켜보셨나요?")
                .setPositiveButton("저장") { _, _ -> write() }
                .setNegativeButton("취소", null).show()
        } else write()
    }

    private fun toast(t: String) = Toast.makeText(this, t, Toast.LENGTH_LONG).show()
}
