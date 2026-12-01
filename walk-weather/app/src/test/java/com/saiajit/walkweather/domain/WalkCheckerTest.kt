package com.saiajit.walkweather.domain

import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.IOException

class WalkCheckerTest {
    private val rule = WalkRule()

    private fun f(temp: Double, wind: Double) =
        CurrentWeather(temperature = temp, unit = TemperatureUnit.FAHRENHEIT, windSpeedMph = wind)

    @Test fun `good in one city is enough to remind`() = runBlocking {
        val checker = WalkChecker { place, _ ->
            if (place == Places.JOHNSTON) f(12.0, 3.0) else f(12.0, 15.0)
        }
        val result = checker.check(Places.ALL, rule)
        assertTrue(result.anyGood)
        assertEquals(listOf(Places.JOHNSTON), result.goodReports.map { it.place })
    }

    @Test fun `one city failing still reports the other`() = runBlocking {
        val checker = WalkChecker { place, _ ->
            if (place == Places.WAUKEE) throw IOException("503") else f(5.0, 3.0)
        }
        val result = checker.check(Places.ALL, rule)
        assertEquals(listOf(Places.JOHNSTON), result.reports.map { it.place })
        assertEquals(listOf(Places.WAUKEE), result.failedPlaces)
        assertFalse(result.anyGood)
    }

    @Test(expected = IOException::class)
    fun `every city failing throws so the worker can retry`(): Unit = runBlocking {
        WalkChecker { _, _ -> throw IOException("offline") }.check(Places.ALL, rule)
    }

    @Test fun `fetch is asked for the rule's unit`() = runBlocking {
        val asked = mutableListOf<TemperatureUnit>()
        val celsiusRule = WalkRule(minTemperatureExclusive = 8.0, unit = TemperatureUnit.CELSIUS)
        WalkChecker { _, unit ->
            asked += unit
            CurrentWeather(temperature = 10.0, unit = unit, windSpeedMph = 1.0)
        }.check(Places.ALL, celsiusRule)
        assertEquals(listOf(TemperatureUnit.CELSIUS, TemperatureUnit.CELSIUS), asked)
    }
}
