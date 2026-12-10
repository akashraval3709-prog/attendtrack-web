package com.attendtrack.app

import android.app.Activity
import android.app.Dialog
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL

object ForceUpdateManager {
    private var activeDialog: Dialog? = null
    private var progressBarRef: ProgressBar? = null
    private var statusTextRef: TextView? = null
    private var updateBtnRef: Button? = null
    @Volatile
    private var isDownloading = false

    fun checkAndEnforce(activity: Activity, manual: Boolean) {
        val cachedForced = ReminderPrefs.loadForcedUpdate(activity)
        if (cachedForced != null && BuildConfig.VERSION_CODE >= cachedForced.versionCode) {
            ReminderPrefs.saveForcedUpdate(activity, null)
        } else if (cachedForced != null && BuildConfig.VERSION_CODE < cachedForced.versionCode) {
            showBlockingUpdateScreen(activity, cachedForced)
        }

        Thread {
            try {
                val conn = (URL(BuildConfig.VERSION_CHECK_URL).openConnection() as HttpURLConnection).apply {
                    connectTimeout = 45_000
                    readTimeout = 45_000
                    requestMethod = "GET"
                }
                val code = conn.responseCode
                if (code !in 200..299) {
                    if (manual) {
                        activity.runOnUiThread {
                            Toast.makeText(activity, "Could not check updates right now.", Toast.LENGTH_SHORT).show()
                        }
                    }
                    return@Thread
                }
                val body = conn.inputStream.bufferedReader().use { it.readText() }
                conn.disconnect()

                val json = JSONObject(body)
                val latestCode = json.optInt("latest_version_code", BuildConfig.VERSION_CODE)
                val minCode = json.optInt("min_version_code", 1)
                val latestName = json.optString("latest_version_name", BuildConfig.VERSION_NAME)
                val forceFlag = json.optBoolean("force_update", true)
                val apkUrl = json.optString("apk_url", "")
                val notes = json.optString("release_notes", "")

                val mustForce =
                    apkUrl.isNotBlank() &&
                        ((latestCode > BuildConfig.VERSION_CODE && forceFlag) ||
                            BuildConfig.VERSION_CODE < minCode)

                if (mustForce) {
                    val state = ForcedUpdateState(
                        versionCode = latestCode,
                        versionName = latestName,
                        apkUrl = apkUrl,
                        releaseNotes = notes,
                    )
                    ReminderPrefs.saveForcedUpdate(activity, state)
                    activity.runOnUiThread {
                        showBlockingUpdateScreen(activity, state)
                    }
                } else {
                    ReminderPrefs.saveForcedUpdate(activity, null)
                    activity.runOnUiThread {
                        activeDialog?.dismiss()
                        activeDialog = null
                        if (manual) {
                            Toast.makeText(
                                activity,
                                "AttendTrack v${BuildConfig.VERSION_NAME} is up to date.",
                                Toast.LENGTH_SHORT
                            ).show()
                        }
                    }
                }
            } catch (_: Exception) {
                if (manual) {
                    activity.runOnUiThread {
                        Toast.makeText(activity, "Connect to internet to check for updates.", Toast.LENGTH_SHORT).show()
                    }
                }
            }
        }.start()
    }

    private fun dp(activity: Activity, value: Int): Int =
        (value * activity.resources.displayMetrics.density).toInt()

    private fun showBlockingUpdateScreen(activity: Activity, state: ForcedUpdateState) {
        if (activity.isFinishing || activity.isDestroyed) return
        if (activeDialog?.isShowing == true) return

        val root = LinearLayout(activity).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setBackgroundColor(Color.parseColor("#F8FAFC"))
            setPadding(dp(activity, 24), dp(activity, 32), dp(activity, 24), dp(activity, 32))
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        val card = LinearLayout(activity).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(dp(activity, 24), dp(activity, 28), dp(activity, 24), dp(activity, 24))
            background = GradientDrawable().apply {
                setColor(Color.WHITE)
                cornerRadius = dp(activity, 20).toFloat()
                setStroke(dp(activity, 1), Color.parseColor("#E2E8F0"))
            }
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            )
        }

        val iconView = ImageView(activity).apply {
            setImageResource(R.mipmap.ic_launcher)
            layoutParams = LinearLayout.LayoutParams(dp(activity, 72), dp(activity, 72)).apply {
                bottomMargin = dp(activity, 16)
            }
        }

        val badge = TextView(activity).apply {
            text = "NEW UPDATE AVAILABLE"
            textSize = 11f
            setTypeface(null, Typeface.BOLD)
            setTextColor(Color.parseColor("#1D4ED8"))
            setPadding(dp(activity, 12), dp(activity, 5), dp(activity, 12), dp(activity, 5))
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#DBEAFE"))
                cornerRadius = dp(activity, 99).toFloat()
            }
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(activity, 12)
            }
        }

        val title = TextView(activity).apply {
            text = "Update AttendTrack to v${state.versionName}"
            textSize = 20f
            gravity = Gravity.CENTER
            setTypeface(null, Typeface.BOLD)
            setTextColor(Color.parseColor("#0F172A"))
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(activity, 8)
            }
        }

        val subtitle = TextView(activity).apply {
            text = buildString {
                append("Installed: v${BuildConfig.VERSION_NAME}  ->  New: v${state.versionName}\n\n")
                append("Please update to continue using AttendTrack.")
                if (state.releaseNotes.isNotBlank()) {
                    append("\n\nWhat's new:\n${state.releaseNotes}")
                }
            }
            textSize = 14f
            gravity = Gravity.CENTER
            setTextColor(Color.parseColor("#475569"))
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(activity, 18)
            }
        }

        val progressBar = ProgressBar(
            activity,
            null,
            android.R.attr.progressBarStyleHorizontal
        ).apply {
            max = 100
            progress = 0
            visibility = View.GONE
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                dp(activity, 8)
            ).apply {
                bottomMargin = dp(activity, 8)
            }
        }

        val statusText = TextView(activity).apply {
            text = ""
            textSize = 12f
            gravity = Gravity.CENTER
            setTextColor(Color.parseColor("#1D4ED8"))
            visibility = View.GONE
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(activity, 14)
            }
        }

        val updateBtn = Button(activity).apply {
            text = "Update Now"
            isAllCaps = false
            textSize = 16f
            setTypeface(null, Typeface.BOLD)
            setTextColor(Color.WHITE)
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#4F46E5"))
                cornerRadius = dp(activity, 14).toFloat()
            }
            minimumHeight = dp(activity, 50)
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            )
        }

        card.addView(iconView)
        card.addView(badge)
        card.addView(title)
        card.addView(subtitle)
        card.addView(progressBar)
        card.addView(statusText)
        card.addView(updateBtn)
        root.addView(card)

        val dialog = Dialog(activity, android.R.style.Theme_Light_NoTitleBar).apply {
            setContentView(root)
            setCancelable(false)
            setCanceledOnTouchOutside(false)
            setOnKeyListener { _, keyCode, _ -> keyCode == KeyEvent.KEYCODE_BACK }
        }
        dialog.show()

        activeDialog = dialog
        progressBarRef = progressBar
        statusTextRef = statusText
        updateBtnRef = updateBtn

        updateBtn.setOnClickListener {
            if (isDownloading) return@setOnClickListener
            downloadAndInstallApk(activity, state.apkUrl)
        }
    }

    private fun downloadAndInstallApk(activity: Activity, apkUrl: String) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
            !activity.packageManager.canRequestPackageInstalls()
        ) {
            Toast.makeText(
                activity,
                "Please turn ON 'Allow from this source', then come back and tap Update Now.",
                Toast.LENGTH_LONG
            ).show()
            try {
                activity.startActivity(
                    Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:${activity.packageName}")
                    )
                )
            } catch (_: Exception) {
                openInBrowser(activity, apkUrl)
            }
            return
        }

        isDownloading = true
        activity.runOnUiThread {
            progressBarRef?.visibility = View.VISIBLE
            progressBarRef?.isIndeterminate = true
            statusTextRef?.visibility = View.VISIBLE
            statusTextRef?.text = "Starting download..."
            updateBtnRef?.isEnabled = false
            updateBtnRef?.text = "Downloading Update..."
        }

        Thread {
            try {
                val updatesDir = File(activity.cacheDir, "updates").apply { mkdirs() }
                val apkFile = File(updatesDir, "AttendTrack-update.apk")

                val conn = (URL(apkUrl).openConnection() as HttpURLConnection).apply {
                    connectTimeout = 25_000
                    readTimeout = 90_000
                    instanceFollowRedirects = true
                }
                if (conn.responseCode !in 200..299) {
                    throw IllegalStateException("HTTP ${conn.responseCode}")
                }
                val totalBytes = conn.contentLengthLong
                conn.inputStream.use { input ->
                    FileOutputStream(apkFile).use { output ->
                        val buffer = ByteArray(16 * 1024)
                        var downloaded = 0L
                        var read: Int
                        while (input.read(buffer).also { read = it } != -1) {
                            output.write(buffer, 0, read)
                            downloaded += read
                            if (totalBytes > 0) {
                                val pct = ((downloaded * 100) / totalBytes).toInt().coerceIn(0, 100)
                                val mbDone = String.format("%.1f", downloaded / (1024f * 1024f))
                                val mbTotal = String.format("%.1f", totalBytes / (1024f * 1024f))
                                activity.runOnUiThread {
                                    progressBarRef?.isIndeterminate = false
                                    progressBarRef?.progress = pct
                                    statusTextRef?.text = "Downloading $pct% ($mbDone / $mbTotal MB)"
                                }
                            }
                        }
                    }
                }
                conn.disconnect()

                val contentUri = FileProvider.getUriForFile(
                    activity,
                    "${activity.packageName}.fileprovider",
                    apkFile
                )

                val installIntent = Intent(Intent.ACTION_VIEW).apply {
                    setDataAndType(contentUri, "application/vnd.android.package-archive")
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }

                activity.runOnUiThread {
                    isDownloading = false
                    progressBarRef?.isIndeterminate = false
                    progressBarRef?.progress = 100
                    statusTextRef?.text = "Download complete! Tap Install in the popup."
                    updateBtnRef?.isEnabled = true
                    updateBtnRef?.text = "Install Update"
                    try {
                        activity.startActivity(installIntent)
                    } catch (_: Exception) {
                        openInBrowser(activity, apkUrl)
                    }
                }
            } catch (_: Exception) {
                activity.runOnUiThread {
                    isDownloading = false
                    progressBarRef?.visibility = View.GONE
                    statusTextRef?.text = "Download failed. Check internet and tap Update Now."
                    updateBtnRef?.isEnabled = true
                    updateBtnRef?.text = "Update Now"
                }
            }
        }.start()
    }

    private fun openInBrowser(activity: Activity, url: String) {
        try {
            activity.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        } catch (_: Exception) {
            // Ignore
        }
    }
}
