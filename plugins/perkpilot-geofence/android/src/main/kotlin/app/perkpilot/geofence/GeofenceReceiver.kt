package app.perkpilot.geofence

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.google.android.gms.location.Geofence
import com.google.android.gms.location.GeofencingEvent

/** Runs when Android reports that the phone entered one of the chosen places (works with the app closed). No network. */
class GeofenceReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val ev = GeofencingEvent.fromIntent(intent) ?: return
        if (ev.hasError() || ev.geofenceTransition != Geofence.GEOFENCE_TRANSITION_ENTER) return
        val cfg = GeofenceStore.load(context) ?: return
        for (g in ev.triggeringGeofences ?: emptyList()) {
            val r = cfg.regions.firstOrNull { it.id == g.requestId } ?: continue
            if (GeofenceStore.shouldShowAndRecord(context, r.id, cfg)) Notifier.show(context, r.id, r.title, r.body, r.route)
        }
    }
}
