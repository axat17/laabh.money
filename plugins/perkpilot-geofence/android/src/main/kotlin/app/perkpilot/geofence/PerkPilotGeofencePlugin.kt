package app.perkpilot.geofence

import android.Manifest
import android.content.Intent
import android.os.Build
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback

@CapacitorPlugin(
    name = "PerkPilotGeofence",
    permissions = [
        Permission(strings = [Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION], alias = "location"),
        Permission(strings = [Manifest.permission.ACCESS_BACKGROUND_LOCATION], alias = "background")
    ]
)
class PerkPilotGeofencePlugin : Plugin() {

    override fun load() { emitTap(activity?.intent) }
    override fun handleOnNewIntent(intent: Intent) { super.handleOnNewIntent(intent); emitTap(intent) }

    private fun emitTap(i: Intent?) {
        val route = i?.getStringExtra(Notifier.EXTRA_ROUTE) ?: return
        i.removeExtra(Notifier.EXTRA_ROUTE)
        notifyListeners("storeAlertTapped", JSObject().put("route", route), true)
    }

    /** 'prompt' | 'denied' | 'whenInUse' | 'always' */
    private fun locationState(): String {
        val fine = Geofences.hasFine(context)
        if (fine) return if (Geofences.hasBackground(context)) "always" else "whenInUse"
        return when (getPermissionState("location")) {
            PermissionState.DENIED -> "denied"
            else -> "prompt"
        }
    }
    private fun reply(call: PluginCall) = call.resolve(JSObject().put("location", locationState()))

    @PluginMethod fun permissionStatus(call: PluginCall) = reply(call)

    @PluginMethod fun requestWhenInUse(call: PluginCall) {
        if (Geofences.hasFine(context)) reply(call) else requestPermissionForAlias("location", call, "locationDone")
    }
    @PermissionCallback fun locationDone(call: PluginCall) = reply(call)

    /** Android 10+: background location is asked separately, after "while using" (the system may open its settings page). */
    @PluginMethod fun requestAlways(call: PluginCall) {
        if (!Geofences.hasFine(context) || Geofences.hasBackground(context) || Build.VERSION.SDK_INT < 29) reply(call)
        else requestPermissionForAlias("background", call, "backgroundDone")
    }
    @PermissionCallback fun backgroundDone(call: PluginCall) = reply(call)

    @PluginMethod fun setRegions(call: PluginCall) {
        GeofenceStore.saveRaw(context, call.data.toString())
        val n = Geofences.register(context)
        call.resolve(JSObject().put("count", n))
    }

    @PluginMethod fun clearRegions(call: PluginCall) { Geofences.clear(context); call.resolve() }

    @PluginMethod fun testAlert(call: PluginCall) {
        Notifier.show(context, "test", call.getString("title") ?: "Test alert", call.getString("body") ?: "", call.getString("route") ?: "#/which-card")
        call.resolve()
    }
}
