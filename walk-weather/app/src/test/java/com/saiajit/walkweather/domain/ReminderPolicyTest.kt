package com.saiajit.walkweather.domain

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDateTime
import java.time.ZoneId

class ReminderPolicyTest {
    private val zone = ZoneId.of("America/Chicago")
    private val policy = ReminderPolicy(ActiveHours(startHour = 7, endHour = 20), zone)

    private fun at(day: Int, hour: Int, minute: Int = 0) =
        LocalDateTime.of(2026, 12, day, hour, minute).atZone(zone).toInstant()

    @Test fun `first good check during active hours notifies`() {
        val d = policy.decide(at(1, 9), conditionsGood = true, state = ReminderState())
        assertTrue(d.notify)
        assertEquals(at(1, 9), d.newState.lastNotifiedAt)
        assertTrue(d.newState.notifiedDuringCurrentStreak)
    }

    @Test fun `bad conditions never notify and end the streak`() {
        val state = ReminderState(at(1, 9), notifiedDuringCurrentStreak = true)
        val d = policy.decide(at(1, 10), conditionsGood = false, state = state)
        assertFalse(d.notify)
        assertFalse(d.newState.notifiedDuringCurrentStreak)
        assertEquals(at(1, 9), d.newState.lastNotifiedAt)
    }

    @Test fun `staying good all afternoon notifies only once`() {
        var state = ReminderState()
        var count = 0
        for (halfHour in 0 until 16) { // 9:00 to 16:30 every 30 min
            val d = policy.decide(at(1, 9 + halfHour / 2, (halfHour % 2) * 30), true, state)
            if (d.notify) count++
            state = d.newState
        }
        assertEquals(1, count)
    }

    @Test fun `good overnight waits for active hours then notifies`() {
        val night = policy.decide(at(1, 5), conditionsGood = true, state = ReminderState())
        assertFalse(night.notify)
        val morning = policy.decide(at(1, 7), conditionsGood = true, state = night.newState)
        assertTrue(morning.notify)
    }

    @Test fun `end hour is exclusive`() {
        assertFalse(policy.decide(at(1, 20), true, ReminderState()).notify)
        assertTrue(policy.decide(at(1, 19, 59), true, ReminderState()).notify)
    }

    @Test fun `flapping around the threshold is held back by the cooldown`() {
        val first = policy.decide(at(1, 9), true, ReminderState())
        val dip = policy.decide(at(1, 9, 30), false, first.newState)
        val backUp = policy.decide(at(1, 10), true, dip.newState)
        assertFalse("within 3h cooldown", backUp.notify)

        val later = policy.decide(at(1, 12, 30), true, backUp.newState)
        assertTrue("cooldown over, new good stretch", later.notify)
    }

    @Test fun `still good the next morning gives a new reminder`() {
        val day1 = policy.decide(at(1, 15), true, ReminderState())
        val day2 = policy.decide(at(2, 8), true, day1.newState)
        assertTrue(day2.notify)
    }

    @Test fun `overnight window wraps midnight`() {
        val hours = ActiveHours(startHour = 22, endHour = 6)
        assertTrue(hours.contains(23))
        assertTrue(hours.contains(2))
        assertFalse(hours.contains(6))
        assertFalse(hours.contains(12))
    }

    @Test fun `equal start and end means any time`() {
        assertTrue(ActiveHours(0, 0).contains(3))
    }
}
