package app.perkpilot.geofence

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

object Notifier {
    const val CHANNEL = "store_alerts"
    const val EXTRA_ROUTE = "perkpilot_route"

    fun canPost(c: Context): Boolean =
        Build.VERSION.SDK_INT < 33 || ContextCompat.checkSelfPermission(c, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED

    fun show(c: Context, key: String, title: String, body: String, route: String) {
        if (!canPost(c)) return
        if (Build.VERSION.SDK_INT >= 26) {
            val ch = NotificationChannel(CHANNEL, "Store alerts", NotificationManager.IMPORTANCE_DEFAULT)
            ch.description = "Shown when you arrive at one of your favourite stores"
            c.getSystemService(NotificationManager::class.java).createNotificationChannel(ch)
        }
        val launch = c.packageManager.getLaunchIntentForPackage(c.packageName)?.apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra(EXTRA_ROUTE, route)
        } ?: return
        val pi = PendingIntent.getActivity(c, key.hashCode(), launch, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val icon = c.resources.getIdentifier("ic_stat_perkpilot", "drawable", c.packageName).takeIf { it != 0 } ?: android.R.drawable.ic_dialog_map
        val n = NotificationCompat.Builder(c, CHANNEL)
            .setSmallIcon(icon).setContentTitle(title).setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setAutoCancel(true).setContentIntent(pi).setPriority(NotificationCompat.PRIORITY_DEFAULT).build()
        try { NotificationManagerCompat.from(c).notify(key.hashCode(), n) } catch (e: SecurityException) { /* permission revoked meanwhile */ }
    }
}
