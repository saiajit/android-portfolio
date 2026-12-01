package com.saiajit.walkweather.ui

import android.Manifest
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.saiajit.walkweather.data.OpenMeteoClient
import com.saiajit.walkweather.data.Settings
import com.saiajit.walkweather.data.SettingsRepository
import com.saiajit.walkweather.domain.ActiveHours
import com.saiajit.walkweather.domain.CheckResult
import com.saiajit.walkweather.domain.PlaceReport
import com.saiajit.walkweather.domain.Places
import com.saiajit.walkweather.domain.TemperatureUnit
import com.saiajit.walkweather.domain.WalkChecker
import com.saiajit.walkweather.domain.WalkRule
import com.saiajit.walkweather.domain.oneDecimal
import com.saiajit.walkweather.notify.Notifier
import com.saiajit.walkweather.work.WeatherCheckWorker
import kotlinx.coroutines.launch
import java.io.IOException

@Composable
fun WalkWeatherScreen(repository: SettingsRepository, client: OpenMeteoClient) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var settings by remember { mutableStateOf(repository.load()) }
    var form by remember { mutableStateOf(SettingsForm.from(settings)) }
    var result by remember { mutableStateOf<CheckResult?>(null) }
    var loading by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf<String?>(null) }
    var notificationsAllowed by remember { mutableStateOf(Notifier.canNotify(context)) }

    val permissionLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) {
        notificationsAllowed = Notifier.canNotify(context)
    }

    fun refresh() {
        scope.launch {
            loading = true
            message = null
            try {
                result = WalkChecker(client::current).check(Places.ALL, settings.rule)
            } catch (e: IOException) {
                message = "Couldn't reach the weather service: ${e.message}"
            } finally {
                loading = false
            }
        }
    }

    LaunchedEffect(Unit) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !notificationsAllowed) {
            permissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
        refresh()
    }

    Scaffold { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Text("Walk Weather", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
            Text(
                "Reminds you when it's ${settings.rule.describe()} in Johnston or Waukee, " +
                    "between ${settings.activeHours.startHour}:00 and ${settings.activeHours.endHour}:00. " +
                    "Checks every ~30 minutes.",
                style = MaterialTheme.typography.bodyMedium,
            )

            if (!notificationsAllowed) {
                Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.errorContainer)) {
                    Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("Notifications are off, so reminders can't reach you.")
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                            OutlinedButton(onClick = { permissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS) }) {
                                Text("Allow notifications")
                            }
                        }
                    }
                }
            }

            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(onClick = { refresh() }, enabled = !loading) { Text("Check now") }
                if (loading) CircularProgressIndicator(Modifier.size(24.dp))
            }
            message?.let { Text(it, color = MaterialTheme.colorScheme.error) }

            result?.let { checked ->
                checked.reports.forEach { PlaceCard(it) }
                checked.failedPlaces.forEach { place ->
                    Text("${place.name}: weather unavailable right now", color = MaterialTheme.colorScheme.error)
                }
            }

            SettingsSection(
                form = form,
                onFormChange = { form = it },
                onSave = {
                    val parsed = form.toSettings()
                    if (parsed == null) {
                        message = "Check the settings: temperature and wind must be numbers, hours 0-23."
                    } else {
                        repository.save(parsed)
                        settings = parsed
                        if (parsed.enabled) WeatherCheckWorker.schedule(context, replaceExisting = true)
                        else WeatherCheckWorker.cancel(context)
                        message = "Saved."
                        refresh()
                    }
                },
            )

            OutlinedButton(onClick = {
                val shown = Notifier.showWalkReminder(context, result?.goodReports.orEmpty(), isTest = true)
                notificationsAllowed = Notifier.canNotify(context)
                if (!shown) message = "Notifications are blocked for this app."
            }) { Text("Send test notification") }
        }
    }
}

@Composable
private fun PlaceCard(report: PlaceReport) {
    val good = report.good
    Card(
        modifier = Modifier.fillMaxWidth(),
        colors = CardDefaults.cardColors(
            containerColor = if (good) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surfaceVariant,
        ),
    ) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            val w = report.weather
            val unit = w.unit.symbol
            Text(report.place.name, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
            Text("${w.temperature.oneDecimal()}$unit" + (w.feelsLike?.let { "  ·  feels like ${it.oneDecimal()}$unit" } ?: ""))
            Text("Wind ${w.windSpeedMph.oneDecimal()} mph" + (w.windGustsMph?.let { "  ·  gusts ${it.oneDecimal()} mph" } ?: ""))
            Spacer(Modifier.size(4.dp))
            Text(
                if (good) "Go for a walk" else "Not now: " + report.reasonsAgainst.joinToString("; "),
                fontWeight = FontWeight.SemiBold,
            )
            if (w.observedAt.isNotEmpty()) {
                Text("Observed ${w.observedAt.replace('T', ' ')}", style = MaterialTheme.typography.bodySmall)
            }
        }
    }
}

@Composable
private fun SettingsSection(form: SettingsForm, onFormChange: (SettingsForm) -> Unit, onSave: () -> Unit) {
    Card(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Settings", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text("Reminders on", Modifier.weight(1f))
                Switch(checked = form.enabled, onCheckedChange = { onFormChange(form.copy(enabled = it)) })
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                TemperatureUnit.entries.forEach { unit ->
                    FilterChip(
                        selected = form.unit == unit,
                        onClick = { onFormChange(form.copy(unit = unit)) },
                        label = { Text(unit.symbol) },
                    )
                }
            }
            NumberField(
                label = "Remind when temperature is above (${form.unit.symbol})",
                value = form.minTemp,
                onChange = { onFormChange(form.copy(minTemp = it)) },
                modifier = Modifier.fillMaxWidth(),
            )
            NumberField(
                label = "…and wind is at most (mph)",
                value = form.maxWind,
                onChange = { onFormChange(form.copy(maxWind = it)) },
                modifier = Modifier.fillMaxWidth(),
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                NumberField(
                    label = "From hour (0-23)",
                    value = form.startHour,
                    onChange = { onFormChange(form.copy(startHour = it)) },
                    modifier = Modifier.weight(1f),
                )
                NumberField(
                    label = "Until hour (0-23)",
                    value = form.endHour,
                    onChange = { onFormChange(form.copy(endHour = it)) },
                    modifier = Modifier.weight(1f),
                )
            }
            Button(onClick = onSave) { Text("Save") }
        }
    }
}

@Composable
private fun NumberField(label: String, value: String, onChange: (String) -> Unit, modifier: Modifier = Modifier) {
    OutlinedTextField(
        value = value,
        onValueChange = onChange,
        label = { Text(label) },
        singleLine = true,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
        modifier = modifier,
    )
}

/** Raw text from the settings form; converted to [Settings] only when valid. */
private data class SettingsForm(
    val enabled: Boolean,
    val unit: TemperatureUnit,
    val minTemp: String,
    val maxWind: String,
    val startHour: String,
    val endHour: String,
) {
    fun toSettings(): Settings? {
        val min = minTemp.trim().toDoubleOrNull() ?: return null
        val wind = maxWind.trim().toDoubleOrNull()?.takeIf { it >= 0 } ?: return null
        val start = startHour.trim().toIntOrNull()?.takeIf { it in 0..23 } ?: return null
        val end = endHour.trim().toIntOrNull()?.takeIf { it in 0..23 } ?: return null
        return Settings(enabled, WalkRule(min, wind, unit), ActiveHours(start, end))
    }

    companion object {
        fun from(s: Settings) = SettingsForm(
            enabled = s.enabled,
            unit = s.rule.unit,
            minTemp = s.rule.minTemperatureExclusive.toString(),
            maxWind = s.rule.maxWindMph.toString(),
            startHour = s.activeHours.startHour.toString(),
            endHour = s.activeHours.endHour.toString(),
        )
    }
}
