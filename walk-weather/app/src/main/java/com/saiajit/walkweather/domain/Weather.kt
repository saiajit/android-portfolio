package com.saiajit.walkweather.domain

import java.time.ZoneId

data class Place(val name: String, val latitude: Double, val longitude: Double)

object Places {
    val JOHNSTON = Place("Johnston", latitude = 41.6730, longitude = -93.6977)
    val WAUKEE = Place("Waukee", latitude = 41.6117, longitude = -93.8852)
    val ALL = listOf(JOHNSTON, WAUKEE)

    /** Both cities are in the Des Moines metro, so active hours are evaluated in Central time. */
    val ZONE: ZoneId = ZoneId.of("America/Chicago")
}

enum class TemperatureUnit(val apiValue: String, val symbol: String) {
    FAHRENHEIT("fahrenheit", "°F"),
    CELSIUS("celsius", "°C"),
}

/**
 * Current conditions for one place. [temperature] and [feelsLike] are in [unit];
 * wind is always mph.
 */
data class CurrentWeather(
    val temperature: Double,
    val unit: TemperatureUnit,
    val windSpeedMph: Double,
    val feelsLike: Double? = null,
    val windGustsMph: Double? = null,
    val observedAt: String = "",
)
