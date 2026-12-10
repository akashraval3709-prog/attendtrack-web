package com.attendtrack.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        val config = ReminderPrefs.loadReminder(context)
        if (config.enabled) {
            NotificationHelper.showAttendanceNotification(context, config.soundId)
            ReminderScheduler.scheduleNext(context)
        }
    }
}
