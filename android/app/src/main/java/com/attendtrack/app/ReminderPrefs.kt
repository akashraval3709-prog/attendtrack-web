package com.attendtrack.app

import android.content.Context

data class ReminderConfig(
    val enabled: Boolean,
    val hour: Int,
    val minute: Int,
    val soundId: String,
)

data class ForcedUpdateState(
    val versionCode: Int,
    val versionName: String,
    val apkUrl: String,
    val releaseNotes: String,
)

object ReminderPrefs {
    private const val PREF_NAME = "attendtrack_prefs"
    private const val KEY_ENABLED = "reminder_enabled"
    private const val KEY_HOUR = "reminder_hour"
    private const val KEY_MINUTE = "reminder_minute"
    private const val KEY_SOUND = "reminder_sound"

    private const val KEY_FORCE_CODE = "force_update_code"
    private const val KEY_FORCE_NAME = "force_update_name"
    private const val KEY_FORCE_URL = "force_update_url"
    private const val KEY_FORCE_NOTES = "force_update_notes"

    private fun prefs(context: Context) =
        context.applicationContext.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)

    fun loadReminder(context: Context): ReminderConfig {
        val p = prefs(context)
        return ReminderConfig(
            enabled = p.getBoolean(KEY_ENABLED, false),
            hour = p.getInt(KEY_HOUR, 20).coerceIn(0, 23),
            minute = p.getInt(KEY_MINUTE, 30).coerceIn(0, 59),
            soundId = sanitizeSoundId(p.getString(KEY_SOUND, "bell")),
        )
    }

    fun saveReminder(context: Context, enabled: Boolean, hour: Int, minute: Int, soundId: String) {
        prefs(context).edit()
            .putBoolean(KEY_ENABLED, enabled)
            .putInt(KEY_HOUR, hour.coerceIn(0, 23))
            .putInt(KEY_MINUTE, minute.coerceIn(0, 59))
            .putString(KEY_SOUND, sanitizeSoundId(soundId))
            .apply()
    }

    fun sanitizeSoundId(raw: String?): String = when (raw) {
        "bell", "chime", "alert", "soft", "twinkle", "splashes", "ingenious", "granules" -> raw
        else -> "bell"
    }

    fun saveForcedUpdate(context: Context, state: ForcedUpdateState?) {
        val editor = prefs(context).edit()
        if (state == null) {
            editor.remove(KEY_FORCE_CODE)
                .remove(KEY_FORCE_NAME)
                .remove(KEY_FORCE_URL)
                .remove(KEY_FORCE_NOTES)
        } else {
            editor.putInt(KEY_FORCE_CODE, state.versionCode)
                .putString(KEY_FORCE_NAME, state.versionName)
                .putString(KEY_FORCE_URL, state.apkUrl)
                .putString(KEY_FORCE_NOTES, state.releaseNotes)
        }
        editor.apply()
    }

    fun loadForcedUpdate(context: Context): ForcedUpdateState? {
        val p = prefs(context)
        val code = p.getInt(KEY_FORCE_CODE, 0)
        if (code <= 0) return null
        val url = p.getString(KEY_FORCE_URL, "") ?: ""
        if (url.isBlank()) return null
        return ForcedUpdateState(
            versionCode = code,
            versionName = p.getString(KEY_FORCE_NAME, "New Version") ?: "New Version",
            apkUrl = url,
            releaseNotes = p.getString(KEY_FORCE_NOTES, "") ?: "",
        )
    }
}
