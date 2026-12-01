package com.saiajit.walkweather.data

import com.saiajit.walkweather.domain.Places
import com.saiajit.walkweather.domain.TemperatureUnit
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test

class OpenMeteoClientTest {

    // Real response for Johnston, IA, captured 2026-12-01 08:30 CST.
    private val success = """
        {"latitude":41.67384,"longitude":-93.68324,"generationtime_ms":0.0934600830078125,
         "utc_offset_seconds":-21600,"timezone":"America/Chicago","timezone_abbreviation":"GMT-6",
         "elevation":254.0,"current_units":{"time":"iso8601","interval":"seconds",
         "temperature_2m":"°F","apparent_temperature":"°F","wind_speed_10m":"mp/h",
         "wind_gusts_10m":"mp/h"},"current":{"time":"2026-12-01T08:30","interval":900,
         "temperature_2m":35.4,"apparent_temperature":28.8,"wind_speed_10m":6.7,"wind_gusts_10m":15.9}}
    """.trimIndent()

    @Test fun `parses current conditions`() {
        val w = OpenMeteoClient.parse(success, TemperatureUnit.FAHRENHEIT)
        assertEquals(35.4, w.temperature, 0.0)
        assertEquals(28.8, w.feelsLike!!, 0.0)
        assertEquals(6.7, w.windSpeedMph, 0.0)
        assertEquals(15.9, w.windGustsMph!!, 0.0)
        assertEquals("2026-12-01T08:30", w.observedAt)
        assertEquals(TemperatureUnit.FAHRENHEIT, w.unit)
    }

    @Test fun `optional fields may be null`() {
        val body = """{"current":{"time":"t","temperature_2m":9.0,"apparent_temperature":null,"wind_speed_10m":1.0}}"""
        val w = OpenMeteoClient.parse(body, TemperatureUnit.FAHRENHEIT)
        assertNull(w.feelsLike)
        assertNull(w.windGustsMph)
    }

    @Test fun `overloaded service error is surfaced with its reason`() {
        // Real body returned by the API with HTTP 503 while this app was being built.
        val body = """{"reason":"The service is overloaded","error":true}"""
        try {
            OpenMeteoClient.parse(body, TemperatureUnit.FAHRENHEIT, httpCode = 503)
            fail("expected WeatherApiException")
        } catch (e: WeatherApiException) {
            assertEquals("HTTP 503: The service is overloaded", e.message)
        }
    }

    @Test(expected = WeatherApiException::class)
    fun `missing temperature is an error rather than a guess`() {
        OpenMeteoClient.parse("""{"current":{"wind_speed_10m":1.0}}""", TemperatureUnit.FAHRENHEIT)
    }

    @Test(expected = WeatherApiException::class)
    fun `non-json body is an error`() {
        OpenMeteoClient.parse("<html>Bad Gateway</html>", TemperatureUnit.FAHRENHEIT, httpCode = 502)
    }

    @Test fun `url asks for the right place and units`() {
        val url = OpenMeteoClient().buildUrl(Places.WAUKEE, TemperatureUnit.FAHRENHEIT)
        assertTrue(url, url.contains("latitude=41.6117&longitude=-93.8852"))
        assertTrue(url, url.contains("temperature_unit=fahrenheit"))
        assertTrue(url, url.contains("wind_speed_unit=mph"))
    }
}
