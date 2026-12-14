package com.pixeltrading.app

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.wifi.WifiManager
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import com.chaquo.python.Python
import com.chaquo.python.android.AndroidPlatform

/**
 * 매매 엔진 서비스. 상시 알림(포그라운드 서비스)으로 돌아서 화면을 꺼도, 다른 앱을 써도 계속 돈다.
 * 별도 프로세스(:engine)에서 파이썬 engine.app.start() 를 실행하고, 끌 때는 프로세스째 끝낸다.
 */
class EngineService : Service() {
    private var thread: Thread? = null
    private var wake: PowerManager.WakeLock? = null
    private var wifi: WifiManager.WifiLock? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        startInForeground()
        if (thread != null) return START_STICKY
        wake = (getSystemService(Context.POWER_SERVICE) as PowerManager)
            .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "PixelTrading:engine").apply { acquire() }
        @Suppress("DEPRECATION")
        wifi = (applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager)
            .createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "PixelTrading:engine").apply { acquire() }
        EnvFile.ensureDefault(java.io.File(filesDir, ".env"))
        thread = Thread({
            try {
                if (!Python.isStarted()) Python.start(AndroidPlatform(this))
                Python.getInstance().getModule("engine.app").callAttr("start", filesDir.absolutePath)
            } catch (e: Throwable) {
                java.io.File(filesDir, "status.json").writeText(
                    org.json.JSONObject(mapOf("state" to "error", "msg" to "엔진 오류: ${e.message}")).toString())
            }
            stopSelf()  // 엔진이 스스로 끝나면 (설정 오류 등) 서비스도 끝낸다
        }, "engine").also { it.start() }
        return START_STICKY  // 시스템이 메모리 때문에 죽이면 다시 켠다
    }

    override fun onDestroy() {
        try {
            if (Python.isStarted()) Python.getInstance().getModule("engine.app").callAttr("stop")
        } catch (_: Throwable) {
        }
        thread?.join(8_000)  // 엔진이 상태를 저장하고 끝날 때까지 (기록은 바뀔 때마다 저장돼 있음)
        runCatching { wake?.release() }
        runCatching { wifi?.release() }
        super.onDestroy()
        // 파이썬은 한 프로세스에서 다시 시작할 수 없으니 프로세스째 끝낸다 (다음 시작은 깨끗하게)
        android.os.Process.killProcess(android.os.Process.myPid())
    }

    private fun startInForeground() {
        val nm = getSystemService(NotificationManager::class.java)
        if (Build.VERSION.SDK_INT >= 26) {
            nm.createNotificationChannel(NotificationChannel(CH, "매매 엔진", NotificationManager.IMPORTANCE_LOW))
        }
        val open = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val b = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(this, CH) else @Suppress("DEPRECATION") Notification.Builder(this)
        val n = b.setContentTitle("픽셀 트레이딩 엔진 작동 중")
            .setContentText("앱을 켜 둔 동안 자동매매합니다. 탭하면 대시보드")
            .setSmallIcon(R.drawable.ic_launcher)
            .setContentIntent(open)
            .setOngoing(true)
            .build()
        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        } else {
            startForeground(1, n)
        }
    }

    companion object {
        const val CH = "engine"

        fun start(ctx: Context) {
            val i = Intent(ctx, EngineService::class.java)
            if (Build.VERSION.SDK_INT >= 26) ctx.startForegroundService(i) else ctx.startService(i)
        }

        fun stop(ctx: Context) {
            ctx.stopService(Intent(ctx, EngineService::class.java))
        }
    }
}
