package com.saiajit.walkweather.domain

import java.util.Locale

/**
 * The walk condition: temperature strictly above [minTemperatureExclusive] AND
 * sustained wind at or below [maxWindMph].
 *
 * Defaults: above 8°F, wind 7 mph or less (7 mph is the top of the Beaufort
 * "light breeze" band, used here as a stand-in for "very low wind").
 */
data class WalkRule(
    val minTemperatureExclusive: Double = 8.0,
    val maxWindMph: Double = 7.0,
    val unit: TemperatureUnit = TemperatureUnit.FAHRENHEIT,
) {
    fun isGoodForWalk(weather: CurrentWeather): Boolean = reasonsAgainst(weather).isEmpty()

    /** Human-readable reasons the conditions fail the rule; empty means "go walk". */
    fun reasonsAgainst(weather: CurrentWeather): List<String> {
        // Comparing 8 against a Celsius reading (or vice versa) would silently give the
        // wrong answer, so a unit mismatch is a programming error, not a "no".
        require(weather.unit == unit) {
            "Weather is in ${weather.unit} but the rule is in $unit"
        }
        val reasons = mutableListOf<String>()
        if (weather.temperature <= minTemperatureExclusive) {
            reasons += "too cold (${weather.temperature.oneDecimal()}${unit.symbol}, " +
                "needs above ${minTemperatureExclusive.oneDecimal()}${unit.symbol})"
        }
        if (weather.windSpeedMph > maxWindMph) {
            reasons += "too windy (${weather.windSpeedMph.oneDecimal()} mph, " +
                "max ${maxWindMph.oneDecimal()} mph)"
        }
        return reasons
    }

    fun describe(): String =
        "above ${minTemperatureExclusive.oneDecimal()}${unit.symbol} and wind at most " +
            "${maxWindMph.oneDecimal()} mph"
}

/** One decimal so 8.4° never displays as "8°" while counting as "above 8". */
fun Double.oneDecimal(): String = String.format(Locale.US, "%.1f", this)
