package app.perkpilot.geofence

import android.Manifest
import android.annotation.SuppressLint
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.content.ContextCompat
import com.google.android.gms.location.Geofence
import com.google.android.gms.location.GeofencingRequest
import com.google.android.gms.location.LocationServices

/** Thin wrapper over Google's GeofencingClient: ENTER only, no expiry, no network. */
object Geofences {
    const val ACTION = "app.perkpilot.geofence.ENTER"

    private fun pending(c: Context): PendingIntent {
        val i = Intent(c, GeofenceReceiver::class.java).setAction(ACTION)
        // Geofencing needs a MUTABLE PendingIntent (Play services adds the event extras).
        val flags = PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0)
        return PendingIntent.getBroadcast(c, 0, i, flags)
    }

    fun hasFine(c: Context) = ContextCompat.checkSelfPermission(c, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
    fun hasBackground(c: Context) =
        Build.VERSION.SDK_INT < 29 || ContextCompat.checkSelfPermission(c, Manifest.permission.ACCESS_BACKGROUND_LOCATION) == PackageManager.PERMISSION_GRANTED

    /** Replace every geofence we own with the saved config. Returns how many were requested (0 without permission). */
    @SuppressLint("MissingPermission")
    fun register(c: Context, onDone: (Boolean) -> Unit = {}): Int {
        val client = LocationServices.getGeofencingClient(c)
        val cfg = GeofenceStore.load(c)
        client.removeGeofences(pending(c))
        if (cfg == null || cfg.regions.isEmpty() || !hasFine(c) || !hasBackground(c)) { onDone(false); return 0 }
        val list = cfg.regions.take(100).map {
            Geofence.Builder().setRequestId(it.id).setCircularRegion(it.lat, it.lng, it.radiusM)
                .setExpirationDuration(Geofence.NEVER_EXPIRE).setTransitionTypes(Geofence.GEOFENCE_TRANSITION_ENTER).build()
        }
        val req = GeofencingRequest.Builder().setInitialTrigger(0).addGeofences(list).build()
        client.addGeofences(req, pending(c)).addOnSuccessListener { onDone(true) }.addOnFailureListener { onDone(false) }
        return list.size
    }

    fun clear(c: Context) {
        LocationServices.getGeofencingClient(c).removeGeofences(pending(c))
        GeofenceStore.clear(c)
    }
}
