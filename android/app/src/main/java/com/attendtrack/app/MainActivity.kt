package com.attendtrack.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import org.json.JSONObject
import java.io.IOException

class MainActivity : Activity() {
    private lateinit var webView: WebView
    private val appHost = "appassets.androidplatform.net"

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        NotificationHelper.ensureChannels(this)
        ReminderScheduler.scheduleNext(this)

        webView = WebView(this)
        setContentView(webView)

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            useWideViewPort = true
            loadWithOverviewMode = true
        }

        webView.addJavascriptInterface(AttendTrackBridge(), "AttendTrackNative")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView?,
                request: WebResourceRequest?
            ): WebResourceResponse? {
                val uri = request?.url ?: return null
                if (uri.host != appHost) return null
                return serveBundledAsset(uri.path ?: "/")
            }

            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val uri = request?.url ?: return false
                if (uri.host == appHost) return false
                return try {
                    startActivity(Intent(Intent.ACTION_VIEW, uri))
                    true
                } catch (_: Exception) {
                    false
                }
            }
        }

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState)
        } else {
            webView.loadUrl("https://$appHost/")
        }

        ForceUpdateManager.checkAndEnforce(this, manual = false)
    }

    override fun onResume() {
        super.onResume()
        ForceUpdateManager.checkAndEnforce(this, manual = false)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    @Suppress("DEPRECATION")
    override fun onBackPressed() {
        if (this::webView.isInitialized && webView.canGoBack()) {
            webView.goBack()
        } else {
            super.onBackPressed()
        }
    }

    private fun serveBundledAsset(rawPath: String): WebResourceResponse {
        val trimmed = rawPath.trimStart('/')
        val assetPath = if (trimmed.isEmpty()) "www/index.html" else "www/$trimmed"
        val stream = try {
            assets.open(assetPath)
        } catch (_: IOException) {
            try {
                assets.open("www/index.html")
            } catch (_: IOException) {
                return WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", emptyMap(), null)
            }
        }

        val effectivePath = if (trimmed.isEmpty() || !trimmed.contains('.')) "index.html" else trimmed
        val mime = when {
            effectivePath.endsWith(".html") -> "text/html"
            effectivePath.endsWith(".js") || effectivePath.endsWith(".mjs") -> "application/javascript"
            effectivePath.endsWith(".css") -> "text/css"
            effectivePath.endsWith(".json") || effectivePath.endsWith(".webmanifest") -> "application/manifest+json"
            effectivePath.endsWith(".svg") -> "image/svg+xml"
            effectivePath.endsWith(".png") -> "image/png"
            effectivePath.endsWith(".jpg") || effectivePath.endsWith(".jpeg") -> "image/jpeg"
            effectivePath.endsWith(".ico") -> "image/x-icon"
            else -> "application/octet-stream"
        }
        return WebResourceResponse(mime, "UTF-8", stream)
    }

    inner class AttendTrackBridge {
        @JavascriptInterface
        fun getAppVersionJson(): String {
            return JSONObject()
                .put("versionCode", BuildConfig.VERSION_CODE)
                .put("versionName", BuildConfig.VERSION_NAME)
                .toString()
        }

        @JavascriptInterface
        fun getReminderConfigJson(): String {
            val cfg = ReminderPrefs.loadReminder(this@MainActivity)
            return JSONObject()
                .put("enabled", cfg.enabled)
                .put("hour", cfg.hour)
                .put("minute", cfg.minute)
                .put("soundId", cfg.soundId)
                .put("hasNotificationPermission", NotificationHelper.hasNotificationPermission(this@MainActivity))
                .put("canScheduleExactAlarms", ReminderScheduler.canScheduleExactAlarms(this@MainActivity))
                .toString()
        }

        @JavascriptInterface
        fun saveReminderConfig(
            enabled: Boolean,
            hour: Int,
            minute: Int,
            soundId: String
        ): String {
            if (enabled && !NotificationHelper.hasNotificationPermission(this@MainActivity)) {
                return JSONObject()
                    .put("ok", false)
                    .put("needsPermission", true)
                    .put("message", "Please allow Notification permission to receive daily reminders.")
                    .toString()
            }
            ReminderPrefs.saveReminder(this@MainActivity, enabled, hour, minute, soundId)
            if (enabled) {
                ReminderScheduler.scheduleNext(this@MainActivity)
            } else {
                ReminderScheduler.cancel(this@MainActivity)
            }
            return JSONObject()
                .put("ok", true)
                .put("message", if (enabled) "Offline daily reminder saved." else "Daily reminder turned off.")
                .toString()
        }

        @JavascriptInterface
        fun previewSound(soundId: String) {
            NotificationHelper.previewSound(this@MainActivity, soundId)
        }

        @JavascriptInterface
        fun sendTestNotification(soundId: String): String {
            if (!NotificationHelper.hasNotificationPermission(this@MainActivity)) {
                return JSONObject()
                    .put("ok", false)
                    .put("needsPermission", true)
                    .put("message", "Please allow Notification permission first.")
                    .toString()
            }
            NotificationHelper.showAttendanceNotification(this@MainActivity, soundId)
            return JSONObject().put("ok", true).toString()
        }

        @JavascriptInterface
        fun requestNotificationPermission() {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                runOnUiThread {
                    requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1001)
                }
            }
        }

        @JavascriptInterface
        fun openExactAlarmSettings() {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                runOnUiThread {
                    try {
                        startActivity(
                            Intent(
                                Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                                Uri.parse("package:$packageName")
                            )
                        )
                    } catch (_: Exception) {
                        // Ignore
                    }
                }
            }
        }

        @JavascriptInterface
        fun checkForUpdates() {
            runOnUiThread {
                ForceUpdateManager.checkAndEnforce(this@MainActivity, manual = true)
            }
        }

        @JavascriptInterface
        fun openExternalUrl(url: String) {
            runOnUiThread {
                try {
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                } catch (_: Exception) {
                    // Ignore
                }
            }
        }
    }
}
