package com.saiajit.walkweather.work

import android.content.Context
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.saiajit.walkweather.data.OpenMeteoClient
import com.saiajit.walkweather.data.SettingsRepository
import com.saiajit.walkweather.domain.Places
import com.saiajit.walkweather.domain.ReminderPolicy
import com.saiajit.walkweather.domain.WalkChecker
import com.saiajit.walkweather.notify.Notifier
import java.io.IOException
import java.time.Instant
import java.util.concurrent.TimeUnit

/**
 * Runs about every 30 minutes in the background (Android may delay it while the phone
 * is idle; WorkManager re-schedules it after a reboot on its own).
 */
class WeatherCheckWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {

    override suspend fun doWork(): Result {
        val repository = SettingsRepository(applicationContext)
        val settings = repository.load()
        if (!settings.enabled) return Result.success()

        val result = try {
            WalkChecker(OpenMeteoClient()::current).check(Places.ALL, settings.rule)
        } catch (e: IOException) {
            // Retry with backoff a few times; after that wait for the next scheduled run.
            return if (runAttemptCount < MAX_RETRIES) Result.retry() else Result.success()
        }

        val policy = ReminderPolicy(settings.activeHours, Places.ZONE)
        val decision = policy.decide(Instant.now(), result.anyGood, repository.loadReminderState())

        if (decision.notify) {
            val shown = Notifier.showWalkReminder(applicationContext, result.goodReports)
            // If notifications are blocked, don't record a reminder the user never saw.
            if (shown) repository.saveReminderState(decision.newState)
        } else {
            repository.saveReminderState(decision.newState)
        }
        return Result.success()
    }

    companion object {
        private const val UNIQUE_NAME = "walk-weather-check"
        private const val INTERVAL_MINUTES = 30L
        private const val MAX_RETRIES = 3

        fun schedule(context: Context, replaceExisting: Boolean = false) {
            val request = PeriodicWorkRequestBuilder<WeatherCheckWorker>(INTERVAL_MINUTES, TimeUnit.MINUTES)
                .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
                .build()
            WorkManager.getInstance(context).enqueueUniquePeriodicWork(
                UNIQUE_NAME,
                if (replaceExisting) ExistingPeriodicWorkPolicy.UPDATE else ExistingPeriodicWorkPolicy.KEEP,
                request,
            )
        }

        fun cancel(context: Context) {
            WorkManager.getInstance(context).cancelUniqueWork(UNIQUE_NAME)
        }
    }
}
