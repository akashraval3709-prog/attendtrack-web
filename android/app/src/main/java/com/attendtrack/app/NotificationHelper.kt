package com.attendtrack.app

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat

object NotificationHelper {
    private val SOUND_RES_MAP = mapOf(
        "bell" to R.raw.bell,
        "chime" to R.raw.chime,
        "alert" to R.raw.alert,
        "soft" to R.raw.soft,
        "twinkle" to R.raw.twinkle,
        "splashes" to R.raw.splashes,
        "ingenious" to R.raw.ingenious,
        "granules" to R.raw.granules,
    )

    private var activePlayer: MediaPlayer? = null

    fun channelIdFor(soundId: String): String {
        val clean = ReminderPrefs.sanitizeSoundId(soundId)
        return "attendtrack_reminder_${clean}_v1"
    }

    fun soundUriFor(context: Context, soundId: String): Uri {
        val clean = ReminderPrefs.sanitizeSoundId(soundId)
        val resId = SOUND_RES_MAP[clean] ?: R.raw.bell
        return Uri.parse("android.resource://${context.packageName}/$resId")
    }

    fun hasNotificationPermission(context: Context): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return true
        return ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.POST_NOTIFICATIONS
        ) == PackageManager.PERMISSION_GRANTED
    }

    fun ensureChannels(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val attrs = AudioAttributes.Builder()
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT)
            .build()

        val labels = mapOf(
            "bell" to "Attendance Reminder (Classic Bell)",
            "chime" to "Attendance Reminder (Warm Chime)",
            "alert" to "Attendance Reminder (Loud Alert)",
            "soft" to "Attendance Reminder (Soft Tone)",
            "twinkle" to "Attendance Reminder (Twinkle)",
            "splashes" to "Attendance Reminder (Splashes)",
            "ingenious" to "Attendance Reminder (Ingenious)",
            "granules" to "Attendance Reminder (Granules)",
        )

        for ((id, label) in labels) {
            val channelId = channelIdFor(id)
            if (manager.getNotificationChannel(channelId) == null) {
                val channel = NotificationChannel(
                    channelId,
                    label,
                    NotificationManager.IMPORTANCE_HIGH
                ).apply {
                    description = "Offline daily reminder to mark attendance in AttendTrack"
                    enableVibration(true)
                    vibrationPattern = longArrayOf(0, 250, 150, 250)
                    setSound(soundUriFor(context, id), attrs)
                }
                manager.createNotificationChannel(channel)
            }
        }
    }

    fun previewSound(context: Context, soundId: String) {
        val clean = ReminderPrefs.sanitizeSoundId(soundId)
        val resId = SOUND_RES_MAP[clean] ?: R.raw.bell
        try {
            activePlayer?.release()
            val player = MediaPlayer.create(context.applicationContext, resId)
            activePlayer = player
            player?.setOnCompletionListener { mp ->
                mp.release()
                if (activePlayer === mp) activePlayer = null
            }
            player?.start()
        } catch (_: Exception) {
            // Ignore audio playback errors
        }
    }

    fun showAttendanceNotification(context: Context, soundId: String): Boolean {
        if (!hasNotificationPermission(context)) return false
        ensureChannels(context)

        val clean = ReminderPrefs.sanitizeSoundId(soundId)
        val intent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val pendingIntent = PendingIntent.getActivity(
            context,
            2001,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notification = NotificationCompat.Builder(context, channelIdFor(clean))
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle("AttendTrack Reminder")
            .setContentText("Please mark today's attendance! Tap to log lectures & fixed tasks.")
            .setStyle(
                NotificationCompat.BigTextStyle().bigText(
                    "Don't forget to mark today's attendance in AttendTrack. Tap to log your lectures and fixed tasks."
                )
            )
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setSound(soundUriFor(context, clean))
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)
            .build()

        NotificationManagerCompat.from(context).notify(1001, notification)
        return true
    }
}
