package com.saiajit.walkweather.domain

import java.io.IOException
import kotlin.coroutines.cancellation.CancellationException

data class PlaceReport(val place: Place, val weather: CurrentWeather, val reasonsAgainst: List<String>) {
    val good: Boolean get() = reasonsAgainst.isEmpty()

    fun summary(): String = buildString {
        val unit = weather.unit.symbol
        append("${place.name}: ${weather.temperature.oneDecimal()}$unit")
        weather.feelsLike?.let { append(" (feels like ${it.oneDecimal()}$unit)") }
        append(", wind ${weather.windSpeedMph.oneDecimal()} mph")
        weather.windGustsMph?.let { append(", gusts ${it.oneDecimal()} mph") }
    }
}

data class CheckResult(val reports: List<PlaceReport>, val failedPlaces: List<Place>) {
    val goodReports: List<PlaceReport> get() = reports.filter { it.good }
    val anyGood: Boolean get() = goodReports.isNotEmpty()
}

/**
 * Fetches every place and applies the rule. One city failing does not hide the other;
 * only when every lookup fails does this throw.
 */
class WalkChecker(private val fetch: suspend (Place, TemperatureUnit) -> CurrentWeather) {

    suspend fun check(places: List<Place>, rule: WalkRule): CheckResult {
        val reports = mutableListOf<PlaceReport>()
        val failed = mutableListOf<Place>()
        var firstError: Exception? = null

        for (place in places) {
            try {
                val weather = fetch(place, rule.unit)
                reports += PlaceReport(place, weather, rule.reasonsAgainst(weather))
            } catch (e: CancellationException) {
                throw e
            } catch (e: IOException) {
                failed += place
                if (firstError == null) firstError = e
            }
        }

        if (reports.isEmpty() && firstError != null) {
            throw IOException("Weather lookup failed for every place: ${firstError.message}", firstError)
        }
        return CheckResult(reports, failed)
    }
}
