package com.timebox.relay

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.widget.ArrayAdapter
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.Spinner
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.UUID

/**
 * Lightweight Timebox Relay Android Companion activity:
 * - Schedule a local AlarmManager countdown with a safe Level 2 `resume_link`
 * - View active scheduled alarms persisted across reboots
 * - Cancel any active alarm in 1 tap
 * - Test the 1-tap Resume Session intent directly
 */
class MainActivity : AppCompatActivity() {

    private lateinit var scheduler: TimeboxAlarmScheduler

    private lateinit var titleInput: EditText
    private lateinit var minutesInput: EditText
    private lateinit var sessionIdInput: EditText
    private lateinit var resumeTokenInput: EditText
    private lateinit var targetAiSpinner: Spinner
    private lateinit var permissionStatusText: TextView
    private lateinit var activeAlarmsContainer: LinearLayout
    private lateinit var emptyStateText: TextView

    private val requestNotificationPermission =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            val msg = if (granted) {
                "Notification permission granted."
            } else {
                "Notification permission denied — enable it in Settings to receive alarm alerts."
            }
            Toast.makeText(this, msg, Toast.LENGTH_SHORT).show()
            updatePermissionStatus()
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        scheduler = TimeboxAlarmScheduler(this)
        TimeboxAlarmReceiver.ensureNotificationChannel(this)

        titleInput = findViewById(R.id.input_title)
        minutesInput = findViewById(R.id.input_minutes)
        sessionIdInput = findViewById(R.id.input_session_id)
        resumeTokenInput = findViewById(R.id.input_resume_token)
        targetAiSpinner = findViewById(R.id.spinner_target_ai)
        permissionStatusText = findViewById(R.id.text_permission_status)
        activeAlarmsContainer = findViewById(R.id.container_active_alarms)
        emptyStateText = findViewById(R.id.text_empty_alarms)

        val aiOptions = TargetAi.entries.map { it.displayName }
        targetAiSpinner.adapter = ArrayAdapter(
            this,
            android.R.layout.simple_spinner_dropdown_item,
            aiOptions,
        )

        findViewById<Button>(R.id.btn_schedule_alarm).setOnClickListener {
            handleScheduleAlarm()
        }

        findViewById<Button>(R.id.btn_test_resume).setOnClickListener {
            handleTestResumeIntent()
        }

        findViewById<Button>(R.id.btn_exact_alarm_settings).setOnClickListener {
            openExactAlarmSettings()
        }

        maybeRequestNotificationPermission()
        updatePermissionStatus()
        renderActiveAlarms()
    }

    override fun onResume() {
        super.onResume()
        updatePermissionStatus()
        renderActiveAlarms()
    }

    private fun handleScheduleAlarm() {
        val title = titleInput.text.toString().trim().ifEmpty { "Focused Timebox Sprint" }
        val minutes = minutesInput.text.toString().trim().toLongOrNull()
        if (minutes == null || minutes < 1L || minutes > 43_200L) {
            Toast.makeText(this, "Enter a duration between 1 and 43200 minutes.", Toast.LENGTH_SHORT).show()
            return
        }

        val targetAi = TargetAi.entries.getOrElse(targetAiSpinner.selectedItemPosition) { TargetAi.CHATGPT }
        val sessionId = sessionIdInput.text.toString().trim()
        val resumeToken = resumeTokenInput.text.toString().trim()
        val nowMs = System.currentTimeMillis()
        val deadlineMs = nowMs + minutes * 60_000L

        val spec = TimeboxAlarmSpec(
            alarmId = "alm_${UUID.randomUUID().toString().replace("-", "").take(12)}",
            sessionId = sessionId,
            title = title,
            deadlineEpochMs = deadlineMs,
            targetAi = targetAi,
            resumeToken = resumeToken,
            resumeLink = TimeboxResumeLinks.buildResumeLink(
                targetAi = targetAi,
                title = title,
                sessionId = sessionId,
                resumeToken = resumeToken,
            ),
            deliveryMode = DeliveryMode.RESUME_LINK,
            status = AlarmStatus.SCHEDULED,
            createdAtEpochMs = nowMs,
        )

        val scheduled = scheduler.schedule(spec)
        val modeLabel = if (scheduled.exactScheduled) "exact" else "inexact fallback"
        Toast.makeText(
            this,
            "Scheduled ${minutes}m alarm ($modeLabel) for ${targetAi.displayName}.",
            Toast.LENGTH_SHORT,
        ).show()

        renderActiveAlarms()
    }

    private fun handleTestResumeIntent() {
        val title = titleInput.text.toString().trim().ifEmpty { "Focused Timebox Sprint" }
        val targetAi = TargetAi.entries.getOrElse(targetAiSpinner.selectedItemPosition) { TargetAi.CHATGPT }
        val sessionId = sessionIdInput.text.toString().trim()
        val resumeToken = resumeTokenInput.text.toString().trim()

        val resumeLink = TimeboxResumeLinks.buildResumeLink(
            targetAi = targetAi,
            title = title,
            sessionId = sessionId,
            resumeToken = resumeToken,
        )
        openResumeLink(resumeLink)
    }

    private fun openResumeLink(url: String) {
        if (!url.startsWith("https://") || TimeboxSecurity.containsSecretPattern(url)) {
            Toast.makeText(this, "Blocked unsafe resume link.", Toast.LENGTH_SHORT).show()
            return
        }
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url))
        try {
            startActivity(intent)
        } catch (_: Exception) {
            Toast.makeText(this, "No browser or AI app available to open link.", Toast.LENGTH_SHORT).show()
        }
    }

    private fun renderActiveAlarms() {
        activeAlarmsContainer.removeAllViews()
        val active = scheduler.listActiveAlarms()
        emptyStateText.visibility = if (active.isEmpty()) TextView.VISIBLE else TextView.GONE

        val formatter = SimpleDateFormat("HH:mm:ss (MMM d)", Locale.getDefault())
        for (alarm in active) {
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(0, 12, 0, 12)
            }

            val exactLabel = if (alarm.exactScheduled) "Exact" else "Inexact fallback"
            val summary = TextView(this).apply {
                text = "${alarm.title}\n" +
                    "Fires at ${formatter.format(Date(alarm.deadlineEpochMs))} · ${alarm.targetAi.displayName} · $exactLabel"
            }

            val actions = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
            }

            val resumeBtn = Button(this).apply {
                text = "Resume"
                setOnClickListener { openResumeLink(alarm.resolvedResumeLink()) }
            }

            val cancelBtn = Button(this).apply {
                text = "Cancel"
                setOnClickListener {
                    scheduler.cancel(alarm.alarmId)
                    Toast.makeText(this@MainActivity, "Cancelled alarm.", Toast.LENGTH_SHORT).show()
                    renderActiveAlarms()
                }
            }

            actions.addView(resumeBtn)
            actions.addView(cancelBtn)
            row.addView(summary)
            row.addView(actions)
            activeAlarmsContainer.addView(row)
        }
    }

    private fun maybeRequestNotificationPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS,
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) {
                requestNotificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }
    }

    private fun openExactAlarmSettings() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val intent = Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM).apply {
                data = Uri.parse("package:$packageName")
            }
            try {
                startActivity(intent)
            } catch (_: Exception) {
                Toast.makeText(this, "Open Android Settings → Alarms & reminders.", Toast.LENGTH_SHORT).show()
            }
        } else {
            Toast.makeText(this, "Exact alarms are automatically permitted on Android 11 and below.", Toast.LENGTH_SHORT).show()
        }
    }

    private fun updatePermissionStatus() {
        val notifGranted = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS,
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
        val exactGranted = scheduler.canScheduleExactAlarms()
        permissionStatusText.text = buildString {
            append("Notifications: ")
            append(if (notifGranted) "Granted" else "Not granted")
            append(" · Exact Alarms: ")
            append(if (exactGranted) "Granted" else "Fallback (inexact)")
        }
    }
}
