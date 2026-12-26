package com.timebox.relay

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class TimeboxAlarmModelsTest {

    @Test
    fun `round trips TimeboxAlarmSpec through JSON cleanly`() {
        val original = TimeboxAlarmSpec(
            alarmId = "alm_123456789abc",
            sessionId = "tb_sess_42",
            title = "Ship OAuth2 PKCE flow",
            deadlineEpochMs = 1_800_000_000_000L,
            targetAi = TargetAi.CLAUDE,
            resumeToken = "tb_res_opaqueToken1234567890",
            deliveryMode = DeliveryMode.RESUME_LINK,
            status = AlarmStatus.SCHEDULED,
            createdAtEpochMs = 1_799_998_500_000L,
            exactScheduled = true,
        )

        val restored = TimeboxAlarmSpec.fromJson(original.toJson())
        assertEquals(original.alarmId, restored.alarmId)
        assertEquals(original.sessionId, restored.sessionId)
        assertEquals(original.title, restored.title)
        assertEquals(original.deadlineEpochMs, restored.deadlineEpochMs)
        assertEquals(TargetAi.CLAUDE, restored.targetAi)
        assertEquals(original.resumeToken, restored.resumeToken)
        assertEquals(DeliveryMode.RESUME_LINK, restored.deliveryMode)
        assertEquals(AlarmStatus.SCHEDULED, restored.status)
        assertTrue(restored.resolvedResumeLink().startsWith("https://claude.ai/new?q="))
        assertTrue(restored.resolvedResumeLink().contains("tb_res_opaqueToken1234567890"))
    }

    @Test
    fun `never embeds raw API keys or bearer tokens in resume links`() {
        val leakedTitle = "Debug sk-proj-1234567890abcdefghij and Bearer superSecretToken12345"
        val link = TimeboxResumeLinks.buildResumeLink(
            targetAi = TargetAi.CHATGPT,
            title = leakedTitle,
            resumeToken = "tb_res_safeOpaqueToken987654",
        )

        assertTrue(link.startsWith("https://chatgpt.com/?q="))
        assertFalse(link.contains("sk-proj-1234567890abcdefghij"))
        assertFalse(link.contains("superSecretToken12345"))
        assertFalse(TimeboxSecurity.containsSecretPattern(link))
    }
}
