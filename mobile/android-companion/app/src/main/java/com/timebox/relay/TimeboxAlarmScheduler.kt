package com.timebox.relay

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject

/**
 * Schedules, cancels, persists, and boot-reschedules Timebox alarms using Android [AlarmManager].
 *
 * Uses [AlarmManager.setExactAndAllowWhileIdle] when exact alarm permission is available,
 * and gracefully falls back to [AlarmManager.setAndAllowWhileIdle] otherwise so countdown
 * alerts still fire reliably without crashing on Android 12+ devices.
 */
class TimeboxAlarmScheduler(private val context: Context) {

    private val alarmManager: AlarmManager =
        context.getSystemService(Context.ALARM_SERVICE) as AlarmManager

    private val prefs =
        context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    /**
     * Returns true if this device/app is currently permitted to schedule exact alarms.
     */
    fun canScheduleExactAlarms(): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            alarmManager.canScheduleExactAlarms()
        } else {
            true
        }
    }

    /**
     * Schedules an alarm with [AlarmManager] and persists it in [SharedPreferences]
     * so it survives process death and device reboot.
     */
    fun schedule(spec: TimeboxAlarmSpec): TimeboxAlarmSpec {
        val safeSpec = spec.copy(
            title = TimeboxSecurity.redactSecrets(spec.title),
            resumeLink = spec.resolvedResumeLink(),
            status = AlarmStatus.SCHEDULED,
        )
        val pendingIntent = buildAlarmPendingIntent(safeSpec)
        val usedExact = registerWithAlarmManager(safeSpec.deadlineEpochMs, pendingIntent)

        val persisted = safeSpec.copy(exactScheduled = usedExact)
        upsertAlarm(persisted)
        return persisted
    }

    /**
     * Cancels a scheduled alarm in [AlarmManager] and updates local persistence.
     */
    fun cancel(alarmId: String): Boolean {
        val existing = getAlarm(alarmId) ?: return false
        val pendingIntent = buildAlarmPendingIntent(existing)
        alarmManager.cancel(pendingIntent)
        pendingIntent.cancel()

        val updated = existing.copy(status = AlarmStatus.CANCELLED)
        upsertAlarm(updated)
        return true
    }

    /**
     * Marks an alarm as fired after [TimeboxAlarmReceiver] posts its notification.
     */
    fun markFired(alarmId: String) {
        val existing = getAlarm(alarmId) ?: return
        if (existing.status == AlarmStatus.CANCELLED) return
        upsertAlarm(existing.copy(status = AlarmStatus.FIRED))
    }

    /**
     * Re-registers all persisted future [AlarmStatus.SCHEDULED] alarms after a device reboot.
     * Returns the number of alarms re-registered.
     */
    fun rescheduleAllFutureAlarms(nowEpochMs: Long = System.currentTimeMillis()): Int {
        var rescheduledCount = 0
        val current = listAlarms()
        val updated = current.map { spec ->
            if (spec.status == AlarmStatus.SCHEDULED && spec.deadlineEpochMs > nowEpochMs) {
                val pi = buildAlarmPendingIntent(spec)
                val usedExact = registerWithAlarmManager(spec.deadlineEpochMs, pi)
                rescheduledCount += 1
                spec.copy(exactScheduled = usedExact)
            } else {
                spec
            }
        }
        saveAllAlarms(updated)
        return rescheduledCount
    }

    fun getAlarm(alarmId: String): TimeboxAlarmSpec? =
        listAlarms().firstOrNull { it.alarmId == alarmId }

    fun listAlarms(): List<TimeboxAlarmSpec> {
        val raw = prefs.getString(KEY_ALARMS_JSON, null) ?: return emptyList()
        return try {
            val array = JSONArray(raw)
            buildList {
                for (i in 0 until array.length()) {
                    val obj = array.optJSONObject(i) ?: continue
                    add(TimeboxAlarmSpec.fromJson(obj))
                }
            }.sortedBy { it.deadlineEpochMs }
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun listActiveAlarms(nowEpochMs: Long = System.currentTimeMillis()): List<TimeboxAlarmSpec> =
        listAlarms().filter { it.status == AlarmStatus.SCHEDULED && it.deadlineEpochMs > nowEpochMs }

    private fun registerWithAlarmManager(triggerAtMs: Long, pendingIntent: PendingIntent): Boolean {
        val canExact = canScheduleExactAlarms()
        if (canExact) {
            try {
                alarmManager.setExactAndAllowWhileIdle(
                    AlarmManager.RTC_WAKEUP,
                    triggerAtMs,
                    pendingIntent,
                )
                return true
            } catch (_: SecurityException) {
                // Fall back to inexact alarm if exact alarm permission was revoked at runtime.
            }
        }

        alarmManager.setAndAllowWhileIdle(
            AlarmManager.RTC_WAKEUP,
            triggerAtMs,
            pendingIntent,
        )
        return false
    }

    private fun buildAlarmPendingIntent(spec: TimeboxAlarmSpec): PendingIntent {
        val intent = Intent(context.applicationContext, TimeboxAlarmReceiver::class.java).apply {
            action = ACTION_TIMEBOX_ALARM_EXPIRED
            putExtra(EXTRA_ALARM_ID, spec.alarmId)
            putExtra(EXTRA_SESSION_ID, spec.sessionId)
            putExtra(EXTRA_TITLE, spec.title)
            putExtra(EXTRA_TARGET_AI, spec.targetAi.wireValue)
            putExtra(EXTRA_RESUME_TOKEN, spec.resumeToken)
            putExtra(EXTRA_RESUME_LINK, spec.resolvedResumeLink())
            putExtra(EXTRA_DELIVERY_MODE, spec.deliveryMode.wireValue)
        }

        val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        return PendingIntent.getBroadcast(
            context.applicationContext,
            spec.requestCode(),
            intent,
            flags,
        )
    }

    private fun upsertAlarm(spec: TimeboxAlarmSpec) {
        val remaining = listAlarms().filterNot { it.alarmId == spec.alarmId }
        val next = (remaining + spec)
            .sortedByDescending { it.createdAtEpochMs }
            .take(MAX_STORED_ALARMS)
        saveAllAlarms(next)
    }

    private fun saveAllAlarms(alarms: List<TimeboxAlarmSpec>) {
        val array = JSONArray()
        alarms.forEach { spec ->
            array.put(spec.toJson())
        }
        prefs.edit().putString(KEY_ALARMS_JSON, array.toString()).apply()
    }

    companion object {
        const val PREFS_NAME = "timebox_relay_alarms"
        const val KEY_ALARMS_JSON = "scheduled_alarms_v1"
        const val MAX_STORED_ALARMS = 50

        const val ACTION_TIMEBOX_ALARM_EXPIRED = "com.timebox.relay.ACTION_ALARM_EXPIRED"
        const val EXTRA_ALARM_ID = "extra_alarm_id"
        const val EXTRA_SESSION_ID = "extra_session_id"
        const val EXTRA_TITLE = "extra_title"
        const val EXTRA_TARGET_AI = "extra_target_ai"
        const val EXTRA_RESUME_TOKEN = "extra_resume_token"
        const val EXTRA_RESUME_LINK = "extra_resume_link"
        const val EXTRA_DELIVERY_MODE = "extra_delivery_mode"
    }
}
