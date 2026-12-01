package com.saiajit.walkweather

import android.app.Application
import com.saiajit.walkweather.data.SettingsRepository
import com.saiajit.walkweather.notify.Notifier
import com.saiajit.walkweather.work.WeatherCheckWorker

class WalkWeatherApp : Application() {
    override fun onCreate() {
        super.onCreate()
        Notifier.createChannel(this)
        if (SettingsRepository(this).load().enabled) {
            WeatherCheckWorker.schedule(this)
        }
    }
}
