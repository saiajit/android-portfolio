package com.saiajit.walkweather.domain

import java.time.Duration
import java.time.Instant
import java.time.ZoneId

/**
 * Hours (0-23, local time) during which a reminder may fire. [endHour] is exclusive.
 * A window that wraps midnight (e.g. 22 to 6) is supported; equal start and end
 * means "any time".
 */
data class ActiveHours(val startHour: Int = 7, val endHour: Int = 20) {
    init {
        require(startHour in 0..23 && endHour in 0..23) { "Hours must be 0-23" }
    }

    fun contains(hour: Int): Boolean = when {
        startHour == endHour -> true
        startHour < endHour -> hour in startHour until endHour
        else -> hour >= startHour || hour < endHour
    }
}

/**
 * What the reminder logic remembers between checks.
 *
 * @property lastNotifiedAt when the last reminder was shown.
 * @property notifiedDuringCurrentStreak true once a reminder fired while conditions have
 *   stayed good; cleared as soon as conditions turn bad.
 */
data class ReminderState(
    val lastNotifiedAt: Instant? = null,
    val notifiedDuringCurrentStreak: Boolean = false,
)

/**
 * Decides whether a check should produce a notification. Without this the phone would
 * buzz every 30 minutes for as long as the weather stays nice.
 *
 * Fires when conditions are good, it is inside [activeHours], and:
 * - this good stretch has not already produced a reminder today, and
 * - at least [cooldown] has passed since the last reminder (stops spam when the
 *   temperature hovers around the threshold, e.g. 8.9 -> 8.1 -> 8.6).
 */
class ReminderPolicy(
    private val activeHours: ActiveHours,
    private val zone: ZoneId,
    private val cooldown: Duration = Duration.ofHours(3),
) {
    data class Decision(val notify: Boolean, val newState: ReminderState)

    fun decide(now: Instant, conditionsGood: Boolean, state: ReminderState): Decision {
        if (!conditionsGood) {
            return Decision(notify = false, newState = state.copy(notifiedDuringCurrentStreak = false))
        }

        val localNow = now.atZone(zone)
        val last = state.lastNotifiedAt
        val alreadyRemindedThisStretchToday = state.notifiedDuringCurrentStreak &&
            last != null &&
            last.atZone(zone).toLocalDate() == localNow.toLocalDate()
        val inCooldown = last != null && Duration.between(last, now) < cooldown

        val notify = activeHours.contains(localNow.hour) &&
            !alreadyRemindedThisStretchToday &&
            !inCooldown

        return if (notify) {
            Decision(notify = true, newState = ReminderState(lastNotifiedAt = now, notifiedDuringCurrentStreak = true))
        } else {
            Decision(notify = false, newState = state)
        }
    }
}
