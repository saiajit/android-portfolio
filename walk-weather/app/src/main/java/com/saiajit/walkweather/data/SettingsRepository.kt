package com.saiajit.walkweather.data

import android.content.Context
import androidx.core.content.edit
import com.saiajit.walkweather.domain.ActiveHours
import com.saiajit.walkweather.domain.ReminderState
import com.saiajit.walkweather.domain.TemperatureUnit
import com.saiajit.walkweather.domain.WalkRule
import java.time.Instant

data class Settings(
    val enabled: Boolean = true,
    val rule: WalkRule = WalkRule(),
    val activeHours: ActiveHours = ActiveHours(),
)

class SettingsRepository(context: Context) {
    private val prefs = context.applicationContext.getSharedPreferences("walk_weather", Context.MODE_PRIVATE)

    fun load(): Settings {
        val defaults = Settings()
        return Settings(
            enabled = prefs.getBoolean(KEY_ENABLED, defaults.enabled),
            rule = WalkRule(
                minTemperatureExclusive = prefs.getFloat(KEY_MIN_TEMP, defaults.rule.minTemperatureExclusive.toFloat()).toDouble(),
                maxWindMph = prefs.getFloat(KEY_MAX_WIND, defaults.rule.maxWindMph.toFloat()).toDouble(),
                unit = TemperatureUnit.entries.firstOrNull { it.name == prefs.getString(KEY_UNIT, null) }
                    ?: defaults.rule.unit,
            ),
            activeHours = runCatching {
                ActiveHours(
                    startHour = prefs.getInt(KEY_START_HOUR, defaults.activeHours.startHour),
                    endHour = prefs.getInt(KEY_END_HOUR, defaults.activeHours.endHour),
                )
            }.getOrDefault(defaults.activeHours),
        )
    }

    fun save(settings: Settings) = prefs.edit {
        putBoolean(KEY_ENABLED, settings.enabled)
        putFloat(KEY_MIN_TEMP, settings.rule.minTemperatureExclusive.toFloat())
        putFloat(KEY_MAX_WIND, settings.rule.maxWindMph.toFloat())
        putString(KEY_UNIT, settings.rule.unit.name)
        putInt(KEY_START_HOUR, settings.activeHours.startHour)
        putInt(KEY_END_HOUR, settings.activeHours.endHour)
    }

    fun loadReminderState(): ReminderState {
        val last = prefs.getLong(KEY_LAST_NOTIFIED, -1L)
        return ReminderState(
            lastNotifiedAt = if (last >= 0) Instant.ofEpochMilli(last) else null,
            notifiedDuringCurrentStreak = prefs.getBoolean(KEY_STREAK, false),
        )
    }

    fun saveReminderState(state: ReminderState) = prefs.edit {
        val last = state.lastNotifiedAt
        if (last == null) remove(KEY_LAST_NOTIFIED) else putLong(KEY_LAST_NOTIFIED, last.toEpochMilli())
        putBoolean(KEY_STREAK, state.notifiedDuringCurrentStreak)
    }

    private companion object {
        const val KEY_ENABLED = "enabled"
        const val KEY_MIN_TEMP = "min_temp"
        const val KEY_MAX_WIND = "max_wind_mph"
        const val KEY_UNIT = "unit"
        const val KEY_START_HOUR = "start_hour"
        const val KEY_END_HOUR = "end_hour"
        const val KEY_LAST_NOTIFIED = "last_notified_ms"
        const val KEY_STREAK = "notified_this_streak"
    }
}
