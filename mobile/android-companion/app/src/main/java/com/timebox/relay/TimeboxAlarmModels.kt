package com.timebox.relay

import org.json.JSONObject
import java.net.URLEncoder
import java.nio.charset.StandardCharsets

/**
 * Supported consumer AI targets for Level 2 1-tap `resume_link` handoff.
 */
enum class TargetAi(
    val wireValue: String,
    val displayName: String,
    val baseUrl: String,
) {
    CHATGPT("chatgpt", "ChatGPT", "https://chatgpt.com/?q="),
    CLAUDE("claude", "Claude", "https://claude.ai/new?q="),
    GEMINI("gemini", "Gemini", "https://gemini.google.com/app?q=");

    companion object {
        fun fromWire(value: String?): TargetAi {
            val normalized = value?.trim()?.lowercase().orEmpty()
            return entries.firstOrNull { it.wireValue == normalized } ?: CHATGPT
        }
    }
}

/**
 * Delivery level for an alarm.
 * - [RESUME_LINK] (Level 2, safe default): Local notification + 1-tap resume link, zero API keys.
 * - [API_DISPATCH] (Level 3, explicit opt-in on Relay Worker): Recorded for display parity;
 *   the Android companion never stores or sends provider API keys.
 */
enum class DeliveryMode(val wireValue: String) {
    RESUME_LINK("resume_link"),
    API_DISPATCH("api_dispatch");

    companion object {
        fun fromWire(value: String?): DeliveryMode {
            val normalized = value?.trim()?.lowercase().orEmpty()
            return entries.firstOrNull { it.wireValue == normalized } ?: RESUME_LINK
        }
    }
}

enum class AlarmStatus(val wireValue: String) {
    SCHEDULED("scheduled"),
    FIRED("fired"),
    CANCELLED("cancelled");

    companion object {
        fun fromWire(value: String?): AlarmStatus {
            val normalized = value?.trim()?.lowercase().orEmpty()
            return entries.firstOrNull { it.wireValue == normalized } ?: SCHEDULED
        }
    }
}

/**
 * Persistent specification for a locally scheduled Timebox Relay alarm.
 */
data class TimeboxAlarmSpec(
    val alarmId: String,
    val sessionId: String,
    val title: String,
    val deadlineEpochMs: Long,
    val targetAi: TargetAi = TargetAi.CHATGPT,
    val resumeToken: String = "",
    val resumeLink: String = "",
    val deliveryMode: DeliveryMode = DeliveryMode.RESUME_LINK,
    val status: AlarmStatus = AlarmStatus.SCHEDULED,
    val createdAtEpochMs: Long = System.currentTimeMillis(),
    val exactScheduled: Boolean = false,
) {
    /**
     * Deterministic PendingIntent request code scoped to [alarmId].
     */
    fun requestCode(): Int = alarmId.hashCode() and 0x7fffffff

    /**
     * Returns a validated, secret-free Level 2 resume link for this alarm.
     */
    fun resolvedResumeLink(): String {
        val candidate = resumeLink.trim()
        if (candidate.startsWith("https://") && !TimeboxSecurity.containsSecretPattern(candidate)) {
            return candidate
        }
        return TimeboxResumeLinks.buildResumeLink(
            targetAi = targetAi,
            title = title,
            sessionId = sessionId,
            resumeToken = resumeToken,
        )
    }

    fun toJson(): JSONObject = JSONObject().apply {
        put("alarmId", alarmId)
        put("sessionId", sessionId)
        put("title", TimeboxSecurity.redactSecrets(title))
        put("deadlineEpochMs", deadlineEpochMs)
        put("targetAi", targetAi.wireValue)
        put("resumeToken", resumeToken)
        put("resumeLink", resolvedResumeLink())
        put("deliveryMode", deliveryMode.wireValue)
        put("status", status.wireValue)
        put("createdAtEpochMs", createdAtEpochMs)
        put("exactScheduled", exactScheduled)
    }

    companion object {
        fun fromJson(json: JSONObject): TimeboxAlarmSpec {
            val targetAi = TargetAi.fromWire(json.optString("targetAi"))
            val title = json.optString("title", "Timebox Session")
            val sessionId = json.optString("sessionId", "")
            val resumeToken = json.optString("resumeToken", "")
            val rawLink = json.optString("resumeLink", "")
            val safeLink = if (rawLink.startsWith("https://") && !TimeboxSecurity.containsSecretPattern(rawLink)) {
                rawLink
            } else {
                TimeboxResumeLinks.buildResumeLink(targetAi, title, sessionId, resumeToken)
            }

            return TimeboxAlarmSpec(
                alarmId = json.getString("alarmId"),
                sessionId = sessionId,
                title = TimeboxSecurity.redactSecrets(title),
                deadlineEpochMs = json.getLong("deadlineEpochMs"),
                targetAi = targetAi,
                resumeToken = resumeToken,
                resumeLink = safeLink,
                deliveryMode = DeliveryMode.fromWire(json.optString("deliveryMode")),
                status = AlarmStatus.fromWire(json.optString("status")),
                createdAtEpochMs = json.optLong("createdAtEpochMs", System.currentTimeMillis()),
                exactScheduled = json.optBoolean("exactScheduled", false),
            )
        }
    }
}

/**
 * Secret-redaction guardrails ensuring no raw API keys or bearer tokens ever appear
 * in notifications, persisted alarms, or Level 2 `resume_link` URLs.
 */
object TimeboxSecurity {
    private val SECRET_PATTERNS = listOf(
        Regex("""sk-ant-[A-Za-z0-9_\-]{12,}"""),
        Regex("""sk-[A-Za-z0-9_\-]{16,}"""),
        Regex("""AIza[0-9A-Za-z_\-]{20,}"""),
        Regex("""Bearer\s+[A-Za-z0-9._\-]{12,}""", RegexOption.IGNORE_CASE),
    )

    fun containsSecretPattern(value: String): Boolean =
        SECRET_PATTERNS.any { it.containsMatchIn(value) }

    fun redactSecrets(value: String): String {
        var sanitized = value
        for (pattern in SECRET_PATTERNS) {
            sanitized = pattern.replace(sanitized, "[REDACTED]")
        }
        return sanitized
    }
}

/**
 * Safe Level 2 `resume_link` generator matching Timebox Relay (`server/src/deeplink.ts`).
 */
object TimeboxResumeLinks {
    fun buildResumePrompt(
        title: String,
        sessionId: String = "",
        resumeToken: String = "",
    ): String {
        val safeTitle = TimeboxSecurity.redactSecrets(title.trim().ifEmpty { "Timebox Session" })
        val safeToken = resumeToken.trim()
        val safeSession = sessionId.trim()

        return when {
            safeToken.startsWith("tb_res_") ->
                "Continue my Timebox session on \"$safeTitle\" using resume token $safeToken. Call get_resume_context(resume_token=\"$safeToken\") to restore the approved snapshot."
            safeSession.isNotEmpty() ->
                "[Timebox: EXPIRED] Session \"$safeTitle\" ($safeSession) reached its hard stop. Give me a concise recap and the single clearest next step."
            else ->
                "[Timebox: EXPIRED] Session \"$safeTitle\" reached its hard stop. Give me a concise recap and the single clearest next step."
        }
    }

    fun buildResumeLink(
        targetAi: TargetAi,
        title: String,
        sessionId: String = "",
        resumeToken: String = "",
    ): String {
        val prompt = buildResumePrompt(title = title, sessionId = sessionId, resumeToken = resumeToken)
        val encoded = URLEncoder.encode(prompt, StandardCharsets.UTF_8.name()).replace("+", "%20")
        return "${targetAi.baseUrl}$encoded"
    }
}
