package com.saiajit.walkweather.notify

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.saiajit.walkweather.MainActivity
import com.saiajit.walkweather.R
import com.saiajit.walkweather.domain.PlaceReport

object Notifier {
    private const val CHANNEL_ID = "walk_reminders"
    private const val WALK_NOTIFICATION_ID = 1001

    fun createChannel(context: Context) {
        val channel = NotificationChannel(
            CHANNEL_ID,
            "Walk reminders",
            NotificationManager.IMPORTANCE_DEFAULT,
        ).apply { description = "Tells you when it's warm enough and calm enough to walk" }
        context.getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
    }

    fun canNotify(context: Context): Boolean {
        val permissionOk = Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) ==
            PackageManager.PERMISSION_GRANTED
        return permissionOk && NotificationManagerCompat.from(context).areNotificationsEnabled()
    }

    /** @return false if notifications are blocked, so callers can tell the user. */
    fun showWalkReminder(context: Context, goodPlaces: List<PlaceReport>, isTest: Boolean = false): Boolean {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) !=
            PackageManager.PERMISSION_GRANTED
        ) {
            return false
        }
        val manager = NotificationManagerCompat.from(context)
        if (!manager.areNotificationsEnabled()) return false

        val title = when {
            isTest -> "Test: walk reminder"
            goodPlaces.size == 1 -> "Good time for a walk in ${goodPlaces.first().place.name}"
            else -> "Good time for a walk"
        }
        val details = goodPlaces.joinToString("\n") { it.summary() }
            .ifEmpty { "This is what a walk reminder will look like." }

        val openApp = PendingIntent.getActivity(
            context,
            0,
            Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )

        val notification = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_walk)
            .setContentTitle(title)
            .setContentText(details.lineSequence().first())
            .setStyle(NotificationCompat.BigTextStyle().bigText(details))
            .setContentIntent(openApp)
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .build()

        manager.notify(WALK_NOTIFICATION_ID, notification)
        return true
    }
}
