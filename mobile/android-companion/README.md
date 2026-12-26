# Timebox Relay — Android `AlarmManager` Companion

A lightweight, native Android (Kotlin + Gradle) companion app scaffold that pairs with **Timebox Relay** to deliver reliable local countdown alarms and **1-tap Level 2 `resume_link` handoff** into **ChatGPT**, **Claude**, or **Gemini** — even when your phone screen is locked, Doze mode is active, or your browser tabs are closed.

---

## Architecture

```text
mobile/android-companion/
├── settings.gradle.kts
├── build.gradle.kts
├── gradle.properties
└── app/
    ├── build.gradle.kts
    ├── proguard-rules.pro
    └── src/
        ├── main/
        │   ├── AndroidManifest.xml
        │   ├── java/com/timebox/relay/
        │   │   ├── TimeboxAlarmModels.kt     # TimeboxAlarmSpec, TargetAi, DeliveryMode, secret-free resume_link builder
        │   │   ├── TimeboxAlarmScheduler.kt  # AlarmManager (exact + graceful inexact fallback) + SharedPreferences store
        │   │   ├── TimeboxAlarmReceiver.kt   # Expiry BroadcastReceiver -> high-priority notification + 1-tap Resume Session
        │   │   ├── BootRescheduleReceiver.kt # Re-registers future alarms on ACTION_BOOT_COMPLETED
        │   │   └── MainActivity.kt           # Schedule countdown, view/cancel active alarms, test Resume Session intent
        │   └── res/
        │       ├── layout/activity_main.xml
        │       └── values/{strings.xml,themes.xml}
        └── test/java/com/timebox/relay/
            └── TimeboxAlarmModelsTest.kt     # JSON serialization + secret-free resume_link unit tests
```

### How It Works

1. **Schedule (`TimeboxAlarmScheduler`)**:
   - Persists each `TimeboxAlarmSpec` (`alarmId`, `sessionId`, `title`, `deadlineEpochMs`, `targetAi`, `resumeToken`, `resumeLink`, `deliveryMode`) in `SharedPreferences` (`timebox_relay_alarms`).
   - Registers a wakeup alarm with Android `AlarmManager.setExactAndAllowWhileIdle(...)` when exact alarm permission is granted, and gracefully falls back to `AlarmManager.setAndAllowWhileIdle(...)` when `SCHEDULE_EXACT_ALARM` is unavailable (never crashes).
2. **Survive Reboots (`BootRescheduleReceiver`)**:
   - Android clears `AlarmManager` registrations on reboot. `BootRescheduleReceiver` listens for `ACTION_BOOT_COMPLETED` (and `ACTION_LOCKED_BOOT_COMPLETED`) and calls `TimeboxAlarmScheduler.rescheduleAllFutureAlarms()`.
3. **Expiry & 1-Tap Handoff (`TimeboxAlarmReceiver`)**:
   - Posts a high-priority `NotificationCompat` alert on the `timebox_relay_alarms` channel (sound + vibration + session title).
   - Attaches a **Resume Session** `PendingIntent` (`Intent.ACTION_VIEW`) targeting the validated, secret-free Level 2 `resume_link` (`https://chatgpt.com/?q=...`, `https://claude.ai/new?q=...`, or `https://gemini.google.com/app?q=...`).

---

## Setup & Build Instructions

### Prerequisites
- **Android Studio** (Ladybug / 2024.2+) or **Android SDK Command-Line Tools** with **SDK 35** and **JDK 17**.
- **Gradle 8.9+** (or generate the Gradle wrapper once via `gradle wrapper`).

### Build Debug APK
```bash
cd mobile/android-companion

# If using a local Gradle installation to bootstrap the wrapper:
gradle wrapper --gradle-version 8.9

# Build the debug APK:
./gradlew assembleDebug

# Run JVM unit tests:
./gradlew testDebugUnitTest
```

The debug APK is written to:
```text
app/build/outputs/apk/debug/app-debug.apk
```

Install onto a connected device or emulator:
```bash
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

---

## Permissions Guide

Declared in `app/src/main/AndroidManifest.xml`:

| Permission | Purpose | Runtime Behavior |
| --- | --- | --- |
| `POST_NOTIFICATIONS` | Display high-priority alarm alerts on Android 13+ (API 33+) | Requested by `MainActivity` at launch; `TimeboxAlarmReceiver` checks permission before notifying. |
| `SCHEDULE_EXACT_ALARM` | Fire countdown alarms on the exact second via `setExactAndAllowWhileIdle` | Optional — if not granted in Android Settings (*Alarms & reminders*), `TimeboxAlarmScheduler` gracefully falls back to `setAndAllowWhileIdle`. |
| `RECEIVE_BOOT_COMPLETED` | Re-register future alarms after device restart | Handled automatically by `BootRescheduleReceiver`. |
| `VIBRATE` | Tactile alert pattern on alarm expiry | Configured on the `timebox_relay_alarms` notification channel. |

---

## Honest Platform Notes & Security Boundaries

- **Reliable local alerts while locked or offline:** Android `AlarmManager` wakes the device independently of browser tabs, chat webviews, or server connectivity and delivers a local notification with a 1-tap **Resume Session** action.
- **Level 2 `resume_link` only (zero secrets on device):** This companion app never stores, logs, or embeds OpenAI / Anthropic / Google API keys or bearer tokens in intents, notifications, or URLs. Opaque `tb_res_<random>` resume tokens from Timebox Relay are passed safely in the `resume_link` prompt so your AI client can call `get_resume_context`.
- **No unprompted consumer chat injection:** Consumer **ChatGPT**, **Claude**, and **Gemini** Android apps do not allow external apps or background alarms to silently inject messages into an existing chat thread. Tapping **Resume Session** opens the target AI app via standard Android `ACTION_VIEW` App Links with your continuation prompt pre-filled.
- **Level 3 `api_dispatch` stays server-side:** Autonomous API calls (if explicitly opted in with `auto_execute: true`) are executed exclusively by your **Timebox Relay Cloudflare Worker** (`server/`) using server-side Worker secrets — never from the Android companion.
