package app.perkpilot.geofence

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Android drops geofences on reboot and app update; put the saved places back. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED || intent.action == Intent.ACTION_MY_PACKAGE_REPLACED) Geofences.register(context)
    }
}
