package com.timebox.relay

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Re-registers all persisted future Timebox alarms with [android.app.AlarmManager]
 * after the device finishes booting (`ACTION_BOOT_COMPLETED` / `ACTION_LOCKED_BOOT_COMPLETED`).
 */
class BootRescheduleReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        val action = intent.action ?: return
        if (
            action == Intent.ACTION_BOOT_COMPLETED ||
            action == Intent.ACTION_LOCKED_BOOT_COMPLETED
        ) {
            val scheduler = TimeboxAlarmScheduler(context)
            scheduler.rescheduleAllFutureAlarms()
        }
    }
}
