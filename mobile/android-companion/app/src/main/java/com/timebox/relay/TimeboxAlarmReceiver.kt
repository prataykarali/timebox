package com.timebox.relay

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat

/**
 * Triggered by Android [android.app.AlarmManager] when a Timebox session reaches its deadline.
 *
 * Posts a high-priority local notification with sound/vibration, the session title, and a
 * 1-tap "Resume Session" [PendingIntent] opening the secret-free Level 2 `resume_link`
 * (ChatGPT, Claude, or Gemini).
 */
class TimeboxAlarmReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        val alarmId = intent.getStringExtra(TimeboxAlarmScheduler.EXTRA_ALARM_ID).orEmpty()
        val sessionId = intent.getStringExtra(TimeboxAlarmScheduler.EXTRA_SESSION_ID).orEmpty()
        val rawTitle = intent.getStringExtra(TimeboxAlarmScheduler.EXTRA_TITLE) ?: "Timebox Session"
        val title = TimeboxSecurity.redactSecrets(rawTitle)
        val targetAi = TargetAi.fromWire(intent.getStringExtra(TimeboxAlarmScheduler.EXTRA_TARGET_AI))
        val resumeToken = intent.getStringExtra(TimeboxAlarmScheduler.EXTRA_RESUME_TOKEN).orEmpty()
        val rawLink = intent.getStringExtra(TimeboxAlarmScheduler.EXTRA_RESUME_LINK).orEmpty()

        val safeResumeLink = if (
            rawLink.startsWith("https://") && !TimeboxSecurity.containsSecretPattern(rawLink)
        ) {
            rawLink
        } else {
            TimeboxResumeLinks.buildResumeLink(
                targetAi = targetAi,
                title = title,
                sessionId = sessionId,
                resumeToken = resumeToken,
            )
        }

        val scheduler = TimeboxAlarmScheduler(context)
        if (alarmId.isNotEmpty()) {
            scheduler.markFired(alarmId)
        }

        ensureNotificationChannel(context)

        if (!canPostNotifications(context)) {
            return
        }

        val resumeIntent = Intent(Intent.ACTION_VIEW, Uri.parse(safeResumeLink)).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val requestCode = (alarmId.ifEmpty { title }).hashCode() and 0x7fffffff
        val resumePendingIntent = PendingIntent.getActivity(
            context,
            requestCode,
            resumeIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )

        val soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
        val notification = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle("Timebox Expired: $title")
            .setContentText("Tap to resume in ${targetAi.displayName} (Level 2 resume link)")
            .setStyle(
                NotificationCompat.BigTextStyle().bigText(
                    "Session \"$title\" reached its hard stop. Tap Resume Session to open ${targetAi.displayName} with your safe Level 2 resume link.",
                ),
            )
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setSound(soundUri)
            .setVibrate(longArrayOf(0L, 250L, 150L, 250L))
            .setAutoCancel(true)
            .setContentIntent(resumePendingIntent)
            .addAction(
                android.R.drawable.ic_media_play,
                "Resume Session",
                resumePendingIntent,
            )
            .build()

        NotificationManagerCompat.from(context).notify(requestCode, notification)
    }

    private fun canPostNotifications(context: Context): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            return true
        }
        return ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.POST_NOTIFICATIONS,
        ) == PackageManager.PERMISSION_GRANTED
    }

    companion object {
        const val CHANNEL_ID = "timebox_relay_alarms"
        private const val CHANNEL_NAME = "Timebox Relay Alarms"
        private const val CHANNEL_DESCRIPTION =
            "High-priority local alarms for Timebox session deadlines with 1-tap Resume Session handoff."

        fun ensureNotificationChannel(context: Context) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
            val manager =
                context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val existing = manager.getNotificationChannel(CHANNEL_ID)
            if (existing != null) return

            val channel = NotificationChannel(
                CHANNEL_ID,
                CHANNEL_NAME,
                NotificationManager.IMPORTANCE_HIGH,
            ).apply {
                description = CHANNEL_DESCRIPTION
                enableVibration(true)
                vibrationPattern = longArrayOf(0L, 250L, 150L, 250L)
            }
            manager.createNotificationChannel(channel)
        }
    }
}
