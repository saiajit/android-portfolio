package com.saiajit.walkweather.data

import com.saiajit.walkweather.domain.CurrentWeather
import com.saiajit.walkweather.domain.Place
import com.saiajit.walkweather.domain.TemperatureUnit
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

class WeatherApiException(message: String, cause: Throwable? = null) : IOException(message, cause)

/**
 * Open-Meteo (https://open-meteo.com): free, no API key, current conditions refreshed
 * every 15 minutes.
 */
class OpenMeteoClient(private val baseUrl: String = DEFAULT_BASE_URL) {

    suspend fun current(place: Place, unit: TemperatureUnit): CurrentWeather = withContext(Dispatchers.IO) {
        val connection = URL(buildUrl(place, unit)).openConnection() as HttpURLConnection
        try {
            connection.connectTimeout = TIMEOUT_MS
            connection.readTimeout = TIMEOUT_MS
            connection.setRequestProperty("Accept", "application/json")
            val code = connection.responseCode
            val stream = if (code in 200..299) connection.inputStream else connection.errorStream
            val body = stream?.bufferedReader()?.use { it.readText() }.orEmpty()
            parse(body, unit, code)
        } finally {
            connection.disconnect()
        }
    }

    fun buildUrl(place: Place, unit: TemperatureUnit): String =
        "$baseUrl?latitude=${place.latitude}&longitude=${place.longitude}" +
            "&current=temperature_2m,apparent_temperature,wind_speed_10m,wind_gusts_10m" +
            "&temperature_unit=${unit.apiValue}&wind_speed_unit=mph&timezone=America%2FChicago"

    companion object {
        const val DEFAULT_BASE_URL = "https://api.open-meteo.com/v1/forecast"
        private const val TIMEOUT_MS = 15_000
        private val json = Json { ignoreUnknownKeys = true }

        /** Pure parsing, separated from networking so it can be unit-tested. */
        fun parse(body: String, unit: TemperatureUnit, httpCode: Int = 200): CurrentWeather {
            val response = try {
                json.decodeFromString<ApiResponse>(body)
            } catch (e: IllegalArgumentException) { // includes SerializationException
                throw WeatherApiException("HTTP $httpCode: unreadable response", e)
            }
            if (httpCode !in 200..299 || response.error) {
                throw WeatherApiException("HTTP $httpCode: ${response.reason ?: "unknown error"}")
            }
            val current = response.current ?: throw WeatherApiException("Response has no current conditions")
            return CurrentWeather(
                temperature = current.temperature ?: throw WeatherApiException("Missing temperature"),
                unit = unit,
                windSpeedMph = current.windSpeed ?: throw WeatherApiException("Missing wind speed"),
                feelsLike = current.apparentTemperature,
                windGustsMph = current.windGusts,
                observedAt = current.time.orEmpty(),
            )
        }
    }

    @Serializable
    private data class ApiResponse(
        val current: Current? = null,
        val error: Boolean = false,
        val reason: String? = null,
    )

    @Serializable
    private data class Current(
        val time: String? = null,
        @SerialName("temperature_2m") val temperature: Double? = null,
        @SerialName("apparent_temperature") val apparentTemperature: Double? = null,
        @SerialName("wind_speed_10m") val windSpeed: Double? = null,
        @SerialName("wind_gusts_10m") val windGusts: Double? = null,
    )
}
