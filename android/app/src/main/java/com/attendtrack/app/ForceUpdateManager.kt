package com.attendtrack.app

import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.widget.Toast
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL

object ForceUpdateManager {
    private var activeDialog: AlertDialog? = null
    @Volatile
    private var isDownloading = false

    fun checkAndEnforce(activity: Activity, manual: Boolean) {
        val cachedForced = ReminderPrefs.loadForcedUpdate(activity)
        if (cachedForced != null && BuildConfig.VERSION_CODE >= cachedForced.versionCode) {
            ReminderPrefs.saveForcedUpdate(activity, null)
        } else if (cachedForced != null && BuildConfig.VERSION_CODE < cachedForced.versionCode) {
            showForceUpdateDialog(activity, cachedForced)
        }

        Thread {
            try {
                val conn = (URL(BuildConfig.VERSION_CHECK_URL).openConnection() as HttpURLConnection).apply {
                    connectTimeout = 15_000
                    readTimeout = 20_000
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
                        showForceUpdateDialog(activity, state)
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

    private fun showForceUpdateDialog(activity: Activity, state: ForcedUpdateState) {
        if (activity.isFinishing || activity.isDestroyed) return
        if (activeDialog?.isShowing == true) return

        val message = buildString {
            append("A new version of AttendTrack (v${state.versionName}) is required to continue.\n\n")
            append("Installed: v${BuildConfig.VERSION_NAME}\n")
            append("Latest: v${state.versionName}\n")
            if (state.releaseNotes.isNotBlank()) {
                append("\nWhat's new:\n${state.releaseNotes}")
            }
        }

        val dialog = AlertDialog.Builder(activity)
            .setTitle("Update Required")
            .setMessage(message)
            .setCancelable(false)
            .setPositiveButton("Update Now", null)
            .create()

        dialog.setCanceledOnTouchOutside(false)
        dialog.show()
        activeDialog = dialog

        val updateBtn = dialog.getButton(AlertDialog.BUTTON_POSITIVE)
        updateBtn.setOnClickListener {
            if (isDownloading) return@setOnClickListener
            downloadAndInstallApk(activity, state.apkUrl) { statusText, stillBusy ->
                activity.runOnUiThread {
                    updateBtn.text = statusText
                    updateBtn.isEnabled = !stillBusy
                }
            }
        }
    }

    private fun downloadAndInstallApk(
        activity: Activity,
        apkUrl: String,
        onProgress: (String, Boolean) -> Unit
    ) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
            !activity.packageManager.canRequestPackageInstalls()
        ) {
            Toast.makeText(
                activity,
                "Please allow 'Install unknown apps' for AttendTrack, then tap Update Now again.",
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
        onProgress("Downloading...", true)

        Thread {
            try {
                val updatesDir = File(activity.cacheDir, "updates").apply { mkdirs() }
                val apkFile = File(updatesDir, "AttendTrack-update.apk")

                val conn = (URL(apkUrl).openConnection() as HttpURLConnection).apply {
                    connectTimeout = 20_000
                    readTimeout = 60_000
                    instanceFollowRedirects = true
                }
                if (conn.responseCode !in 200..299) {
                    throw IllegalStateException("HTTP ${conn.responseCode}")
                }
                conn.inputStream.use { input ->
                    FileOutputStream(apkFile).use { output ->
                        input.copyTo(output)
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
                    onProgress("Update Now", false)
                    try {
                        activity.startActivity(installIntent)
                    } catch (_: Exception) {
                        openInBrowser(activity, apkUrl)
                    }
                }
            } catch (_: Exception) {
                activity.runOnUiThread {
                    isDownloading = false
                    onProgress("Update Now", false)
                    Toast.makeText(
                        activity,
                        "Opening browser to download update...",
                        Toast.LENGTH_SHORT
                    ).show()
                    openInBrowser(activity, apkUrl)
                }
            }
        }.start()
    }

    private fun openInBrowser(activity: Activity, url: String) {
        try {
            activity.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        } catch (_: Exception) {
            // Ignore if no browser
        }
    }
}
