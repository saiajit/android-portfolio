package com.saiajit.walkweather.domain

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class WalkRuleTest {
    private val rule = WalkRule(minTemperatureExclusive = 8.0, maxWindMph = 7.0, unit = TemperatureUnit.FAHRENHEIT)

    private fun weather(temp: Double, wind: Double) =
        CurrentWeather(temperature = temp, unit = TemperatureUnit.FAHRENHEIT, windSpeedMph = wind)

    @Test fun `exactly 8 degrees is not above 8`() = assertFalse(rule.isGoodForWalk(weather(8.0, 2.0)))

    @Test fun `just above 8 with calm wind is good`() = assertTrue(rule.isGoodForWalk(weather(8.1, 2.0)))

    @Test fun `double digits with calm wind is good`() = assertTrue(rule.isGoodForWalk(weather(12.0, 0.0)))

    @Test fun `wind exactly at the limit is allowed`() = assertTrue(rule.isGoodForWalk(weather(20.0, 7.0)))

    @Test fun `wind just over the limit is rejected`() = assertFalse(rule.isGoodForWalk(weather(20.0, 7.1)))

    @Test fun `warm but windy is rejected`() = assertFalse(rule.isGoodForWalk(weather(50.0, 15.0)))

    @Test fun `both failures are reported`() {
        val reasons = rule.reasonsAgainst(weather(3.0, 12.0))
        assertEquals(2, reasons.size)
        assertTrue(reasons[0].startsWith("too cold"))
        assertTrue(reasons[1].startsWith("too windy"))
    }

    @Test(expected = IllegalArgumentException::class)
    fun `celsius reading against fahrenheit rule is an error, not a silent answer`() {
        rule.isGoodForWalk(CurrentWeather(temperature = 9.0, unit = TemperatureUnit.CELSIUS, windSpeedMph = 1.0))
    }

    @Test fun `display keeps one decimal so 8_4 does not look like 8`() = assertEquals("8.4", 8.4.oneDecimal())
}
